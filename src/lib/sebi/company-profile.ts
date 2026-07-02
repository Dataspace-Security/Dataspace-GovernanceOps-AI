/**
 * Company-structure context for SEBI policy generation (S44-3). Assembles the
 * RE's structural facts — type, CSCRF category, sizing, systems inventory,
 * readiness and top gaps — so the AI policy drafter can tailor a policy to the
 * specific entity. Server module (Prisma).
 */
import { prisma } from "@/lib/prisma";
import { getSebiAiContext } from "./ai-context";
import { isReCategory, categoryScopeSummary } from "./profile";
import { SEBI_CSCRF_STANDARDS } from "../../../prisma/seed-data/sebi-cscrf-catalog";

export type SebiCompanyProfile = {
  company: string;
  reTypeLabel: string;
  categoryLabel: string;
  scopeSummary: string | null;
  sizing: string[];
  systemsSummary: string;
  readiness: number;
  topGaps: string[];
};

const humanize = (s: string) =>
  s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

function sizingFrom(thresholds: unknown): string[] {
  if (!thresholds || typeof thresholds !== "object") return [];
  const out: string[] = [];
  for (const [k, v] of Object.entries(thresholds as Record<string, unknown>)) {
    if (v === null || v === undefined || v === "") continue;
    out.push(`${humanize(k)}: ${String(v)}`);
  }
  return out.slice(0, 8);
}

export async function getSebiCompanyProfile(
  orgId: string,
): Promise<SebiCompanyProfile> {
  const [ctx, profile, systems] = await Promise.all([
    getSebiAiContext(orgId),
    prisma.sebiProfile.findUnique({ where: { orgId } }),
    prisma.systemAsset.findMany({
      where: { orgId },
      select: { criticality: true, hostingType: true },
    }),
  ]);

  const reTypeLabel = profile?.reType
    ? humanize(profile.reType)
    : "SEBI Regulated Entity";

  let scopeSummary: string | null = null;
  if (profile && isReCategory(profile.reCategory)) {
    const s = categoryScopeSummary(SEBI_CSCRF_STANDARDS, profile.reCategory);
    scopeSummary = `${s.inScope} of ${s.total} CSCRF standards in scope for this category`;
  }

  const total = systems.length;
  const critical = systems.filter(
    (s) => s.criticality === "high" || s.criticality === "critical",
  ).length;
  const hosting = [
    ...new Set(systems.map((s) => s.hostingType).filter(Boolean)),
  ] as string[];
  const systemsSummary =
    total === 0
      ? "No systems catalogued in the inventory yet"
      : `${total} system${total === 1 ? "" : "s"} catalogued` +
        (critical ? `, ${critical} critical/high` : "") +
        (hosting.length ? `; hosting: ${hosting.join(", ")}` : "");

  return {
    company: ctx.company,
    reTypeLabel,
    categoryLabel: ctx.role,
    scopeSummary,
    sizing: sizingFrom(profile?.thresholds),
    systemsSummary,
    readiness: ctx.readiness,
    topGaps: ctx.topGaps,
  };
}

/** A compact text block for grounding the LLM prompt. */
export function companyProfileText(p: SebiCompanyProfile): string {
  const lines = [
    `Entity: ${p.company}`,
    `RE type: ${p.reTypeLabel}`,
    `CSCRF category: ${p.categoryLabel}`,
  ];
  if (p.scopeSummary) lines.push(`Scope: ${p.scopeSummary}`);
  if (p.sizing.length) lines.push(`Sizing: ${p.sizing.join("; ")}`);
  lines.push(`Systems: ${p.systemsSummary}`);
  lines.push(`CSCRF readiness: ${p.readiness}%`);
  if (p.topGaps.length)
    lines.push(`Top open gaps: ${p.topGaps.slice(0, 6).join("; ")}`);
  return lines.join("\n");
}
