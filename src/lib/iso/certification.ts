// Pure ISO certification-lifecycle constants + helpers (no DB/auth imports).

export const ISO_CERT_STAGES = [
  "preparation",
  "stage1",
  "stage2",
  "certified",
  "surveillance",
  "recertification",
] as const;
export type IsoCertStage = (typeof ISO_CERT_STAGES)[number];

export const ISO_CERT_STAGE_LABEL: Record<IsoCertStage, string> = {
  preparation: "Preparation",
  stage1: "Stage 1 audit",
  stage2: "Stage 2 audit",
  certified: "Certified",
  surveillance: "Surveillance",
  recertification: "Recertification",
};

/** Ordered rank for progress display (certified/surveillance/recert = achieved). */
export const isoCertRank: Record<IsoCertStage, number> = {
  preparation: 0,
  stage1: 1,
  stage2: 2,
  certified: 3,
  surveillance: 4,
  recertification: 5,
};

/** Whether the certificate is presently held (certified or maintaining it). */
export function isCertified(stage: string): boolean {
  return (
    stage === "certified" ||
    stage === "surveillance" ||
    stage === "recertification"
  );
}
