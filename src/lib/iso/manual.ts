// Pure ISMS Manual lib (no DB/auth imports). Assembles the apex clause-7.5
// document — a single, audit-ready description of the ISMS — from data the
// workspace already holds (scope 4.3, policy 5.2, roles 5.3, risk 6.1, SoA,
// objectives 6.2, documented info 7.5, evaluation 9, improvement 10). The
// deterministic builder is the source of truth; an LLM may only refine the
// prose of each section's body (see ai.ts draftIsmsManual). Degrades
// gracefully: sections fall back to a stated "not yet documented" where the
// underlying register is empty, so the manual is always assemblable.

export type IsmsManualInput = {
  orgName: string;
  scopeStatement: string;
  scopeApproved: boolean;
  riskMethod: string;
  policyApproved: number;
  policyTotal: number;
  soaApplicable: number;
  soaImplemented: number;
  soaJustified: number;
  clausePct: number;
  objectivesActive: number;
  legalCount: number;
  partiesActive: number;
  assetsActive: number;
  /** Distinct control-owner roles (stands in for the 5.3 roles register). */
  ownerRoles: string[];
  documentedInfo: { label: string; present: boolean }[];
  readinessOverall: number;
  readinessBand: string;
  /** Context issues (clause 4.1) — empty until that register exists. */
  contextIssues: string[];
};

export type ManualSection = { key: string; heading: string; body: string };
export type IsmsManual = { title: string; sections: ManualSection[] };

const humanList = (xs: string[], cap = 8): string => {
  const clean = xs.map((s) => s.trim()).filter(Boolean);
  if (clean.length === 0) return "";
  if (clean.length <= cap) return clean.join(", ");
  return `${clean.slice(0, cap).join(", ")} (and ${clean.length - cap} more)`;
};

/** Deterministic ISMS Manual, grounded strictly in the supplied facts. */
export function ismsManualFallback(i: IsmsManualInput): IsmsManual {
  const org = i.orgName.trim() || "The organisation";
  const docCount = i.documentedInfo.filter((d) => d.present).length;
  const docTotal = i.documentedInfo.length;

  const sections: ManualSection[] = [
    {
      key: "introduction",
      heading: "1. Introduction",
      body: `This ISMS Manual describes the Information Security Management System (ISMS) established and operated by ${org} in conformity with ISO/IEC 27001:2022. It is the apex document of the ISMS (clause 7.5) and references the policies, procedures and records that implement it. The ISMS is currently at ${i.readinessOverall}% readiness (${i.readinessBand}).`,
    },
    {
      key: "scope",
      heading: "2. Scope of the ISMS (clause 4.3)",
      body: i.scopeStatement.trim()
        ? `${i.scopeStatement.trim()}${i.scopeApproved ? "" : "\n\n(The scope statement is in draft and pending approval.)"}`
        : "The scope of the ISMS has not yet been documented. Define the boundaries and applicability of the ISMS on the ISMS Scope page (clause 4.3).",
    },
    {
      key: "context",
      heading: "3. Context of the organisation (clauses 4.1, 4.2)",
      body:
        (i.contextIssues.length
          ? `Internal and external issues relevant to the ISMS: ${humanList(i.contextIssues)}. `
          : "Internal and external issues relevant to the ISMS are reviewed at management review. ") +
        (i.partiesActive > 0
          ? `${i.partiesActive} interested party(ies) and their requirements are recorded in the interested-parties register (clause 4.2).`
          : "Interested parties and their requirements are to be recorded in the interested-parties register (clause 4.2)."),
    },
    {
      key: "leadership",
      heading: "4. Leadership & policy (clauses 5.1, 5.2)",
      body:
        `Top management demonstrates leadership and commitment to the ISMS and has established an information security policy appropriate to the purpose of ${org}. ` +
        (i.policyTotal > 0
          ? `${i.policyApproved} of ${i.policyTotal} ISMS policies are approved and maintained in the policy library.`
          : "ISMS policies are maintained in the policy library."),
    },
    {
      key: "roles",
      heading: "5. Organisational roles & responsibilities (clause 5.3)",
      body: i.ownerRoles.length
        ? `Responsibilities and authorities for information security are assigned and communicated. Roles relevant to the ISMS include: ${humanList(i.ownerRoles)}.`
        : "Responsibilities and authorities for information security are assigned and communicated by top management; roles relevant to the ISMS are recorded in the roles register.",
    },
    {
      key: "risk",
      heading: "6. Information security risk management (clause 6.1)",
      body:
        (i.riskMethod.trim()
          ? `Risks are assessed and treated using the documented methodology: ${i.riskMethod.trim()}. `
          : "Risks are assessed (likelihood × impact) and treated, with residual risk accepted by risk owners. ") +
        `The Statement of Applicability records ${i.soaApplicable} applicable Annex A control(s), of which ${i.soaImplemented} are implemented and ${i.soaJustified} carry a documented justification (clause 6.1.3).`,
    },
    {
      key: "objectives",
      heading: "7. Information security objectives (clause 6.2)",
      body:
        i.objectivesActive > 0
          ? `${i.objectivesActive} measurable information security objective(s) are set at relevant functions and levels, monitored and reviewed.`
          : "Measurable information security objectives are to be set at relevant functions and levels (clause 6.2).",
    },
    {
      key: "support",
      heading: "8. Support & documented information (clause 7)",
      body:
        `Resources, competence and awareness are provided to support the ISMS, and ${i.assetsActive} information asset(s) are recorded in the asset inventory. ` +
        (i.legalCount > 0
          ? `${i.legalCount} legal, statutory, regulatory and contractual requirement(s) are tracked (Annex A 5.31). `
          : "") +
        `Documented information required by ISO/IEC 27001 is controlled (clause 7.5): ${docCount}/${docTotal} required documents are in place.`,
    },
    {
      key: "operation",
      heading: "9. Operation (clause 8)",
      body: "The ISMS plans and controls the operations needed to meet its requirements, implements the risk treatment plan, and manages changes that affect the ISMS through the change-control process (clauses 8.1–8.3).",
    },
    {
      key: "evaluation",
      heading: "10. Performance evaluation (clause 9)",
      body: `ISMS performance is monitored, measured, analysed and evaluated; clause 4–10 conformance is ${i.clausePct}%. Internal audits and management reviews are conducted to confirm the ISMS remains suitable, adequate and effective (clauses 9.1–9.3).`,
    },
    {
      key: "improvement",
      heading: "11. Improvement (clause 10)",
      body: "Nonconformities are corrected and their root cause addressed through corrective action, and the organisation continually improves the suitability, adequacy and effectiveness of the ISMS (clauses 10.1, 10.2).",
    },
  ];

  return { title: `ISMS Manual — ${org}`, sections };
}
