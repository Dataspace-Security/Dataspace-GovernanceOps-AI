/**
 * Pure scoring for the mock Stage 2 audit simulator. Each question is self-rated
 * evidenced / partial / gap (or n/a, which is excluded). Readiness per area and
 * overall is the weighted share of answered (non-na) questions. No prisma/next
 * imports → unit-testable.
 */

import {
  ISO_SIM_AREAS,
  ISO_STAGE2_QUESTIONS,
  type IsoSimQuestion,
} from "@/content/iso-stage2-questions";

export const ISO_SIM_STATUSES = ["evidenced", "partial", "gap", "na"] as const;
export type IsoSimStatus = (typeof ISO_SIM_STATUSES)[number];

/** Score weight per response status. `na` is excluded from the denominator. */
const WEIGHT: Record<string, number> = { evidenced: 1, partial: 0.5, gap: 0 };

export type SimResponse = { questionId: string; status: string };

export type SimAreaScore = {
  key: string;
  label: string;
  ref: string;
  /** Questions in this area. */
  total: number;
  /** Answered (non-na) questions. */
  answered: number;
  evidenced: number;
  partial: number;
  gap: number;
  /** Readiness % over answered questions (0 when none answered). */
  pct: number;
};

export type SimScore = {
  /** Per-area breakdown, in catalog order. */
  areas: SimAreaScore[];
  /** Total questions in the bank. */
  total: number;
  /** Total answered (non-na). */
  answered: number;
  /** Total gaps flagged. */
  gaps: number;
  /** Weighted overall readiness % over answered questions. */
  overall: number;
  /** Areas with the lowest readiness (answered, pct < 100), worst first. */
  weakest: SimAreaScore[];
  /** Whether the simulation has been started (≥1 answer). */
  started: boolean;
};

/**
 * Score a set of responses against the question bank. Unknown question ids are
 * ignored; questions with no response (or "na") don't count toward readiness.
 */
export function simulatorScore(
  responses: SimResponse[],
  questions: IsoSimQuestion[] = ISO_STAGE2_QUESTIONS,
): SimScore {
  const byId = new Map(responses.map((r) => [r.questionId, r.status]));

  const areas: SimAreaScore[] = ISO_SIM_AREAS.map((a) => {
    const qs = questions.filter((q) => q.area === a.key);
    let answered = 0;
    let evidenced = 0;
    let partial = 0;
    let gap = 0;
    let weight = 0;
    for (const q of qs) {
      const status = byId.get(q.id);
      if (!status || status === "na") continue;
      answered++;
      weight += WEIGHT[status] ?? 0;
      if (status === "evidenced") evidenced++;
      else if (status === "partial") partial++;
      else if (status === "gap") gap++;
    }
    return {
      key: a.key,
      label: a.label,
      ref: a.ref,
      total: qs.length,
      answered,
      evidenced,
      partial,
      gap,
      pct: answered === 0 ? 0 : Math.round((weight / answered) * 100),
    };
  });

  const answered = areas.reduce((s, a) => s + a.answered, 0);
  const weight = areas.reduce(
    (s, a) => s + (a.evidenced * 1 + a.partial * 0.5),
    0,
  );
  const gaps = areas.reduce((s, a) => s + a.gap, 0);

  return {
    areas,
    total: questions.length,
    answered,
    gaps,
    overall: answered === 0 ? 0 : Math.round((weight / answered) * 100),
    weakest: areas
      .filter((a) => a.answered > 0 && a.pct < 100)
      .sort((x, y) => x.pct - y.pct)
      .slice(0, 3),
    started: answered > 0,
  };
}
