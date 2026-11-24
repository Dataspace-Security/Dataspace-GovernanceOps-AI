import { prisma } from "@/lib/prisma";
import { recomputeAssessment } from "@/lib/compliance/engine";
import { reconcileTaskForItem } from "@/lib/compliance/task-automation";
import { effectiveProviderCreds } from "./credentials";
import { getFetcher } from "./fetchers";
import { refreshAccessToken } from "./oauth";
import { readConnectorTokens, setConnectorTokens } from "./tokens";
import {
  getProvider,
  mapEvidenceToItems,
  nextStatusOnEvidence,
  type EvidenceDraft,
  type ControlItem,
} from "./registry";
import { chooseEvidenceSource, simulatedEvidenceAllowed } from "./simulated";

/**
 * API-14 (docs/review/2026-11-22): thrown when a sync has no real evidence
 * source — the live pull failed (or the connector is not connected) and the
 * synthesised fallback is disabled (always, in production). The SyncRun is
 * recorded as an error and NO evidence is written: a compliance product must
 * not record evidence that was never collected.
 */
export class NoEvidenceSourceError extends Error {
  constructor(providerKey: string) {
    super(
      `No evidence source for ${providerKey}: live collection is not connected and the simulated fallback is disabled.`,
    );
    this.name = "NoEvidenceSourceError";
  }
}

/**
 * Run one connector's sync: collect evidence (manual CSV drafts, or a live
 * API pull when the connector is genuinely connected), map it to the org's
 * active assessment controls, write Evidence rows tagged with the provider,
 * and record a SyncRun.
 *
 * Synthesised "mock" evidence is a dev/demo-only fallback, gated by
 * `CONNECTOR_MOCK=1` and never available in production (API-14). When there
 * is no source, the run is recorded as an error and nothing is written.
 *
 * Evidence flows to every in-progress assessment (so a multi-framework org
 * gets each program covered), falling back to the most recent assessment when
 * none are in progress.
 */
export async function runConnectorSync(
  orgId: string,
  providerKey: string,
  drafts?: EvidenceDraft[],
): Promise<{
  itemsCreated: number;
  dropped: number;
  syncRunId: string;
  simulated: boolean;
}> {
  const provider = getProvider(providerKey);
  if (!provider) throw new Error(`Unknown provider: ${providerKey}`);

  const connector = await prisma.connector.upsert({
    where: { orgId_provider: { orgId, provider: providerKey } },
    update: {},
    create: { orgId, provider: providerKey, status: "mock" },
  });

  const run = await prisma.syncRun.create({
    data: { connectorId: connector.id, status: "running" },
  });

  try {
    // Resolve the evidence source once per connector (API-14): explicit CSV
    // drafts win; else a live API pull when the connector is genuinely
    // connected; else the synthesised fallback ONLY when explicitly allowed
    // (dev/demo, never production). A failed live pull no longer silently
    // falls back to fabricated evidence.
    const live =
      drafts !== undefined ? null : await collectLiveEvidence(connector);
    const source = chooseEvidenceSource({
      drafts,
      live,
      providerMockEvidence: provider.mockEvidence,
      simulatedAllowed: simulatedEvidenceAllowed(process.env),
    });
    if (source.kind === "unavailable") {
      const err = new NoEvidenceSourceError(providerKey);
      await prisma.syncRun.update({
        where: { id: run.id },
        data: {
          status: "error",
          error: err.message,
          finishedAt: new Date(),
        },
      });
      throw err;
    }

    const targets = await resolveTargetAssessments(orgId);

    let itemsCreated = 0;
    let dropped = 0;
    for (const assessmentId of targets) {
      const res = await syncEvidenceToAssessment(
        assessmentId,
        providerKey,
        source.drafts,
        source.simulated,
      );
      itemsCreated += res.created;
      dropped = Math.max(dropped, res.unmapped); // worst-case across assessments
    }

    await prisma.$transaction([
      prisma.syncRun.update({
        where: { id: run.id },
        data: { status: "success", itemsCreated, finishedAt: new Date() },
      }),
      prisma.connector.update({
        where: { id: connector.id },
        data: { lastSyncedAt: new Date() },
      }),
    ]);

    return { itemsCreated, dropped, syncRunId: run.id, simulated: source.simulated };
  } catch (e) {
    // NoEvidenceSourceError already recorded the run; re-throw for the
    // caller (the cron handler records it per connector).
    if (e instanceof NoEvidenceSourceError) throw e;
    await prisma.syncRun.update({
      where: { id: run.id },
      data: {
        status: "error",
        error: e instanceof Error ? e.message : String(e),
        finishedAt: new Date(),
      },
    });
    throw e;
  }
}

/**
 * Pull real evidence from the provider's API (P1-1). Only for a genuinely
 * connected OAuth connector with a Bearer-token adapter; refreshes an expired
 * access token first (P3-6). Returns null on any miss.
 *
 * API-14: a miss no longer falls back to mock evidence — the caller
 * (chooseEvidenceSource) decides whether a synthesised source is allowed. A
 * live-collection failure is an error run, not fabricated evidence.
 */
async function collectLiveEvidence(connector: {
  id: string;
  orgId: string;
  provider: string;
  status: string;
  accessToken: string | null;
  refreshToken: string | null;
  expiresAt: Date | null;
}): Promise<EvidenceDraft[] | null> {
  if (connector.status !== "connected") return null;
  const fetcher = getFetcher(connector.provider);
  if (!fetcher) return null;

  let { accessToken } = readConnectorTokens(connector);
  if (!accessToken) return null;

  // Refresh an expired token before calling the API.
  if (connector.expiresAt && connector.expiresAt.getTime() < Date.now()) {
    const { refreshToken } = readConnectorTokens(connector);
    if (!refreshToken) return null;
    const creds = await effectiveProviderCreds(
      connector.orgId,
      connector.provider,
    );
    const refreshed = await refreshAccessToken(
      connector.provider,
      refreshToken,
      creds,
    );
    if (!refreshed) return null; // can't refresh → fall back to mock
    await setConnectorTokens(connector.id, refreshed);
    accessToken = refreshed.accessToken;
  }

  try {
    return await fetcher({ accessToken });
  } catch {
    return null;
  }
}

/**
 * The assessments a sync should write evidence into: every in-progress
 * assessment (covers multi-framework orgs), or the most recent one as a
 * fallback when nothing is in progress.
 */
async function resolveTargetAssessments(orgId: string): Promise<string[]> {
  const active = await prisma.assessment.findMany({
    where: { orgId, status: "in_progress" },
    select: { id: true },
  });
  if (active.length > 0) return active.map((a) => a.id);

  const latest = await prisma.assessment.findFirst({
    where: { orgId },
    orderBy: { createdAt: "desc" },
    select: { id: true },
  });
  return latest ? [latest.id] : [];
}

/**
 * Map + write evidence into a single assessment. Returns the rows created and
 * how many drafts couldn't be placed (no free control to attach to).
 */
async function syncEvidenceToAssessment(
  assessmentId: string,
  providerKey: string,
  source: EvidenceDraft[],
  simulated: boolean,
): Promise<{ created: number; unmapped: number }> {
  const items = await prisma.assessmentItem.findMany({
    where: { assessmentId, applicable: true },
    orderBy: { id: "asc" }, // stable order → deterministic draft→control mapping
    select: {
      id: true,
      status: true,
      control: { select: { category: true } },
    },
  });
  if (items.length === 0) return { created: 0, unmapped: source.length };

  const statusById = new Map(items.map((i) => [i.id, i.status]));
  const controlItems: ControlItem[] = items.map((i) => ({
    itemId: i.id,
    category: i.control.category,
  }));

  const mapped = mapEvidenceToItems(source, controlItems);
  const unmapped = source.length - mapped.length;

  // Dedup by this connector's evidence label within the assessment. Keying on
  // label (not item) is robust to a draft mapping to a different control across
  // runs — otherwise every "Sync now"/cron tick would re-create rows. Without
  // it, evidence bloats unbounded over time.
  const existing = await prisma.evidence.findMany({
    where: {
      assessmentItemId: { in: controlItems.map((c) => c.itemId) },
      source: providerKey,
    },
    select: { fileName: true },
  });
  const seen = new Set(existing.map((e) => e.fileName ?? ""));

  // API-14: a simulated source must be a dev/demo placeholder only. It is
  // recorded with isSimulated=true and NEVER advances a control's status,
  // recompute the assessment, or progress remediation tasks — so it cannot
  // inflate a readiness score or flow into scoring.
  const canAdvance = !simulated;

  let created = 0;
  let advanced = 0;
  const touchedItemIds = new Set<string>();
  for (const { itemId, draft } of mapped) {
    if (seen.has(draft.label)) continue; // already collected — skip duplicate
    seen.add(draft.label);
    await prisma.evidence.create({
      data: {
        assessmentItemId: itemId,
        kind: "link",
        url: `connector://${providerKey}`,
        fileName: draft.label,
        note: draft.note,
        status: "uploaded",
        source: providerKey,
        isSimulated: simulated,
      },
    });
    created++;

    if (!canAdvance) continue;

    // Arriving (real) evidence advances a not-yet-started control to partial.
    touchedItemIds.add(itemId);
    const current = statusById.get(itemId);
    if (current) {
      const next = nextStatusOnEvidence(current);
      if (next !== current) {
        await prisma.assessmentItem.update({
          where: { id: itemId },
          data: { status: next },
        });
        advanced++;
      }
    }
  }

  // Recompute the assessment once if any control advanced (real evidence only).
  if (advanced > 0) await recomputeAssessment(assessmentId);

  // Auto-progress the remediation tasks for any control that got real evidence.
  for (const itemId of touchedItemIds) {
    await reconcileTaskForItem(itemId, null);
  }

  return { created, unmapped };
}
