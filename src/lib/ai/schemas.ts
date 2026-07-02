import { z } from "zod";

// LLM outputs vary in casing/synonyms; normalise before validating so a slightly
// different label ("medium", "1") doesn't drop the whole enrichment to null.
const priority = z.preprocess(
  (v) => {
    if (typeof v !== "string") return v;
    const s = v.toLowerCase().trim();
    return { medium: "med", moderate: "med", critical: "critical" }[s] ?? s;
  },
  z.enum(["critical", "high", "med", "low"]),
);

const effort = z.preprocess(
  (v) => {
    if (typeof v !== "string") return v;
    const s = v.toLowerCase().trim();
    return (
      { medium: "med", moderate: "med", small: "low", large: "high" }[s] ?? s
    );
  },
  z.enum(["low", "med", "high"]),
);

const intCoerce = (min: number, max: number) =>
  z.coerce.number().int().min(min).max(max).catch(min);

// ── Generate / enrichment ────────────────────────────────────
export const RoadmapPhaseSchema = z.object({
  phase: intCoerce(1, 6),
  title: z.string().max(160),
  focus: z.string().max(800),
  controlCodes: z.array(z.string().max(24)).max(40).default([]),
});

export const ItemEnrichmentSchema = z.object({
  code: z.string().max(24),
  guidance: z.string().max(1200),
  recommendation: z.string().max(800),
  priority,
  effortLevel: effort,
  timelineDays: intCoerce(1, 365),
  ownerRole: z.string().max(160),
});

export const EnrichmentSchema = z.object({
  executiveSummary: z.string().max(2500),
  roadmap: z.array(RoadmapPhaseSchema).max(6).default([]),
  items: z.array(ItemEnrichmentSchema).max(40).default([]),
});
export type Enrichment = z.infer<typeof EnrichmentSchema>;
export type ItemEnrichment = z.infer<typeof ItemEnrichmentSchema>;

// ── Interview ────────────────────────────────────────────────
export const ProfileDraftSchema = z
  .object({
    name: z.string().max(200),
    industrySector: z.string().max(120),
    customerType: z.enum(["B2C", "B2B", "both"]),
    employeeBand: z.string().max(60),
    dataSubjectCategories: z.array(z.string().max(60)).max(10),
    rbiRegulated: z.boolean(),
    sebiRegulated: z.boolean(),
    irdaiRegulated: z.boolean(),
    telecom: z.boolean(),
    healthcare: z.boolean(),
    govtEntity: z.boolean(),
    usesProcessors: z.boolean(),
    crossBorder: z.boolean(),
    doesMarketing: z.boolean(),
    processesChildren: z.boolean(),
    processesEmployees: z.boolean(),
    likelySDF: z.boolean(),
  })
  .partial();
export type ProfileDraft = z.infer<typeof ProfileDraftSchema>;

export const ScopeDraftSchema = z
  .object({
    departments: z.array(z.string().max(80)).max(20),
    dataCategories: z.array(z.string().max(80)).max(20),
    processingActivities: z.array(z.string().max(80)).max(20),
    thirdPartyTypes: z.array(z.string().max(80)).max(20),
  })
  .partial();
export type ScopeDraft = z.infer<typeof ScopeDraftSchema>;

export const InterviewTurnSchema = z.object({
  reply: z.string().max(800),
  done: z.boolean(),
  profile: ProfileDraftSchema.optional(),
  scope: ScopeDraftSchema.optional(),
});
export type InterviewTurn = z.infer<typeof InterviewTurnSchema>;
