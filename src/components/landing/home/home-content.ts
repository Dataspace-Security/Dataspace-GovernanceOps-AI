/**
 * Home page copy and illustrative demo data for the role switcher and the
 * framework library row. Framework facts (controls, prices) come from the
 * product catalogues at render time.
 */

/** Frameworks on the roadmap, shown as "coming soon" — edit to match plans. */
export const COMING_SOON = [
  "Digital Accessibility",
  "RBI Cyber Security",
  "IRDAI",
  "CERT-In Directions",
  "ISO/IEC 27701",
  "SOC 2",
  "GDPR",
] as const;

type Tone = "red" | "amber" | "green" | "violet";

export type Persona = {
  key: string;
  role: string;
  short: string;
  initials: string;
  who: string;
  headline: string;
  body: string;
  outcomes: readonly string[];
  kpis: readonly { label: string; value: string; note: string; tone: Tone }[];
  tasks: readonly { title: string; fw: string; when: string; tone: Tone }[];
  ai: string;
};

export const PERSONAS: readonly Persona[] = [
  {
    key: "ciso",
    role: "CISO",
    short: "CISO",
    initials: "CI",
    who: "For the Chief Information Security Officer",
    headline: "One posture view your board will actually read.",
    body: "See readiness across every framework, the gaps that carry real regulatory risk, and what your team closes this week.",
    outcomes: [
      "Board-ready posture report in one click",
      "SEBI CCI and ISO readiness side by side",
      "VAPT and cyber-audit deadlines with escalation",
    ],
    kpis: [
      { label: "Unified readiness", value: "82%", note: "+6", tone: "green" },
      { label: "High-risk gaps", value: "3", note: "SEBI", tone: "red" },
      { label: "Next filing", value: "24d", note: "CSCRF", tone: "amber" },
    ],
    tasks: [
      {
        title: "Approve VAPT remediation plan",
        fw: "SEBI CSCRF",
        when: "Today",
        tone: "red",
      },
      {
        title: "Review Q3 board posture pack",
        fw: "All frameworks",
        when: "Wed",
        tone: "violet",
      },
      {
        title: "Sign off privileged access review",
        fw: "ISO A.8.2",
        when: "Fri",
        tone: "amber",
      },
      {
        title: "Exception renewal — legacy CRM",
        fw: "SEBI CSCRF",
        when: "Next wk",
        tone: "green",
      },
    ],
    ai: "AI consultant: 3 SEBI gaps drafted with owners — awaiting your approval.",
  },
  {
    key: "dpo",
    role: "Data Protection Officer",
    short: "DPO",
    initials: "DP",
    who: "For the Data Protection Officer",
    headline: "Run DPDP every day, not once a year.",
    body: "Data-principal requests, consent, DPIAs and breaches in one queue — with statutory SLA clocks so nothing slips.",
    outcomes: [
      "Every DPR tracked against its SLA clock",
      "DPIA and RoPA always current",
      "Breach-notification workflow ready before you need it",
    ],
    kpis: [
      { label: "Open DPRs", value: "7", note: "2 due soon", tone: "amber" },
      { label: "DPDP readiness", value: "86%", note: "+4", tone: "green" },
      { label: "Open DPIAs", value: "2", note: "review", tone: "violet" },
    ],
    tasks: [
      {
        title: "Erasure request DPR-2291",
        fw: "DPDP",
        when: "2 days",
        tone: "red",
      },
      {
        title: "DPIA — new KYC vendor",
        fw: "DPDP",
        when: "Thu",
        tone: "amber",
      },
      {
        title: "Consent notice refresh (हिन्दी)",
        fw: "DPDP",
        when: "Fri",
        tone: "violet",
      },
      {
        title: "Processor DPA renewal",
        fw: "DPDP §8(2)",
        when: "Next wk",
        tone: "green",
      },
    ],
    ai: "AI consultant: drafted the Hindi consent notice from your English version for review.",
  },
  {
    key: "compliance",
    role: "Compliance Head",
    short: "Compliance",
    initials: "CH",
    who: "For the Head of Compliance",
    headline: "Stop chasing evidence in spreadsheets.",
    body: "One answer set, one evidence vault and one statutory calendar across every framework — with owners and reminders built in.",
    outcomes: [
      "Evidence collected once, reused across frameworks",
      "Statutory calendar with automatic escalation",
      "Maker-checker approvals with a full audit trail",
    ],
    kpis: [
      {
        label: "Evidence items",
        value: "412",
        note: "reused ×3",
        tone: "green",
      },
      { label: "Overdue tasks", value: "0", note: "on track", tone: "green" },
      { label: "This month", value: "9", note: "filings", tone: "violet" },
    ],
    tasks: [
      {
        title: "Collect Q3 access reviews",
        fw: "3 frameworks",
        when: "Today",
        tone: "amber",
      },
      {
        title: "MD/CEO declaration draft",
        fw: "SEBI CSCRF",
        when: "Wed",
        tone: "violet",
      },
      {
        title: "Policy attestation campaign",
        fw: "ISO A.5.1",
        when: "Thu",
        tone: "green",
      },
      {
        title: "Vendor risk reassessment",
        fw: "DPDP · ISO",
        when: "Next wk",
        tone: "green",
      },
    ],
    ai: "AI consultant: Access-Review-Q3.pdf satisfies 3 controls — mapped automatically.",
  },
  {
    key: "auditor",
    role: "Auditor",
    short: "Auditor",
    initials: "AU",
    who: "For internal and external auditors",
    headline: "Everything you need, read-only, in one place.",
    body: "A scoped auditor portal with the evidence, the clause each piece satisfies, and a timestamped trail of every change.",
    outcomes: [
      "Read-only portal scoped to your engagement",
      "Every control linked to its evidence and clause",
      "Timestamped PDF, Excel and ZIP exports",
    ],
    kpis: [
      { label: "Controls in scope", value: "93", note: "ISO", tone: "violet" },
      {
        label: "Evidence linked",
        value: "100%",
        note: "complete",
        tone: "green",
      },
      { label: "Open queries", value: "4", note: "to client", tone: "amber" },
    ],
    tasks: [
      {
        title: "Stage 2 sampling — A.5 controls",
        fw: "ISO 27001",
        when: "Today",
        tone: "violet",
      },
      {
        title: "Query: backup restore test",
        fw: "ISO A.8.13",
        when: "Open",
        tone: "amber",
      },
      {
        title: "Download evidence pack",
        fw: "ZIP · timestamped",
        when: "Ready",
        tone: "green",
      },
      {
        title: "Draft findings report",
        fw: "ISO 27001",
        when: "Fri",
        tone: "green",
      },
    ],
    ai: "AI consultant: summarised 4 open queries with the evidence each one is missing.",
  },
];

export const TONE_VAR: Record<Tone, string> = {
  red: "var(--gap)",
  amber: "var(--part)",
  green: "var(--ok)",
  violet: "var(--br)",
};

/** Text-safe variants of the tones (4.5:1 on cards in both themes). */
export const TONE_INK: Record<Tone, string> = {
  red: "color-mix(in oklab, var(--danger) 78%, var(--foreground))",
  amber: "var(--sei)",
  green: "var(--isi)",
  violet: "var(--bri)",
};
