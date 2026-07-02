/**
 * Mock Stage 2 audit question bank — the kinds of questions a certification
 * auditor asks during the Stage 2 (certification) audit, grounded in ISO/IEC
 * 27001:2022 clauses 5–10 and Annex A operating effectiveness. Teams self-rate
 * each ("evidenced / partial / gap / n/a") to rehearse before the real audit.
 * Content only — no prisma/next imports.
 */

export type IsoSimArea = {
  key: string;
  label: string;
  /** Clause / Annex A reference shown alongside the area. */
  ref: string;
};

export const ISO_SIM_AREAS: IsoSimArea[] = [
  { key: "leadership", label: "Leadership & policy", ref: "Clause 5" },
  { key: "planning", label: "Risk & planning", ref: "Clause 6" },
  { key: "support", label: "Support", ref: "Clause 7" },
  { key: "operation", label: "Operation", ref: "Clause 8" },
  { key: "evaluation", label: "Performance evaluation", ref: "Clause 9" },
  { key: "improvement", label: "Improvement", ref: "Clause 10" },
  { key: "annexa", label: "Annex A effectiveness", ref: "Annex A" },
];

export type IsoSimQuestion = {
  id: string;
  area: string;
  /** Specific clause/control the question probes. */
  clause: string;
  /** What the auditor asks. */
  question: string;
  /** What good looks like — the evidence the auditor expects. */
  lookFor: string;
};

export const ISO_STAGE2_QUESTIONS: IsoSimQuestion[] = [
  // ── Leadership & policy (clause 5) ──
  {
    id: "lead-policy",
    area: "leadership",
    clause: "5.2",
    question:
      "Show me the information security policy approved by top management.",
    lookFor:
      "A current, approved IS policy that sets objectives and is communicated to staff.",
  },
  {
    id: "lead-roles",
    area: "leadership",
    clause: "5.3",
    question: "Who owns the ISMS and how are security roles assigned?",
    lookFor:
      "Documented roles/responsibilities with named owners and evidence top management assigned them.",
  },
  {
    id: "lead-commitment",
    area: "leadership",
    clause: "5.1",
    question: "How does top management demonstrate commitment to the ISMS?",
    lookFor:
      "Resourcing, management review participation, and objectives integrated into business processes.",
  },

  // ── Risk & planning (clause 6) ──
  {
    id: "plan-risk-method",
    area: "planning",
    clause: "6.1.2",
    question:
      "Walk me through your information security risk assessment method.",
    lookFor:
      "A repeatable, documented method with criteria for likelihood/impact and risk acceptance.",
  },
  {
    id: "plan-risk-treatment",
    area: "planning",
    clause: "6.1.3",
    question:
      "Show the risk treatment plan and how it links to Annex A controls.",
    lookFor:
      "An RTP with owners/dates, traceable to the SoA and the risk register.",
  },
  {
    id: "plan-soa",
    area: "planning",
    clause: "6.1.3 d",
    question: "Show your Statement of Applicability with justifications.",
    lookFor:
      "Every applicable control justified; exclusions justified; status reflects reality.",
  },
  {
    id: "plan-objectives",
    area: "planning",
    clause: "6.2",
    question:
      "What are your information security objectives and are they measured?",
    lookFor:
      "Measurable objectives with owners, target dates and tracking against them.",
  },

  // ── Support (clause 7) ──
  {
    id: "sup-competence",
    area: "support",
    clause: "7.2",
    question: "How do you ensure staff in security roles are competent?",
    lookFor:
      "Competence requirements per role and retained evidence (training, certs, experience).",
  },
  {
    id: "sup-awareness",
    area: "support",
    clause: "7.3",
    question:
      "How are staff made aware of the IS policy and their obligations?",
    lookFor:
      "An awareness programme covering policy, contribution, and consequences — with delivery records.",
  },
  {
    id: "sup-doc",
    area: "support",
    clause: "7.5",
    question: "Show how documented information is controlled and versioned.",
    lookFor:
      "Version control, approval, and availability of mandatory documented information.",
  },

  // ── Operation (clause 8) ──
  {
    id: "op-control",
    area: "operation",
    clause: "8.1",
    question:
      "How do you plan and control the processes that deliver the ISMS?",
    lookFor:
      "Operational controls in place, changes controlled, and outsourced processes governed.",
  },
  {
    id: "op-risk-assess",
    area: "operation",
    clause: "8.2",
    question: "When did you last perform/refresh the risk assessment?",
    lookFor:
      "Risk assessments performed at planned intervals and when significant changes occur.",
  },
  {
    id: "op-change",
    area: "operation",
    clause: "6.3 / 8.1",
    question: "Show a recent change and its impact assessment on the ISMS.",
    lookFor:
      "Planned changes with documented impact assessment carried through to implementation.",
  },

  // ── Performance evaluation (clause 9) ──
  {
    id: "eval-monitoring",
    area: "evaluation",
    clause: "9.1",
    question: "What do you monitor and measure, and what do the results show?",
    lookFor:
      "Defined metrics, recorded results, and analysis showing the ISMS is effective.",
  },
  {
    id: "eval-internal-audit",
    area: "evaluation",
    clause: "9.2",
    question: "Show your internal audit programme and the last audit results.",
    lookFor:
      "A risk-based audit programme, completed audits by independent auditors, and findings tracked.",
  },
  {
    id: "eval-mgmt-review",
    area: "evaluation",
    clause: "9.3",
    question: "Show the minutes of your most recent management review.",
    lookFor:
      "A management review covering all 9.3 inputs with decisions and actions recorded.",
  },

  // ── Improvement (clause 10) ──
  {
    id: "imp-nonconformity",
    area: "improvement",
    clause: "10.1",
    question: "Show how a recent nonconformity was handled.",
    lookFor:
      "Correction, root-cause analysis, corrective action, and verification of effectiveness.",
  },
  {
    id: "imp-capa",
    area: "improvement",
    clause: "10.1",
    question: "How do you track corrective actions to closure?",
    lookFor:
      "A log of corrective actions with owners, due dates and evidence of closure.",
  },
  {
    id: "imp-continual",
    area: "improvement",
    clause: "10.2",
    question: "How do you continually improve the ISMS?",
    lookFor:
      "Evidence the ISMS improves over time — trends, closed gaps, objective progress.",
  },

  // ── Annex A operating effectiveness (sample) ──
  {
    id: "annex-access",
    area: "annexa",
    clause: "A.5.15 / A.8.3",
    question: "Demonstrate access control: show a recent access review.",
    lookFor:
      "Access rights aligned to roles, periodic reviews, and timely revocation on leavers.",
  },
  {
    id: "annex-logging",
    area: "annexa",
    clause: "A.8.15",
    question: "Show your logging and monitoring of security events.",
    lookFor:
      "Logs generated, protected, retained and reviewed; alerts acted upon.",
  },
  {
    id: "annex-backup",
    area: "annexa",
    clause: "A.8.13",
    question: "Show evidence that backups work — including a restore test.",
    lookFor:
      "Backups taken per policy and a documented, successful restoration test.",
  },
  {
    id: "annex-supplier",
    area: "annexa",
    clause: "A.5.19–5.22",
    question:
      "How do you manage information security in supplier relationships?",
    lookFor:
      "Supplier register, agreements with security clauses, and periodic supplier reviews.",
  },
  {
    id: "annex-incident",
    area: "annexa",
    clause: "A.5.24–5.27",
    question:
      "Walk me through your incident management process and a recent incident.",
    lookFor:
      "Defined process, recorded incidents, response/learning, and evidence of improvement.",
  },
];
