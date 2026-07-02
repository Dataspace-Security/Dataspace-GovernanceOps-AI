import type { ControlDef } from "./types";

// ── Governance & Accountability ──────────────────────────────
export const GOVERNANCE_CONTROLS: ControlDef[] = [
  {
    code: "UC-GOV-01",
    category: "Governance & Accountability",
    title: "Privacy Notice",
    description:
      "A clear, accessible privacy notice is given to Data Principals at or before the point of data collection, describing the personal data collected and the purpose of processing, and is available in English and the languages in the Eighth Schedule.",
    riskWeight: 4,
    applicabilityRules: { always: true },
    evidence:
      "Published privacy notice; notice shown at collection points; language versions",
    owner: "Data Protection Officer",
    department: "Legal / Compliance",
    frequency: "Annual",
    dpdpReference: "s.5",
    penaltyExposure: "Up to ₹50 crore (general obligations)",
    questions: [
      {
        text: "Is a privacy notice provided to Data Principals at or before the point of personal data collection?",
        helpText:
          "DPDP s.5 requires notice accompanying or preceding a request for consent.",
        evidenceRequired: true,
      },
      {
        text: "Does the notice itemise the specific personal data being collected?",
        evidenceRequired: true,
      },
      {
        text: "Does the notice state the specific purpose for which the personal data will be processed?",
        helpText:
          "Each purpose must be specified; bundled, vague purposes are non-compliant.",
        evidenceRequired: true,
      },
      {
        text: "Does the notice describe how the Data Principal may exercise their rights (access, correction, erasure, grievance)?",
        evidenceRequired: true,
      },
      {
        text: "Does the notice explain how to make a complaint to the Data Protection Board of India?",
      },
      {
        text: "Is the notice available in English and in the languages specified in the Eighth Schedule to the Constitution?",
        helpText:
          "DPDP s.5(3) gives the Data Principal the option of any Eighth Schedule language.",
      },
      {
        text: "Is the notice written in clear and plain language, understandable to a layperson?",
      },
      {
        text: "For personal data collected before the Act, has a retrospective notice been issued to existing Data Principals?",
        helpText:
          "DPDP s.5(2) requires notice 'as soon as reasonably practicable' for pre-existing consent.",
      },
      {
        text: "Does the notice identify the Data Fiduciary and provide its contact details?",
        evidenceRequired: true,
      },
      {
        text: "Is the notice versioned and date-stamped, with a record of changes over time?",
      },
      {
        text: "Is the notice reviewed and updated whenever processing purposes or data categories change?",
      },
    ],
  },
  {
    code: "UC-GOV-02",
    category: "Governance & Accountability",
    title: "Lawful Basis & Purpose Limitation",
    description:
      "Personal data is processed only for a lawful purpose for which the Data Principal has given consent or for certain legitimate uses, and processing is limited to the purpose notified.",
    riskWeight: 4,
    applicabilityRules: { always: true },
    evidence:
      "Processing register mapping each activity to a lawful basis and notified purpose",
    owner: "Data Protection Officer",
    department: "Legal / Compliance",
    frequency: "Annual",
    dpdpReference: "s.4",
    penaltyExposure: "Up to ₹50 crore (general obligations)",
    dependsOn: ["UC-GOV-01"],
    questions: [
      {
        text: "Is every processing activity mapped to a lawful basis (consent or a legitimate use under s.7)?",
        evidenceRequired: true,
      },
      {
        text: "Is personal data processed only for the purpose for which it was collected and notified?",
        helpText: "DPDP s.4 ties lawful processing to the notified purpose.",
      },
      {
        text: "Are 'further' or secondary uses of personal data assessed for a fresh lawful basis before processing?",
      },
      {
        text: "Is processing for incompatible purposes prevented by policy and technical controls?",
      },
      {
        text: "Where consent is the basis, is it obtained before processing begins?",
      },
      {
        text: "Where a legitimate use is the basis, is the specific s.7 sub-clause documented?",
        evidenceRequired: true,
      },
      {
        text: "Is there a defined process to re-evaluate the lawful basis when a purpose changes?",
      },
      {
        text: "Are employees prevented from using customer personal data for unrelated personal or commercial purposes?",
      },
      {
        text: "Is the inventory of purposes reviewed periodically for ongoing necessity?",
      },
    ],
  },
  {
    code: "UC-GOV-03",
    category: "Governance & Accountability",
    title: "Data Protection Officer & Contact",
    description:
      "The Data Fiduciary publishes the contact details of a Data Protection Officer or other person able to answer questions about processing on behalf of the Data Fiduciary.",
    riskWeight: 3,
    applicabilityRules: { always: true },
    evidence:
      "DPO appointment letter; published DPO contact; responsibilities matrix",
    owner: "Board / Senior Management",
    department: "Compliance",
    frequency: "Annual",
    dpdpReference: "s.8(9)",
    penaltyExposure: "Up to ₹50 crore (general obligations)",
    questions: [
      {
        text: "Has a Data Protection Officer or a designated contact person been appointed?",
        evidenceRequired: true,
      },
      {
        text: "Are the DPO's / contact's details published and easy for Data Principals to find?",
        evidenceRequired: true,
      },
      {
        text: "Can the DPO / contact answer questions from Data Principals about the processing of their personal data?",
      },
      {
        text: "Are the DPO's responsibilities and authority documented?",
        evidenceRequired: true,
      },
      {
        text: "Does the DPO have access to senior management to escalate data protection matters?",
      },
      {
        text: "Is the DPO involved in decisions that materially affect personal data processing?",
      },
      {
        text: "Is there a backup or deputy when the DPO is unavailable?",
      },
      {
        text: "Are the DPO's contact details kept current across all published channels?",
      },
    ],
  },
  {
    code: "UC-GOV-04",
    category: "Governance & Accountability",
    title: "Grievance Redressal Mechanism",
    description:
      "The Data Fiduciary provides an effective, readily available mechanism for Data Principals to register and have grievances redressed within the prescribed period.",
    riskWeight: 3,
    applicabilityRules: { always: true },
    evidence:
      "Grievance procedure; grievance register; SLA evidence; closure records",
    owner: "Grievance Officer",
    department: "Customer Operations",
    frequency: "Quarterly",
    dpdpReference: "s.8(10)",
    penaltyExposure: "Up to ₹50 crore (general obligations)",
    dependsOn: ["UC-GOV-03"],
    questions: [
      {
        text: "Is there a published mechanism for Data Principals to register grievances?",
        evidenceRequired: true,
      },
      {
        text: "Is a Grievance Officer or equivalent point of contact identified to Data Principals?",
        evidenceRequired: true,
      },
      {
        text: "Are grievances logged in a register with timestamps and status?",
        evidenceRequired: true,
      },
      {
        text: "Are grievances redressed within the period prescribed under the Rules?",
        helpText:
          "The Draft Rules prescribe a maximum response period for grievance redressal.",
      },
      {
        text: "Is there an escalation path when a grievance is not resolved at first contact?",
      },
      {
        text: "Are Data Principals informed that they may approach the Data Protection Board if unsatisfied?",
      },
      {
        text: "Are grievance trends analysed to identify systemic data protection issues?",
      },
      {
        text: "Is the grievance mechanism tested or audited for effectiveness?",
      },
    ],
  },
  {
    code: "UC-GOV-05",
    category: "Governance & Accountability",
    title: "Significant Data Fiduciary Obligations",
    description:
      "Where the organisation is notified as a Significant Data Fiduciary, it appoints an India-based DPO, an independent data auditor, and conducts periodic Data Protection Impact Assessments and audits.",
    riskWeight: 5,
    applicabilityRules: { when: { likelySDF: true } },
    evidence:
      "DPIA reports; independent audit reports; DPO appointment; algorithmic due-diligence records",
    owner: "Data Protection Officer",
    department: "Compliance",
    frequency: "Annual",
    dpdpReference: "s.10",
    penaltyExposure: "Up to ₹150 crore (SDF additional obligations)",
    dependsOn: ["UC-GOV-03"],
    questions: [
      {
        text: "Has the organisation assessed whether it meets the criteria of a Significant Data Fiduciary?",
        helpText:
          "Volume/sensitivity of data, risk to rights, security of the State, etc. are factors under s.10(1).",
        evidenceRequired: true,
      },
      {
        text: "If an SDF, has a Data Protection Officer based in India been appointed?",
        evidenceRequired: true,
      },
      {
        text: "Does the DPO report to the Board of Directors or equivalent governing body?",
        helpText:
          "DPDP s.10(2)(a) requires the SDF DPO to be responsible to the Board.",
      },
      {
        text: "Has an independent data auditor been appointed to evaluate compliance?",
        evidenceRequired: true,
      },
      {
        text: "Are periodic Data Protection Impact Assessments (DPIAs) conducted?",
        evidenceRequired: true,
      },
      {
        text: "Are periodic compliance audits carried out and documented?",
        evidenceRequired: true,
      },
      {
        text: "Does the DPIA assess risks to the rights of Data Principals?",
      },
      {
        text: "Are additional measures taken in respect of algorithmic processing that may risk Data Principals' rights?",
        helpText:
          "DPDP s.10(2)(c) requires due diligence to verify algorithmic software safety.",
      },
      {
        text: "Are DPIA and audit findings reported to senior management with remediation tracking?",
      },
      {
        text: "Are restrictions on cross-border transfer of specified personal data observed?",
      },
      {
        text: "Is the SDF determination reviewed when data volumes or processing risk change?",
      },
      {
        text: "Are records of DPIAs, audits and periodic activities retained for regulatory inspection?",
        evidenceRequired: true,
      },
    ],
  },
  {
    code: "UC-GOV-06",
    category: "Governance & Accountability",
    title: "Records of Processing & Data Inventory",
    description:
      "The Data Fiduciary maintains an up-to-date inventory of personal data processing activities (a Record of Processing Activities) to demonstrate accountability.",
    riskWeight: 3,
    applicabilityRules: { always: true },
    evidence: "RoPA register; data inventory; ownership mapping",
    owner: "Data Protection Officer",
    department: "Compliance",
    frequency: "Quarterly",
    dpdpReference: "s.8(1)",
    penaltyExposure: "Up to ₹50 crore (general obligations)",
    dependsOn: ["UC-GOV-02"],
    questions: [
      {
        text: "Is there a documented inventory of all personal data processing activities (a RoPA)?",
        evidenceRequired: true,
      },
      {
        text: "Does the RoPA record the categories of personal data processed for each activity?",
        evidenceRequired: true,
      },
      {
        text: "Does the RoPA record the purpose and lawful basis for each activity?",
      },
      {
        text: "Does the RoPA record the recipients and any third parties with whom data is shared?",
      },
      {
        text: "Does the RoPA record retention periods for each category of personal data?",
      },
      {
        text: "Does each processing activity have a named business owner?",
      },
      {
        text: "Is the RoPA updated when new processing activities or systems are introduced?",
      },
      {
        text: "Does the RoPA flag cross-border transfers and the destinations involved?",
      },
      {
        text: "Is the RoPA reviewed on a defined cadence for completeness and accuracy?",
      },
      {
        text: "Can the RoPA be produced on request to demonstrate accountability to the Board?",
        evidenceRequired: true,
      },
    ],
  },
  {
    code: "UC-GOV-07",
    category: "Governance & Accountability",
    title: "DPDP Governance Framework & Policies",
    description:
      "Senior management establishes a documented data protection governance framework — policies, roles, responsibilities and oversight — and remains accountable for compliance even where processing is delegated.",
    riskWeight: 3,
    applicabilityRules: { always: true },
    evidence: "Board-approved data protection policy; RACI; oversight minutes",
    owner: "Board / Senior Management",
    department: "Executive",
    frequency: "Annual",
    dpdpReference: "s.8(1)",
    penaltyExposure: "Up to ₹50 crore (general obligations)",
    questions: [
      {
        text: "Is there a documented, approved data protection / privacy policy?",
        evidenceRequired: true,
      },
      {
        text: "Has senior management or the Board formally approved the data protection framework?",
        evidenceRequired: true,
      },
      {
        text: "Are data protection roles and responsibilities defined (e.g. a RACI matrix)?",
        evidenceRequired: true,
      },
      {
        text: "Does the Data Fiduciary remain accountable for compliance even when processing is delegated to a Processor?",
        helpText:
          "DPDP s.8(1) keeps the Data Fiduciary responsible regardless of any agreement.",
      },
      {
        text: "Is there periodic management oversight of data protection (e.g. a committee or review meeting)?",
      },
      {
        text: "Are data protection policies communicated to all relevant staff?",
      },
      {
        text: "Are policies reviewed and updated on a defined schedule?",
      },
      {
        text: "Is there a documented risk-acceptance process for residual data protection risks?",
      },
      {
        text: "Is budget and resourcing allocated for the data protection programme?",
      },
    ],
  },
];
