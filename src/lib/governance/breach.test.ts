import { describe, it, expect } from "vitest";
import {
  renderBreachNotice,
  breachNoticeRollup,
  dispatchTransition,
  type BreachIncidentLike,
} from "./breach";

const inc: BreachIncidentLike = {
  title: "Vendor DB exposure",
  type: "unauthorised_access",
  severity: "high",
  dataCategories: ["email", "phone"],
  affectedCount: 1200,
  description: "A misconfigured backup was publicly reachable.",
  discoveredAt: new Date("2026-03-01T00:00:00.000Z"),
};

describe("renderBreachNotice", () => {
  it("board intimation cites §8(6), the categories, count and date", () => {
    const { subject, body } = renderBreachNotice(inc, "board");
    expect(subject).toContain("Vendor DB exposure");
    expect(body).toContain("Data Protection Board");
    expect(body).toContain("Section 8(6)");
    expect(body).toContain("email, phone");
    expect(body).toContain("1200");
    expect(body).toContain("2026-03-01");
  });

  it("principal notice is addressed to the individual and is plain-language", () => {
    const { subject, body } = renderBreachNotice(inc, "principal");
    expect(subject).toContain("your personal data");
    expect(body).toContain("Dear data principal");
    expect(body).toContain("What happened");
    expect(body).toContain("email, phone");
  });

  it("handles a null affected count and empty categories gracefully", () => {
    const { body } = renderBreachNotice(
      { ...inc, affectedCount: null, dataCategories: [] },
      "board",
    );
    expect(body).toContain("a number of");
    expect(body).toContain("personal data");
  });
});

describe("breachNoticeRollup", () => {
  it("returns null per kind when there are no notices", () => {
    expect(breachNoticeRollup([])).toEqual({ board: null, principal: null });
  });

  it("takes the most-advanced status per kind", () => {
    const r = breachNoticeRollup([
      { kind: "board", status: "draft" },
      { kind: "board", status: "dispatched" },
      { kind: "principal", status: "approved" },
    ]);
    expect(r.board).toBe("dispatched");
    expect(r.principal).toBe("approved");
  });
});

describe("dispatchTransition", () => {
  const now = new Date("2026-03-05T00:00:00.000Z");

  it("stamps dispatchedAt and asks for resync when entering dispatched", () => {
    const t = dispatchTransition("approved", "dispatched", null, now);
    expect(t.dispatchedAt).toEqual(now);
    expect(t.resync).toBe(true);
  });

  it("clears dispatchedAt and asks for resync when reverting from dispatched", () => {
    const prev = new Date("2026-03-01T00:00:00.000Z");
    const t = dispatchTransition("dispatched", "draft", prev, now);
    expect(t.dispatchedAt).toBeNull();
    expect(t.resync).toBe(true);
  });

  it("preserves dispatchedAt and skips resync when dispatch-state is unchanged", () => {
    const prev = new Date("2026-03-01T00:00:00.000Z");
    expect(dispatchTransition("dispatched", "dispatched", prev, now)).toEqual({
      dispatchedAt: prev,
      resync: false,
    });
    expect(dispatchTransition("draft", "approved", null, now)).toEqual({
      dispatchedAt: null,
      resync: false,
    });
  });
});
