import type { ControlDef } from "./types";

// ── Data Principal Rights ────────────────────────────────────
export const RIGHTS_CONTROLS: ControlDef[] = [
  {
    code: "UC-RGT-01",
    category: "Data Principal Rights",
    title: "Right to Access Information",
    description:
      "On request, the Data Principal is given a summary of their personal data being processed, the processing activities, and the identities of other Data Fiduciaries / Processors with whom data has been shared.",
    riskWeight: 3,
    applicabilityRules: { always: true },
    evidence: "Access-request procedure; request log; sample access responses",
    owner: "Data Protection Officer",
    department: "Customer Operations",
    frequency: "Quarterly",
    dpdpReference: "s.11",
    penaltyExposure: "Up to ₹50 crore (general obligations)",
    dependsOn: ["UC-GOV-01"],
    questions: [
      {
        text: "Can a Data Principal request a summary of the personal data being processed about them?",
        evidenceRequired: true,
      },
      {
        text: "Does the response include the processing activities undertaken on that data?",
      },
      {
        text: "Does the response identify other Data Fiduciaries and Processors with whom the data has been shared?",
        helpText:
          "DPDP s.11(1)(c) requires disclosure of recipients and the categories shared.",
      },
      {
        text: "Is the requester's identity verified before disclosing personal data?",
        evidenceRequired: true,
      },
      {
        text: "Are access requests logged with timestamps and outcomes?",
        evidenceRequired: true,
      },
      {
        text: "Are access requests fulfilled within the prescribed timeframe?",
      },
      {
        text: "Is the information provided in a clear, understandable format?",
      },
      {
        text: "Are staff trained to recognise and route access requests correctly?",
      },
      {
        text: "Are exemptions to access (e.g. shared-for-investigation data) applied correctly and documented?",
      },
    ],
  },
  {
    code: "UC-RGT-02",
    category: "Data Principal Rights",
    title: "Right to Correction & Erasure",
    description:
      "Data Principals can have inaccurate or incomplete personal data corrected/completed/updated, and can have personal data erased unless retention is required for a specified purpose or by law.",
    riskWeight: 4,
    applicabilityRules: { always: true },
    evidence:
      "Correction/erasure procedure; request log; downstream propagation evidence",
    owner: "Data Protection Officer",
    department: "Customer Operations",
    frequency: "Quarterly",
    dpdpReference: "s.12",
    penaltyExposure: "Up to ₹50 crore (general obligations)",
    dependsOn: ["UC-RGT-01"],
    questions: [
      {
        text: "Can a Data Principal request correction of inaccurate or misleading personal data?",
        evidenceRequired: true,
      },
      {
        text: "Can a Data Principal request completion or updating of personal data?",
      },
      {
        text: "Can a Data Principal request erasure of their personal data?",
        helpText:
          "DPDP s.12(3): erasure unless retention is necessary for the specified purpose or by law.",
        evidenceRequired: true,
      },
      {
        text: "Is erasure withheld only where retention is required for a specified purpose or legal compliance?",
      },
      {
        text: "Are corrections and erasures propagated to Processors and downstream systems?",
        evidenceRequired: true,
      },
      {
        text: "Is the requester's identity verified before acting on a correction/erasure request?",
      },
      {
        text: "Are correction/erasure requests logged and tracked to closure?",
        evidenceRequired: true,
      },
      {
        text: "Are requests fulfilled within the prescribed timeframe?",
      },
      {
        text: "Is the Data Principal notified of the action taken on their request?",
      },
    ],
  },
  {
    code: "UC-RGT-03",
    category: "Data Principal Rights",
    title: "Right to Nominate",
    description:
      "A Data Principal can nominate another individual to exercise their rights in the event of death or incapacity.",
    riskWeight: 2,
    applicabilityRules: { always: true },
    evidence: "Nomination capture mechanism; nomination records",
    owner: "Data Protection Officer",
    department: "Customer Operations",
    frequency: "Annual",
    dpdpReference: "s.14",
    penaltyExposure: "Up to ₹50 crore (general obligations)",
    dependsOn: ["UC-RGT-01"],
    questions: [
      {
        text: "Can a Data Principal nominate another individual to exercise their rights?",
        helpText:
          "DPDP s.14 provides for nomination in case of death or incapacity.",
        evidenceRequired: true,
      },
      {
        text: "Is there a mechanism to capture and store nominations securely?",
      },
      {
        text: "Can a nominee exercise the Data Principal's rights upon death or incapacity?",
      },
      {
        text: "Is the nominee's authority verified before rights are exercised?",
      },
      {
        text: "Are nomination records kept current and amendable by the Data Principal?",
      },
      {
        text: "Are staff aware of how to handle a nominee acting on behalf of a Data Principal?",
      },
    ],
  },
  {
    code: "UC-RGT-04",
    category: "Data Principal Rights",
    title: "Rights Request Handling & SLA",
    description:
      "A unified, well-publicised process handles all Data Principal rights requests within prescribed timeframes, with identity verification, tracking and reporting.",
    riskWeight: 3,
    applicabilityRules: { always: true },
    evidence: "Rights-request workflow; SLA dashboard; closure metrics",
    owner: "Grievance Officer",
    department: "Customer Operations",
    frequency: "Quarterly",
    dpdpReference: "s.13",
    penaltyExposure: "Up to ₹50 crore (general obligations)",
    dependsOn: ["UC-GOV-04"],
    questions: [
      {
        text: "Is there a single, published way for Data Principals to submit any rights request?",
        evidenceRequired: true,
      },
      {
        text: "Are service-level timeframes defined for each type of rights request?",
        evidenceRequired: true,
      },
      {
        text: "Is identity verification applied consistently across all request types?",
      },
      {
        text: "Are requests tracked from receipt to closure in a register or tool?",
        evidenceRequired: true,
      },
      {
        text: "Are overdue requests escalated automatically?",
      },
      {
        text: "Does the Data Principal have a means of grievance redressal if a request is not actioned?",
        helpText:
          "DPDP s.13 gives the right to readily available grievance redressal.",
      },
      {
        text: "Are rights-request volumes and SLA performance reported to management?",
      },
      {
        text: "Is the Data Principal expected to fulfil their duties (e.g. not file false/frivolous requests)?",
        helpText: "DPDP s.15 sets duties of Data Principals.",
      },
    ],
  },
];
