/**
 * Pure ISO/IEC 27001 Trust Center logic — derives the public-facing status badge
 * from the certification stage and overall readiness. Used by the public Trust
 * Center page and the internal share control. No prisma/next imports →
 * unit-testable.
 */

export const ISO_CERT_STAGE_LABEL: Record<string, string> = {
  preparation: "Preparation",
  stage1: "Stage 1 audit",
  stage2: "Stage 2 audit",
  certified: "Certified",
  surveillance: "Surveillance",
  recertification: "Recertification",
};

export type IsoTrustTone = "ok" | "progress" | "early";

export type IsoTrustBadge = {
  /** Stable key for styling/testing. */
  key: "certified" | "in_audit" | "ready" | "developing" | "early";
  /** Public-facing label, e.g. "ISO 27001 Certified". */
  label: string;
  tone: IsoTrustTone;
};

/**
 * The public badge. A certified (or surveillance/recertification) stage always
 * reads "Certified"; an in-progress stage-1/2 audit reads "Audit in progress";
 * otherwise the badge reflects readiness: ready (≥80), developing (≥50), early.
 */
export function isoTrustBadge(input: {
  stage: string | null | undefined;
  overallPct: number;
}): IsoTrustBadge {
  const stage = input.stage ?? "preparation";
  if (
    stage === "certified" ||
    stage === "surveillance" ||
    stage === "recertification"
  ) {
    return { key: "certified", label: "ISO 27001 Certified", tone: "ok" };
  }
  if (stage === "stage1" || stage === "stage2") {
    return {
      key: "in_audit",
      label: "ISO 27001 Audit in progress",
      tone: "progress",
    };
  }
  if (input.overallPct >= 80) {
    return {
      key: "ready",
      label: "ISO 27001 Certification-ready",
      tone: "progress",
    };
  }
  if (input.overallPct >= 50) {
    return {
      key: "developing",
      label: "ISO 27001 Implementation in progress",
      tone: "early",
    };
  }
  return {
    key: "early",
    label: "ISO 27001 Programme established",
    tone: "early",
  };
}
