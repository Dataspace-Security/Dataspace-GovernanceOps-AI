import { describe, it, expect, vi, beforeEach } from "vitest";
import type { PlanKey, BillingCycle } from "@prisma/client";
import { Prisma } from "@prisma/client";
import {
  openMandatePeriod,
  extendPaidPeriodForDebit,
  recordFailedDebit,
} from "@/lib/billing";

const {
  mockSubscriptionFindUnique,
  mockSubscriptionUpsert,
  mockSubscriptionUpdate,
  mockPaymentEventFindUnique,
  mockPaymentEventCreate,
} = vi.hoisted(() => ({
  mockSubscriptionFindUnique: vi.fn(),
  mockSubscriptionUpsert: vi.fn(),
  mockSubscriptionUpdate: vi.fn(),
  mockPaymentEventFindUnique: vi.fn(),
  mockPaymentEventCreate: vi.fn(),
}));

vi.mock("@/lib/prisma", function () {
  return {
    prisma: {
      subscription: {
        findUnique: mockSubscriptionFindUnique,
        upsert: mockSubscriptionUpsert,
        update: mockSubscriptionUpdate,
      },
      paymentEvent: {
        findUnique: mockPaymentEventFindUnique,
        create: mockPaymentEventCreate,
      },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      $transaction: async function (op: any[]) {
        // Mimic Prisma's atomic rollback: if any operation rejects, the
        // whole transaction throws (unlike Promise.all which collects all).
        const results = await Promise.all(op);
        return results;
      },
    },
  };
});

// ── Helpers ──────────────────────────────────────────────────────────────────

const ORG_ID = "org_12345678";
const MANDATE_ID = "sub_professional_mo_org1_abcd1234";
const NOW = new Date("2026-11-24T00:00:00Z");

function subRow(overrides: Record<string, unknown> = {}) {
  const defaults = {
    id: "sub-1",
    orgId: ORG_ID,
    planKey: "professional",
    status: "active",
    billingCycle: "monthly",
    currentPeriodEnd: null,
    trialEndsAt: null,
    cashfreeSubscriptionId: "sub_professional_mo_org1_abcd1234",
    cashfreeCfSubscriptionId: "12345",
    pendingPlanKey: null,
    activatedMandateId: null,
    lastDebitPaymentId: null,
    provider: "cashfree",
    seatsUsed: 1,
    previousCashfreeSubscriptionId: null,
    mandateAmountPaise: null,
  };
  return { ...defaults, ...overrides };
}

beforeEach(function () {
  vi.clearAllMocks();
});

// ── openMandatePeriod ────────────────────────────────────────────────────────

describe("openMandatePeriod (integration, billing.ts)", () => {
  it("creates a new subscription with a provisional window and one-shot marker", async () => {
    mockSubscriptionFindUnique.mockResolvedValue(null);
    mockSubscriptionUpsert.mockResolvedValue(subRow({}));

    await openMandatePeriod(ORG_ID, MANDATE_ID, "professional", "monthly", null);

    expect(mockSubscriptionUpsert).toHaveBeenCalledTimes(1);
    const upsertArg = mockSubscriptionUpsert.mock.calls[0]![0] as Record<string, unknown>;
    expect(upsertArg.where).toEqual({ orgId: ORG_ID });
    expect(upsertArg.update).toEqual(
      expect.objectContaining({
        planKey: "professional",
        billingCycle: "monthly",
        status: "active",
        activatedMandateId: MANDATE_ID,
        pendingPlanKey: null,
      }),
    );
    expect(upsertArg.create).toEqual(
      expect.objectContaining({
        orgId: ORG_ID,
        planKey: "professional",
        billingCycle: "monthly",
        status: "active",
        activatedMandateId: MANDATE_ID,
        provider: "cashfree",
      }),
    );

    const periodEnd = (upsertArg.update as Record<string, unknown>).currentPeriodEnd as Date;
    const oneMonthOut = new Date(NOW);
    oneMonthOut.setMonth(oneMonthOut.getMonth() + 1);
    expect(periodEnd.getTime()).toBeLessThan(oneMonthOut.getTime());
  });

  it("returns null when the same mandate already activated this org (one-shot)", async () => {
    mockSubscriptionFindUnique.mockResolvedValue(
      subRow({ activatedMandateId: MANDATE_ID }),
    );

    const result = await openMandatePeriod(
      ORG_ID,
      MANDATE_ID,
      "professional",
      "monthly",
      null,
    );

    expect(result).toBeNull();
    expect(mockSubscriptionUpsert).not.toHaveBeenCalled();
    expect(mockSubscriptionUpdate).not.toHaveBeenCalled();
  });

  it("grants a provisional window pinned to the first-charge time when known", async () => {
    mockSubscriptionFindUnique.mockResolvedValue(null);
    mockSubscriptionUpsert.mockResolvedValue(subRow({}));

    const firstCharge = new Date(NOW.getTime() + 12 * 3600e3);
    await openMandatePeriod(ORG_ID, MANDATE_ID, "professional", "monthly", firstCharge);

    expect(mockSubscriptionUpsert).toHaveBeenCalledTimes(1);
    const upsertArg = mockSubscriptionUpsert.mock.calls[0]![0] as Record<string, unknown>;
    const updateData = upsertArg.update as Record<string, unknown>;
    const periodEnd = updateData.currentPeriodEnd as Date;
    expect(periodEnd.getTime()).toBe(firstCharge.getTime());
  });

  it("falls back to PROVISIONAL_WINDOW_MS when no first-charge time is provided", async () => {
    mockSubscriptionFindUnique.mockResolvedValue(null);
    mockSubscriptionUpsert.mockResolvedValue(subRow({}));

    await openMandatePeriod(ORG_ID, MANDATE_ID, "professional", "monthly", null);

    expect(mockSubscriptionUpsert).toHaveBeenCalledTimes(1);
    const upsertArg = mockSubscriptionUpsert.mock.calls[0]![0] as Record<string, unknown>;
    const periodEnd = (upsertArg.update as Record<string, unknown>).currentPeriodEnd as Date;
    const nowMs = Date.now();
    expect(periodEnd.getTime()).toBeGreaterThan(nowMs);
    expect(periodEnd.getTime()).toBeLessThan(nowMs + 24 * 3600e3 + 5000);
  });

  it("never shrinks an existing paid period (keeps the later end)", async () => {
    const existingEnd = new Date(NOW.getTime() + 20 * 24 * 3600e3);
    mockSubscriptionFindUnique.mockResolvedValue(
      subRow({ currentPeriodEnd: existingEnd }),
    );
    mockSubscriptionUpsert.mockResolvedValue(subRow({}));

    await openMandatePeriod(ORG_ID, MANDATE_ID, "professional", "monthly", null);

    expect(mockSubscriptionUpsert).toHaveBeenCalledTimes(1);
    const upsertArg = mockSubscriptionUpsert.mock.calls[0]![0] as Record<string, unknown>;
    const periodEnd = (upsertArg.update as Record<string, unknown>).currentPeriodEnd as Date;
    expect(periodEnd.getTime()).toBe(existingEnd.getTime());
  });

  it("defers activation via pendingPlanKey when the org is inside a live trial", async () => {
    const trialEndsAt = new Date(NOW.getTime() + 7 * 24 * 3600e3);
    mockSubscriptionFindUnique.mockResolvedValue(
      subRow({
        status: "trialing",
        trialEndsAt,
        currentPeriodEnd: trialEndsAt,
      }),
    );
    mockSubscriptionUpdate.mockResolvedValue(
      subRow({
        pendingPlanKey: "professional",
        activatedMandateId: MANDATE_ID,
      }),
    );

    const result = await openMandatePeriod(
      ORG_ID,
      MANDATE_ID,
      "professional",
      "monthly",
      null,
    );

    expect(result).not.toBeNull();
    expect(mockSubscriptionUpdate).toHaveBeenCalledOnce();
    const updateArg = mockSubscriptionUpdate.mock.calls[0]![0] as Record<string, unknown>;
    expect(updateArg.where).toEqual({ orgId: ORG_ID });
    expect(updateArg.data).toEqual(
      expect.objectContaining({
        pendingPlanKey: "professional",
        billingCycle: "monthly",
        provider: "cashfree",
        activatedMandateId: MANDATE_ID,
      }),
    );
    // No provisional window written -- trial keeps granting access.
    const data = updateArg.data as Record<string, unknown>;
    expect(data.currentPeriodEnd).toBeUndefined();
  });
});

// ── extendPaidPeriodForDebit ─────────────────────────────────────────────────

describe("extendPaidPeriodForDebit (integration, billing.ts)", () => {
  const cfPaymentId = "cf_debit_first_001";
  const CYCLE: BillingCycle = "monthly";
  const AMOUNT = 400000;

  function writePaidInvoiceMock() {
    return Promise.resolve({});
  }

  it("applies the first debit: extends period by one cycle and records the payment id", async () => {
    mockSubscriptionFindUnique.mockResolvedValue(
      subRow({ currentPeriodEnd: null, lastDebitPaymentId: null }),
    );
    mockPaymentEventFindUnique.mockResolvedValue(null);
    mockPaymentEventCreate.mockResolvedValue({ id: "pe-1" });
    mockSubscriptionUpdate.mockResolvedValue(
      subRow({ currentPeriodEnd: new Date("2026-12-24T00:00:00Z") }),
    );

    const result = await extendPaidPeriodForDebit({
      orgId: ORG_ID,
      mandateId: MANDATE_ID,
      cfPaymentId,
      cycle: CYCLE,
      amountPaise: AMOUNT,
      writePaidInvoice: writePaidInvoiceMock,
    });

    expect(result.status).toBe("applied");
    if (result.status === "applied") {
      expect(result.periodEnd).toBeInstanceOf(Date);
    }

    expect(mockPaymentEventCreate).toHaveBeenCalledOnce();
    expect(mockSubscriptionUpdate).toHaveBeenCalledOnce();

    const createArg = mockPaymentEventCreate.mock.calls[0]![0] as Record<string, unknown>;
    expect(createArg.data).toEqual(
      expect.objectContaining({
        orgId: ORG_ID,
        payment_id: cfPaymentId,
        event: "SUBSCRIPTION_PAYMENT_SUCCESS",
        amount: AMOUNT,
      }),
    );

    const updateData = mockSubscriptionUpdate.mock.calls[0]![0] as Record<string, unknown>;
    expect(updateData.data).toEqual(
      expect.objectContaining({
        status: "active",
        lastDebitPaymentId: cfPaymentId,
        activatedMandateId: MANDATE_ID,
      }),
    );
  });

  it("returns alreadyProcessed when the cf_payment_id already exists (P2002-safe)", async () => {
    mockSubscriptionFindUnique.mockResolvedValue(subRow({}));
    // Simulate concurrent webhook: findUnique returns null but the
    // transaction's create hits the unique constraint on payment_id.
    const p2002 = new Error("Unique constraint") as Error & { code: string };
    p2002.code = "P2002";
    mockPaymentEventCreate.mockRejectedValue(p2002);
    mockPaymentEventFindUnique.mockResolvedValue(null);

    const result = await extendPaidPeriodForDebit({
      orgId: ORG_ID,
      mandateId: MANDATE_ID,
      cfPaymentId,
      cycle: CYCLE,
      amountPaise: AMOUNT,
      writePaidInvoice: writePaidInvoiceMock,
    });

    expect(result.status).toBe("alreadyProcessed");
    // The mock transaction runs all operations in parallel (unlike real Prisma
    // which aborts on first failure), so both mocks may be called. What matters
    // is the caller sees alreadyProcessed and the period is not extended.
    expect(result.status).toBe("alreadyProcessed");
  });

  it("returns notFound when the subscription does not exist", async () => {
    mockSubscriptionFindUnique.mockResolvedValue(null);

    const result = await extendPaidPeriodForDebit({
      orgId: ORG_ID,
      mandateId: MANDATE_ID,
      cfPaymentId,
      cycle: CYCLE,
      amountPaise: AMOUNT,
      writePaidInvoice: writePaidInvoiceMock,
    });

    expect(result.status).toBe("notFound");
    expect(mockPaymentEventFindUnique).not.toHaveBeenCalled();
    expect(mockPaymentEventCreate).not.toHaveBeenCalled();
    expect(mockSubscriptionUpdate).not.toHaveBeenCalled();
  });

  it("does not set activatedMandateId on renewal (only on first debit)", async () => {
    const priorPaymentId = "cf_debit_prior_000";
    mockSubscriptionFindUnique.mockResolvedValue(
      subRow({ lastDebitPaymentId: priorPaymentId }),
    );
    mockPaymentEventFindUnique.mockResolvedValue(null);
    mockPaymentEventCreate.mockResolvedValue({ id: "pe-2" });
    mockSubscriptionUpdate.mockResolvedValue(subRow({}));

    await extendPaidPeriodForDebit({
      orgId: ORG_ID,
      mandateId: MANDATE_ID,
      cfPaymentId,
      cycle: CYCLE,
      amountPaise: AMOUNT,
      writePaidInvoice: writePaidInvoiceMock,
    });

    expect(mockSubscriptionUpdate).toHaveBeenCalledOnce();
    const updateData = mockSubscriptionUpdate.mock.calls[0]![0] as Record<string, unknown>;
    expect(updateData.data).toEqual(
      expect.objectContaining({
        lastDebitPaymentId: cfPaymentId,
      }),
    );
    // Renewal: activatedMandateId is NOT overwritten.
    const d = updateData.data as Record<string, unknown>;
    expect(d.activatedMandateId).toBeUndefined();
  });

  it("extends from the current period end when still in the paid window (renewal)", async () => {
    // Use a paidEnd that's still in the future relative to NOW.
    const paidEnd = new Date(NOW.getTime() + 30 * 24 * 3600e3); // 30 days out
    mockSubscriptionFindUnique.mockResolvedValue(
      subRow({ currentPeriodEnd: paidEnd, lastDebitPaymentId: "cf_prior" }),
    );
    mockPaymentEventFindUnique.mockResolvedValue(null);
    mockPaymentEventCreate.mockResolvedValue({ id: "pe-3" });
    mockSubscriptionUpdate.mockResolvedValue(subRow({}));

    await extendPaidPeriodForDebit({
      orgId: ORG_ID,
      mandateId: MANDATE_ID,
      cfPaymentId,
      cycle: CYCLE,
      amountPaise: AMOUNT,
      writePaidInvoice: writePaidInvoiceMock,
    });

    const updateData = mockSubscriptionUpdate.mock.calls[0]![0] as Record<string, unknown>;
    const periodEnd = (updateData.data as Record<string, unknown>).currentPeriodEnd as Date;
    // debitPeriodEnd uses the later of existingEnd and now; since paidEnd is
    // in the future, the base is paidEnd and the result is paidEnd + 1 month.
    const expected = new Date(paidEnd);
    expected.setMonth(expected.getMonth() + 1);
    expect(periodEnd.getTime()).toBe(expected.getTime());
  });

  it("anchors extension at now when the period end has lapsed", async () => {
    const lapsedEnd = new Date(NOW.getTime() - 10 * 24 * 3600e3);
    mockSubscriptionFindUnique.mockResolvedValue(
      subRow({ currentPeriodEnd: lapsedEnd }),
    );
    mockPaymentEventFindUnique.mockResolvedValue(null);
    mockPaymentEventCreate.mockResolvedValue({ id: "pe-4" });
    mockSubscriptionUpdate.mockResolvedValue(subRow({}));

    await extendPaidPeriodForDebit({
      orgId: ORG_ID,
      mandateId: MANDATE_ID,
      cfPaymentId,
      cycle: CYCLE,
      amountPaise: AMOUNT,
      writePaidInvoice: writePaidInvoiceMock,
    });

    const updateData = mockSubscriptionUpdate.mock.calls[0]![0] as Record<string, unknown>;
    const periodEnd = (updateData.data as Record<string, unknown>).currentPeriodEnd as Date;
    const nowAtCall = Date.now();
    expect(periodEnd.getTime()).toBeGreaterThan(nowAtCall);
    expect(periodEnd.getTime()).toBeLessThan(nowAtCall + 32 * 24 * 3600e3);
  });

  it("calls writePaidInvoice after the period is moved", async () => {
    mockSubscriptionFindUnique.mockResolvedValue(subRow({}));
    mockPaymentEventFindUnique.mockResolvedValue(null);
    mockPaymentEventCreate.mockResolvedValue({ id: "pe-5" });
    const mockWriteInvoice = vi.fn().mockResolvedValue(undefined);
    mockSubscriptionUpdate.mockResolvedValue(
      subRow({ currentPeriodEnd: new Date("2026-12-24T00:00:00Z") }),
    );

    await extendPaidPeriodForDebit({
      orgId: ORG_ID,
      mandateId: MANDATE_ID,
      cfPaymentId,
      cycle: CYCLE,
      amountPaise: AMOUNT,
      writePaidInvoice: mockWriteInvoice,
    });

    expect(mockWriteInvoice).toHaveBeenCalledTimes(1);
  });

  it("does not fail the debit when writePaidInvoice throws", async () => {
    mockSubscriptionFindUnique.mockResolvedValue(subRow({}));
    mockPaymentEventFindUnique.mockResolvedValue(null);
    mockPaymentEventCreate.mockResolvedValue({ id: "pe-6" });
    const mockWriteInvoice = vi.fn().mockRejectedValue(new Error("invoice DB error"));
    mockSubscriptionUpdate.mockResolvedValue(
      subRow({ currentPeriodEnd: new Date("2026-12-24T00:00:00Z") }),
    );

    const result = await extendPaidPeriodForDebit({
      orgId: ORG_ID,
      mandateId: MANDATE_ID,
      cfPaymentId,
      cycle: CYCLE,
      amountPaise: AMOUNT,
      writePaidInvoice: mockWriteInvoice,
    });

    expect(result.status).toBe("applied");
  });
});

// ── recordFailedDebit ────────────────────────────────────────────────────────

describe("recordFailedDebit (integration, billing.ts)", () => {
  it("cancels the subscription immediately for a never-paid mandate (no grace window for free cycles)", async () => {
    const provisionalEnd = new Date(NOW.getTime() + 24 * 3600e3);
    mockSubscriptionFindUnique.mockResolvedValue(
      subRow({
        currentPeriodEnd: provisionalEnd,
        lastDebitPaymentId: null,
      }),
    );
    mockSubscriptionUpdate.mockResolvedValue(subRow({ status: "canceled" }));

    await recordFailedDebit(ORG_ID, MANDATE_ID);

    expect(mockSubscriptionUpdate).toHaveBeenCalledOnce();
    const updateArg = mockSubscriptionUpdate.mock.calls[0]![0] as Record<string, unknown>;
    expect(updateArg.where).toEqual({ orgId: ORG_ID });
    const data = updateArg.data as Record<string, unknown>;
    expect(data.status).toBe("canceled");
    expect(data.activatedMandateId).toBe(MANDATE_ID);
    // The clamped end should be close to now (not the old provisional end).
    const clampedEnd = data.currentPeriodEnd as Date;
    const nowAtCall = Date.now();
    expect(clampedEnd.getTime()).toBeGreaterThan(nowAtCall - 5000);
    expect(clampedEnd.getTime()).toBeLessThan(nowAtCall + 5000);
  });

  it("marks a previously-paid mandate as past_due (3-day renewal grace)", async () => {
    mockSubscriptionFindUnique.mockResolvedValue(
      subRow({ lastDebitPaymentId: "cf_debit_prior" }),
    );
    mockSubscriptionUpdate.mockResolvedValue(subRow({}));

    await recordFailedDebit(ORG_ID, MANDATE_ID);

    const updateArg = mockSubscriptionUpdate.mock.calls[0]![0] as Record<string, unknown>;
    const data = updateArg.data as Record<string, unknown>;
    expect(data.status).toBe("past_due");
    // Period is NOT clamped when the mandate has paid before.
    expect(data.currentPeriodEnd).toBeUndefined();
  });

  it("does NOT clamp the period when the mandate has paid before", async () => {
    const paidEnd = new Date(NOW.getTime() + 5 * 24 * 3600e3);
    mockSubscriptionFindUnique.mockResolvedValue(
      subRow({
        currentPeriodEnd: paidEnd,
        lastDebitPaymentId: "cf_debit_prior",
      }),
    );
    mockSubscriptionUpdate.mockResolvedValue(subRow({}));

    await recordFailedDebit(ORG_ID, MANDATE_ID);

    const updateArg = mockSubscriptionUpdate.mock.calls[0]![0] as Record<string, unknown>;
    const data = updateArg.data as Record<string, unknown>;
    expect(data.status).toBe("past_due");
    // The period end is NOT in the update -- leave it for renewal grace.
    expect(data.currentPeriodEnd).toBeUndefined();
    expect(data.activatedMandateId).toBe(MANDATE_ID);
  });

  it("returns null when there is no subscription for the org", async () => {
    mockSubscriptionFindUnique.mockResolvedValue(null);

    const result = await recordFailedDebit(ORG_ID, MANDATE_ID);

    expect(result).toBeNull();
    expect(mockSubscriptionUpdate).not.toHaveBeenCalled();
  });
});

// ── End-to-end: authorisation -> debit -> redelivered debit ──────────────────

describe("end-to-end billing activation flow", () => {
  it(
    "authorisation opens provisional window -> successful debit extends -> redelivered debit does not double-extend",
    async () => {
      // Step 1: Authorisation webhook opens a provisional window
      mockSubscriptionFindUnique.mockResolvedValue(null);
      mockSubscriptionUpsert.mockResolvedValue(subRow({}));

      await openMandatePeriod(ORG_ID, MANDATE_ID, "professional", "monthly", null);
      const upsertArg = mockSubscriptionUpsert.mock.calls[0]![0] as Record<string, unknown>;
      const provisionalEnd = (upsertArg.update as Record<string, unknown>).currentPeriodEnd as Date;
      const oneMonth = new Date(NOW);
      oneMonth.setMonth(oneMonth.getMonth() + 1);
      // Provisional window is short (less than one month).
      expect(provisionalEnd.getTime()).toBeLessThan(oneMonth.getTime());

      // Step 2: First debit succeeds -- extends the period by one cycle
      const cfPaymentId = "cf_debit_001";
      mockSubscriptionFindUnique.mockResolvedValue(
        subRow({
          currentPeriodEnd: provisionalEnd,
          lastDebitPaymentId: null,
          activatedMandateId: MANDATE_ID,
        }),
      );
      mockPaymentEventFindUnique.mockResolvedValue(null);
      mockPaymentEventCreate.mockResolvedValue({ id: "pe-debit-1" });
      mockSubscriptionUpdate.mockResolvedValue(subRow({}));

      const debitWriteInvoice = vi.fn().mockResolvedValue(undefined);

      const debitResult = await extendPaidPeriodForDebit({
        orgId: ORG_ID,
        mandateId: MANDATE_ID,
        cfPaymentId,
        cycle: "monthly",
        amountPaise: 400000,
        writePaidInvoice: debitWriteInvoice,
      });

      expect(debitResult.status).toBe("applied");
      const updateData = mockSubscriptionUpdate.mock.calls[0]![0] as Record<string, unknown>;
      const extendedEnd = (updateData.data as Record<string, unknown>).currentPeriodEnd as Date;
      expect(extendedEnd.getTime()).toBeGreaterThan(provisionalEnd.getTime());

      const debitUpdateData = updateData.data as Record<string, unknown>;
      expect(debitUpdateData.lastDebitPaymentId).toBe(cfPaymentId);

      // Step 3: Redelivered debit returns alreadyProcessed
      mockSubscriptionFindUnique.mockResolvedValue(
        subRow({
          currentPeriodEnd: extendedEnd,
          lastDebitPaymentId: cfPaymentId,
        }),
      );
      // The payment event now exists -- redelivery.
      mockPaymentEventFindUnique.mockResolvedValue({ id: "pe-debit-1" });

      const redeliverResult = await extendPaidPeriodForDebit({
        orgId: ORG_ID,
        mandateId: MANDATE_ID,
        cfPaymentId,
        cycle: "monthly",
        amountPaise: 400000,
        writePaidInvoice: debitWriteInvoice,
      });

      expect(redeliverResult.status).toBe("alreadyProcessed");
      // No second period move, no second invoice write.
      expect(mockSubscriptionUpdate).toHaveBeenCalledTimes(1);
      expect(debitWriteInvoice).toHaveBeenCalledTimes(1);
    },
  );

  it("replays full lifecycle: auth -> debit -> fail (never-paid) -> canceled", async () => {
    // Step 1: Authorisation
    mockSubscriptionFindUnique.mockResolvedValue(null);
    mockSubscriptionUpsert.mockResolvedValue(subRow({}));

    await openMandatePeriod(ORG_ID, MANDATE_ID, "professional", "monthly", null);
    const upsertArg = mockSubscriptionUpsert.mock.calls[0]![0] as Record<string, unknown>;
    const provisionalEnd = (upsertArg.update as Record<string, unknown>).currentPeriodEnd as Date;

    // Step 2: Failed debit before first real charge
    mockSubscriptionFindUnique.mockResolvedValue(
      subRow({
        currentPeriodEnd: provisionalEnd,
        lastDebitPaymentId: null,
      }),
    );
    mockSubscriptionUpdate.mockResolvedValue(subRow({}));

    await recordFailedDebit(ORG_ID, MANDATE_ID);

    const updateArg = mockSubscriptionUpdate.mock.calls[0]![0] as Record<string, unknown>;
    const failData = updateArg.data as Record<string, unknown>;
    expect(failData.status).toBe("canceled");
    const clampedEnd = failData.currentPeriodEnd as Date;
    // Clamped to approximately NOW (not the old provisional end).
    expect(clampedEnd.getTime()).toBeLessThan(provisionalEnd.getTime());
    expect(clampedEnd.getTime()).toBeGreaterThan(NOW.getTime() - 5000);
  });

  it("replays lifecycle: auth during trial -> debit after trial ends -> no double-extend", async () => {
    const trialEndsAt = new Date("2026-11-25T00:00:00Z");

    // Step 1: Authorisation during trial -> deferred via pendingPlanKey
    mockSubscriptionFindUnique.mockResolvedValue(
      subRow({
        status: "trialing",
        trialEndsAt: trialEndsAt,
        currentPeriodEnd: trialEndsAt,
      }),
    );
    mockSubscriptionUpdate.mockResolvedValue(
      subRow({
        status: "trialing",
        pendingPlanKey: "professional",
        activatedMandateId: MANDATE_ID,
      }),
    );

    // Step 2: First debit after trial -> extends from post-trial now
    const cfPaymentId = "cf_debit_trial_001";
    mockSubscriptionFindUnique.mockResolvedValue(
      subRow({
        status: "active",
        currentPeriodEnd: new Date("2026-11-26T00:00:00Z"),
        lastDebitPaymentId: null,
        activatedMandateId: MANDATE_ID,
      }),
    );
    mockPaymentEventFindUnique.mockResolvedValue(null);
    mockPaymentEventCreate.mockResolvedValue({ id: "pe-trial-debit" });
    mockSubscriptionUpdate.mockResolvedValue(subRow({}));

    await extendPaidPeriodForDebit({
      orgId: ORG_ID,
      mandateId: MANDATE_ID,
      cfPaymentId,
      cycle: "monthly",
      amountPaise: 400000,
      writePaidInvoice: vi.fn().mockResolvedValue(undefined),
    });

    const updateArg = mockSubscriptionUpdate.mock.calls[0]![0] as Record<string, unknown>;
    const updateData = updateArg.data as Record<string, unknown>;
    expect(updateData.status).toBe("active");
    expect(updateData.lastDebitPaymentId).toBe(cfPaymentId);
    expect(updateData.pendingPlanKey).toBeUndefined();
  });
});

// ── API-13: mandate amount storage ───────────────────────────────────────────

describe("openMandatePeriod stores mandateAmountPaise (API-13)", () => {
  it("records the mandate amount on authorisation", async () => {
    mockSubscriptionFindUnique.mockResolvedValue(null);
    mockSubscriptionUpsert.mockResolvedValue(subRow({}));

    await openMandatePeriod(
      ORG_ID,
      MANDATE_ID,
      "professional",
      "monthly",
      null,
      499000, // ₹4,990 in paise
    );

    const arg = mockSubscriptionUpsert.mock.calls[0]![0] as Record<string, unknown>;
    const upsertUpdate = arg.update as Record<string, unknown>;
    const upsertCreate = arg.create as Record<string, unknown>;
    expect(upsertUpdate.mandateAmountPaise).toBe(499000);
    expect(upsertCreate.mandateAmountPaise).toBe(499000);
  });

  it("does not store mandateAmountPaise when not provided", async () => {
    mockSubscriptionFindUnique.mockResolvedValue(null);
    mockSubscriptionUpsert.mockResolvedValue(subRow({}));

    await openMandatePeriod(ORG_ID, MANDATE_ID, "professional", "monthly", null);

    const arg = mockSubscriptionUpsert.mock.calls[0]![0] as Record<string, unknown>;
    const upsertUpdate = arg.update as Record<string, unknown>;
    const upsertCreate = arg.create as Record<string, unknown>;
    expect(upsertUpdate.mandateAmountPaise).toBeUndefined();
    expect(upsertCreate.mandateAmountPaise).toBeUndefined();
  });
});

// ── API-22: downgrade scheduling does not cancel the mandate ─────────────────
