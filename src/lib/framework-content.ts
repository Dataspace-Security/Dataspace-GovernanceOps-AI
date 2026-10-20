/**
 * Public marketing content for the framework library and the per-framework
 * detail pages (/frameworks, /frameworks/[slug]).
 *
 * Names, prices, control counts and trial lengths are NOT repeated here —
 * they come from `FRAMEWORK_PRODUCTS` so the site can never drift from what
 * the checkout sells. Module lists mirror the real app modules under
 * /compliance, /sebi and /iso.
 *
 * Pure data — safe to import from server and client components.
 */

export type Tone = "dp" | "se" | "is";

export type LiveFramework = {
  /** Key in FRAMEWORK_PRODUCTS. */
  key: "dpdp" | "sebi_cscrf" | "iso_27001";
  /** URL segment under /frameworks. */
  slug: "dpdp" | "sebi-cscrf" | "iso-27001";
  code: string;
  tone: Tone;
  category: string;
  filters: readonly LibraryFilter[];
  /** One-line scope for the library card. */
  scope: string;
  /** Short module tags for the library card. */
  tags: readonly string[];
  /** Typical time to a first audit-ready state, as shown in the design. */
  readiness: string;
  detail: FrameworkDetail;
};

export type FrameworkDetail = {
  title: string;
  intro: string;
  metaDescription: string;
  who: {
    heading: string;
    lede: string;
    roles: readonly { title: string; body: string }[];
  };
  modulesLede: string;
  modules: readonly { name: string; text: string }[];
  steps: readonly { name: string; text: string }[];
  stat: { value: string; label: string; body: string };
  faqs: readonly { q: string; a: string }[];
  ctaTitle: string;
  ctaBody: string;
};

export type LibraryFilter =
  "Privacy" | "Cyber resilience" | "Security standards" | "Sector regulators";

export const LIBRARY_FILTERS: readonly LibraryFilter[] = [
  "Privacy",
  "Cyber resilience",
  "Security standards",
  "Sector regulators",
];

export const LIVE_FRAMEWORKS: readonly LiveFramework[] = [
  {
    key: "dpdp",
    slug: "dpdp",
    code: "DP",
    tone: "dp",
    category: "Privacy · India",
    filters: ["Privacy"],
    scope:
      "India's Digital Personal Data Protection Act — consent, data-principal rights, breach notification and Data Fiduciary obligations.",
    tags: [
      "Assessment",
      "RoPA",
      "DPIA",
      "Consent ledger",
      "DPR portal",
      "Breach register",
    ],
    readiness: "~60 days",
    detail: {
      title: "DPDP Act 2023 Compliance Suite",
      intro:
        "India's Digital Personal Data Protection Act, end to end — from a structured assessment to the operational registers a Data Fiduciary must run every day.",
      metaDescription:
        "DPDP Act 2023 compliance software: readiness assessment, RoPA, DPIA, consent ledger, data-principal request portal with SLA clocks and breach register — included in every Dataspace GovernanceOps AI plan.",
      who: {
        heading:
          "If you process personal data of individuals in India, the Act applies.",
        lede: "The suite scopes your obligations by role, so each team sees only the controls that apply to it.",
        roles: [
          {
            title: "Data Fiduciaries",
            body: "Any business that decides why and how personal data is processed — notice, consent, rights, safeguards and breach notification.",
          },
          {
            title: "Significant Data Fiduciaries",
            body: "Additional duties once notified — a Data Protection Officer, an independent data auditor and periodic DPIAs.",
          },
          {
            title: "Data Processors",
            body: "Vendors processing on a fiduciary's behalf — contracts, security safeguards and the evidence your clients will ask for.",
          },
        ],
      },
      modulesLede:
        "Nine modules, all sharing one evidence base with your other frameworks.",
      modules: [
        {
          name: "Assessment & readiness score",
          text: "Structured questions scoped to your role, with a live readiness score and an AI-refined action plan.",
        },
        {
          name: "Record of Processing (RoPA)",
          text: "Every processing activity, purpose, data category and retention period in one register.",
        },
        {
          name: "DPIA",
          text: "Data protection impact assessments with risk scoring, mitigations and sign-off.",
        },
        {
          name: "Consent ledger",
          text: "Notice versions and consent records, with withdrawal tracked end to end.",
        },
        {
          name: "Processor DPAs",
          text: "Processor contracts, safeguards and due-diligence evidence per vendor.",
        },
        {
          name: "Breach register",
          text: "Incident log with a breach-notification workflow for the Board and affected principals.",
        },
        {
          name: "Data-principal request portal",
          text: "Access, correction, erasure and grievance requests with SLA clocks.",
        },
        {
          name: "Evidence hub",
          text: "Upload once — evidence links to every control and framework it satisfies.",
        },
        {
          name: "Audit pack",
          text: "Board, auditor and regulator packs in PDF, Excel or ZIP in one click.",
        },
      ],
      steps: [
        {
          name: "Scope",
          text: "Confirm your role, data categories and processing activities.",
        },
        {
          name: "Assess",
          text: "Answer the controls in English or हिन्दी and get a readiness score.",
        },
        {
          name: "Remediate",
          text: "The AI consultant prioritises gaps with owners and due dates.",
        },
        {
          name: "Evidence & report",
          text: "Attach evidence, run the registers and export the audit pack.",
        },
      ],
      stat: {
        value: "₹250 crore",
        label: "Maximum penalty under the DPDP Act Schedule",
        body: "Failing to take reasonable security safeguards to prevent a personal data breach carries the Act's highest penalty. Documented controls and evidence are your first line of defence.",
      },
      faqs: [
        {
          q: "Is the DPDP suite included in every plan?",
          a: "Yes. Starter, Professional and Enterprise all include the full DPDP Act 2023 suite. SEBI CSCRF and ISO/IEC 27001:2022 are add-ons.",
        },
        {
          q: "Can data principals submit requests directly?",
          a: "Yes — the data-principal request portal takes access, correction, erasure and grievance requests, and runs an SLA clock on each one.",
        },
        {
          q: "Can I run it in Hindi?",
          a: "Yes. Assessments and the platform interface are available in English and हिन्दी.",
        },
        {
          q: "Is this legal advice?",
          a: "No. Dataspace GovernanceOps AI is awareness and readiness tooling. For legal interpretation, consult your counsel.",
        },
      ],
      ctaTitle: "Start your DPDP assessment today",
      ctaBody: "Included in every plan. Readiness score in your first session.",
    },
  },
  {
    key: "sebi_cscrf",
    slug: "sebi-cscrf",
    code: "SE",
    tone: "se",
    category: "Cyber resilience · SEBI",
    filters: ["Cyber resilience", "Sector regulators"],
    scope:
      "SEBI's Cyber Security & Cyber Resilience Framework, graded to your RE category, with the Annexure-K Cyber Capability Index.",
    tags: [
      "RE scoping",
      "CCI workbook",
      "VAPT register",
      "Cyber audit",
      "SBOM",
      "Submissions",
    ],
    readiness: "~120 days",
    detail: {
      title: "SEBI CSCRF Compliance Suite",
      intro:
        "SEBI's Cyber Security & Cyber Resilience Framework for regulated entities — graded to your RE category, with the Annexure-K Cyber Capability Index computed from real measured values.",
      metaDescription:
        "SEBI CSCRF compliance software for regulated entities: RE-category scoping, CCI workbook with all 23 Annexure-K parameters, VAPT and cyber-audit registers, SBOM, exceptions, submissions and a statutory calendar.",
      who: {
        heading:
          "If you are a SEBI-regulated entity, CSCRF sets your cyber baseline.",
        lede: "Obligations scale with your RE category. The suite scopes you first, so you only work on the controls that apply.",
        roles: [
          {
            title: "Market infrastructure institutions",
            body: "Exchanges, clearing corporations and depositories — the most extensive control set, with the Cyber Capability Index.",
          },
          {
            title: "Qualified and mid-size REs",
            body: "Brokers, depository participants, AMCs and other intermediaries above the size thresholds, with graded controls and periodic audits.",
          },
          {
            title: "Small-size and self-certification REs",
            body: "Smaller intermediaries with a lighter, proportionate control set — still with evidence and declarations to file.",
          },
        ],
      },
      modulesLede:
        "Nine modules built around how SEBI expects you to evidence and report cyber resilience.",
      modules: [
        {
          name: "RE profile & scoping",
          text: "Your RE category from the official criteria, with the control set and timelines that follow from it.",
        },
        {
          name: "Assessment & compliance matrix",
          text: "Structured questions across govern, identify, protect, detect, respond and recover, with a live matrix.",
        },
        {
          name: "CCI workbook",
          text: "All 23 weighted Annexure-K parameters, computed from measured values with maturity bands.",
        },
        {
          name: "VAPT register",
          text: "Findings, severities, owners and retest status — tracked to closure.",
        },
        {
          name: "Cyber audit",
          text: "Audit scope, observations and closure evidence in one place.",
        },
        {
          name: "Supply chain & SBOM",
          text: "Third-party and software bill-of-materials records for your critical systems.",
        },
        {
          name: "Exceptions register",
          text: "Approved deviations with justification, compensating controls and expiry.",
        },
        {
          name: "Incident timeline & SOC efficacy",
          text: "Incident records with timelines, plus SOC monitoring effectiveness measures.",
        },
        {
          name: "Submissions & calendar",
          text: "Statutory filings, CCI submissions and MD/CEO declarations with escalation.",
        },
      ],
      steps: [
        {
          name: "Scope",
          text: "Set your RE profile and confirm the category that applies.",
        },
        {
          name: "Assess",
          text: "Answer the controls and compute your Cyber Capability Index.",
        },
        {
          name: "Remediate",
          text: "Close VAPT and audit findings with owners, due dates and evidence.",
        },
        {
          name: "File & report",
          text: "Track submissions, declarations and board reports on the statutory calendar.",
        },
      ],
      stat: {
        value: "23 parameters",
        label: "In the Annexure-K Cyber Capability Index",
        body: "The CCI turns cyber resilience into a single weighted score. The suite computes it from measured values — not self-rated guesses — so the number you file is the number you can defend.",
      },
      faqs: [
        {
          q: "Is SEBI CSCRF included in every plan?",
          a: "SEBI CSCRF is an annual add-on for the Professional and Enterprise plans, with a 14-day trial so your team can run the assessment before committing.",
        },
        {
          q: "How does the suite decide my RE category?",
          a: "The RE profile captures the criteria SEBI uses to categorise entities, and the suite applies the matching control set and timelines.",
        },
        {
          q: "Does it compute the Cyber Capability Index?",
          a: "Yes. The CCI workbook covers all 23 weighted Annexure-K parameters and computes the index from the values you measure.",
        },
        {
          q: "Is this legal advice?",
          a: "No. Dataspace GovernanceOps AI is awareness and readiness tooling. For regulatory interpretation, consult your compliance counsel.",
        },
      ],
      ctaTitle: "Start your SEBI CSCRF trial",
      ctaBody:
        "14-day trial on the Professional or Enterprise plan. Scope your RE category in the first session.",
    },
  },
  {
    key: "iso_27001",
    slug: "iso-27001",
    code: "IS",
    tone: "is",
    category: "Security standard · ISMS",
    filters: ["Security standards"],
    scope:
      "Clauses 4–10 and all 93 Annex A controls, with a Statement of Applicability, risk treatment and certification tracking.",
    tags: [
      "SoA",
      "Risk register",
      "CAPA",
      "Internal audit",
      "Management review",
      "Certification",
    ],
    readiness: "~120 days",
    detail: {
      title: "ISO/IEC 27001:2022 Compliance Suite",
      intro:
        "The international ISMS standard — management-system clauses 4–10 and all 93 Annex A controls, with a Statement of Applicability, risk treatment and the full certification lifecycle.",
      metaDescription:
        "ISO/IEC 27001:2022 compliance software: ISMS scope and context, risk register, Statement of Applicability for all 93 Annex A controls, CAPA, internal audit, management review and Stage 1 → Stage 2 certification tracking.",
      who: {
        heading:
          "If customers or regulators ask for an ISMS, ISO 27001 is the common language.",
        lede: "Run the full management system — not just a control checklist — and walk into certification with the evidence already organised.",
        roles: [
          {
            title: "Organisations seeking certification",
            body: "Build the ISMS from scope and context through Stage 1 and Stage 2 audits, then keep it alive through surveillance.",
          },
          {
            title: "Vendors answering due diligence",
            body: "Show enterprise customers a Statement of Applicability, risk treatment and evidence they can trust.",
          },
          {
            title: "Regulated entities aligning frameworks",
            body: "Reuse ISO 27001 evidence for SEBI CSCRF and DPDP safeguards through the shared control set.",
          },
        ],
      },
      modulesLede:
        "Nine modules covering both the management-system clauses and the Annex A controls.",
      modules: [
        {
          name: "Scope, context & parties",
          text: "ISMS scope, internal and external issues, interested parties and obligations (clause 4).",
        },
        {
          name: "Risk register & treatment",
          text: "Asset-based risk assessment with treatment plans, owners and residual risk.",
        },
        {
          name: "Statement of Applicability",
          text: "All 93 Annex A controls with applicability, justification and implementation status.",
        },
        {
          name: "Policies & objectives",
          text: "Information security policies, objectives and their measures, versioned and approved.",
        },
        {
          name: "Assets, suppliers & access reviews",
          text: "Asset inventory, supplier security and periodic access reviews with evidence.",
        },
        {
          name: "Awareness & competence",
          text: "Training, awareness campaigns and competence records for every role.",
        },
        {
          name: "CAPA & improvement",
          text: "Nonconformities and corrective actions tracked to effectiveness review.",
        },
        {
          name: "Internal audit & management review",
          text: "Audit programme, findings and management-review inputs and outputs (clauses 9–10).",
        },
        {
          name: "Certification tracker",
          text: "Gap analysis → Stage 1 → Stage 2 → surveillance, with readiness at each gate.",
        },
      ],
      steps: [
        {
          name: "Scope",
          text: "Define the ISMS scope, context and interested parties.",
        },
        {
          name: "Assess risk",
          text: "Run the risk assessment and build your Statement of Applicability.",
        },
        {
          name: "Implement",
          text: "Close control gaps with owners, evidence and CAPA tracking.",
        },
        {
          name: "Audit & certify",
          text: "Internal audit, management review, then Stage 1 and Stage 2.",
        },
      ],
      stat: {
        value: "93 controls",
        label: "Across the four Annex A themes",
        body: "Organisational (37), people (8), physical (14) and technological (34). Every one needs an applicability decision and a justification in your Statement of Applicability.",
      },
      faqs: [
        {
          q: "Will this get us certified?",
          a: "Certification is granted by an accredited certification body after its audits. The suite prepares you for them — scope, risk treatment, SoA, internal audit and management review — with the evidence organised.",
        },
        {
          q: "Is ISO 27001 included in every plan?",
          a: "ISO/IEC 27001:2022 is an annual add-on for the Professional and Enterprise plans, with a 14-day trial.",
        },
        {
          q: "Does our ISO evidence count for other frameworks?",
          a: "Yes. Shared controls are mapped once, so evidence for access control, logging, incident response and supplier security also counts toward SEBI CSCRF and DPDP safeguards.",
        },
        {
          q: "Is this legal or certification advice?",
          a: "No. Dataspace GovernanceOps AI is awareness and readiness tooling, not a certification body or legal counsel.",
        },
      ],
      ctaTitle: "Start your ISO 27001 trial",
      ctaBody:
        "14-day trial on the Professional or Enterprise plan. Build your Statement of Applicability from day one.",
    },
  },
];

export function getLiveFramework(slug: string): LiveFramework | undefined {
  return LIVE_FRAMEWORKS.find((f) => f.slug === slug);
}

/** Frameworks on the roadmap — shown as "Coming soon" in the library. */
export const ROADMAP_FRAMEWORKS: readonly {
  code: string;
  name: string;
  category: string;
  filters: readonly LibraryFilter[];
  scope: string;
}[] = [
  {
    code: "AX",
    name: "Digital Accessibility",
    category: "WCAG 2.1 · RPWD Act · SEBI",
    filters: ["Sector regulators"],
    scope:
      "Accessibility of digital platforms against WCAG 2.1, the RPWD Act and SEBI accessibility requirements.",
  },
  {
    code: "RB",
    name: "RBI Cyber Security Framework",
    category: "Cyber resilience · RBI",
    filters: ["Cyber resilience", "Sector regulators"],
    scope:
      "Cyber security controls and reporting for RBI-regulated banks and NBFCs.",
  },
  {
    code: "IR",
    name: "IRDAI Information & Cyber Security",
    category: "Cyber resilience · IRDAI",
    filters: ["Cyber resilience", "Sector regulators"],
    scope:
      "Information and cyber security guidelines for insurers and intermediaries.",
  },
  {
    code: "CI",
    name: "CERT-In Directions 2022",
    category: "Cyber resilience · CERT-In",
    filters: ["Cyber resilience"],
    scope:
      "Incident reporting timelines, log retention and clock synchronisation obligations.",
  },
  {
    code: "27",
    name: "ISO/IEC 27701 (PIMS)",
    category: "Privacy · Security standard",
    filters: ["Privacy", "Security standards"],
    scope:
      "Privacy Information Management System extension to your ISO 27001 ISMS.",
  },
  {
    code: "S2",
    name: "SOC 2",
    category: "Security standard · AICPA",
    filters: ["Security standards"],
    scope:
      "Trust Services Criteria readiness for SaaS and service organisations.",
  },
  {
    code: "GD",
    name: "GDPR",
    category: "Privacy · EU",
    filters: ["Privacy"],
    scope:
      "EU General Data Protection Regulation for organisations serving EU residents.",
  },
];

/** Common control themes and the clause each framework maps them to. */
export const CROSSWALK_MATRIX: readonly {
  theme: string;
  dpdp: string;
  sebi: string;
  iso: string;
}[] = [
  { theme: "Access control", dpdp: "§ 8(5)", sebi: "PR.AA", iso: "A.5.15" },
  {
    theme: "Incident response",
    dpdp: "§ 8(6) breach notice",
    sebi: "RS.MA",
    iso: "A.5.24–A.5.26",
  },
  {
    theme: "Vendor / processor management",
    dpdp: "§ 8(2) processor contract",
    sebi: "GV.SC",
    iso: "A.5.19–A.5.21",
  },
  {
    theme: "Logging & monitoring",
    dpdp: "§ 8(5)",
    sebi: "DE.CM",
    iso: "A.8.15–A.8.16",
  },
  {
    theme: "Data retention & erasure",
    dpdp: "§ 8(7)",
    sebi: "PR.DS",
    iso: "A.8.10",
  },
  {
    theme: "Training & awareness",
    dpdp: "§ 8(5)",
    sebi: "PR.AT",
    iso: "A.6.3",
  },
];

/** The six modules every suite shares. */
export const SHARED_MODULES: readonly { name: string; text: string }[] = [
  {
    name: "Assessment",
    text: "Scoped questions and a live readiness score.",
  },
  {
    name: "Registers",
    text: "The operational records each regulator expects.",
  },
  {
    name: "Calendar",
    text: "Statutory deadlines with owners and escalation.",
  },
  {
    name: "Evidence",
    text: "Upload once, linked to every control it satisfies.",
  },
  { name: "Reports", text: "Board, auditor and regulator packs in one click." },
  {
    name: "AI consultant",
    text: "Turns gaps into a prioritised remediation plan.",
  },
];
