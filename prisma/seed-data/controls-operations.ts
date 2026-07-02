import type { ControlDef } from "./types";

// ── Data Lifecycle · Third Parties · Cross-Border · Training · Monitoring ──
export const OPERATIONS_CONTROLS: ControlDef[] = [
  {
    code: "UC-DLC-01",
    category: "Data Lifecycle",
    title: "Data Minimisation & Accuracy",
    description:
      "Only personal data necessary for the specified purpose is collected, and reasonable effort ensures that personal data used for decisions or disclosure is complete, accurate and consistent.",
    riskWeight: 3,
    applicabilityRules: { always: true },
    evidence:
      "Data collection review; data-quality controls; field-level necessity mapping",
    owner: "Data Protection Officer",
    department: "Product / Data",
    frequency: "Annual",
    dpdpReference: "s.8(3)",
    penaltyExposure: "Up to ₹50 crore (general obligations)",
    dependsOn: ["UC-GOV-06"],
    questions: [
      {
        text: "Is personal data collection limited to what is necessary for the specified purpose?",
        evidenceRequired: true,
      },
      {
        text: "Are data fields periodically reviewed to remove unnecessary collection?",
      },
      {
        text: "Is reasonable effort made to ensure personal data is accurate and complete?",
        helpText:
          "DPDP s.8(3) requires completeness, accuracy and consistency for decisions/disclosures.",
      },
      {
        text: "Is accuracy especially ensured where data is used to make a decision affecting the Data Principal?",
      },
      {
        text: "Is accuracy ensured where data is disclosed to another Data Fiduciary?",
      },
      {
        text: "Are there mechanisms for Data Principals to flag inaccurate data?",
      },
      {
        text: "Are default settings configured to avoid collecting excessive data?",
      },
      {
        text: "Is duplicate or redundant personal data identified and minimised?",
      },
    ],
  },
  {
    code: "UC-DLC-02",
    category: "Data Lifecycle",
    title: "Retention & Erasure",
    description:
      "Personal data is erased once the purpose is no longer being served and retention is not required by law, including ensuring Processors erase data, supported by a documented retention schedule.",
    riskWeight: 4,
    applicabilityRules: { always: true },
    evidence:
      "Retention schedule; automated deletion jobs; processor erasure confirmations",
    owner: "Data Protection Officer",
    department: "Compliance / Data",
    frequency: "Quarterly",
    dpdpReference: "s.8(7)",
    penaltyExposure: "Up to ₹50 crore (general obligations)",
    dependsOn: ["UC-DLC-01"],
    questions: [
      {
        text: "Is there a documented data retention schedule for each category of personal data?",
        evidenceRequired: true,
      },
      {
        text: "Is personal data erased when the purpose is no longer being served?",
        helpText: "DPDP s.8(7): erase unless retention is required by law.",
        evidenceRequired: true,
      },
      {
        text: "Is retention beyond the purpose justified only by a legal requirement?",
      },
      {
        text: "Does the Data Fiduciary cause its Processors to erase personal data on expiry?",
        evidenceRequired: true,
      },
      {
        text: "Are deletion routines automated or scheduled where feasible?",
      },
      {
        text: "Is erasure applied across backups and archives within a defined window?",
      },
      {
        text: "Are 'deemed no-longer-served' triggers defined (e.g. account inactivity)?",
        helpText:
          "The Rules prescribe retention limits / inactivity triggers for certain classes of Fiduciary.",
      },
      {
        text: "Is erasure evidence retained to demonstrate compliance?",
        evidenceRequired: true,
      },
      {
        text: "Is the retention schedule reviewed when purposes or legal obligations change?",
      },
    ],
  },
  {
    code: "UC-DLC-03",
    category: "Data Lifecycle",
    title: "Data Flow Mapping & Inventory",
    description:
      "Personal data flows are mapped from sources through storage to sharing, supporting an inventory of where personal data resides across systems and third parties.",
    riskWeight: 3,
    applicabilityRules: { always: true },
    evidence: "Data flow diagrams; system inventory; storage location register",
    owner: "Data Protection Officer",
    department: "Information Security / Data",
    frequency: "Annual",
    dpdpReference: "s.8(1)",
    penaltyExposure: "Up to ₹50 crore (general obligations)",
    dependsOn: ["UC-GOV-06"],
    questions: [
      {
        text: "Are personal data flows mapped from collection sources to storage and onward sharing?",
        evidenceRequired: true,
      },
      {
        text: "Is there an inventory of systems that store or process personal data?",
        evidenceRequired: true,
      },
      {
        text: "Are storage locations (including cloud regions) recorded for each system?",
      },
      {
        text: "Are data flows to third parties and Processors documented?",
      },
      {
        text: "Are collection channels (web, app, call centre, paper) inventoried?",
      },
      {
        text: "Is the data flow mapping kept current as systems change?",
      },
      {
        text: "Are cross-border flows clearly identified within the mapping?",
      },
      {
        text: "Does the mapping distinguish categories of personal data (e.g. financial, health)?",
      },
      {
        text: "Is the inventory used to scope security and retention controls?",
      },
    ],
  },
  {
    code: "UC-TPM-01",
    category: "Third Parties & Processors",
    title: "Data Processor Agreements",
    description:
      "Personal data is processed by a Processor only under a valid contract, and the Data Fiduciary remains accountable for the Processor's compliance.",
    riskWeight: 4,
    applicabilityRules: { when: { usesProcessors: true } },
    evidence:
      "Executed Data Processing Agreements; processor list; contract clauses register",
    owner: "Data Protection Officer",
    department: "Procurement / Legal",
    frequency: "Annual",
    dpdpReference: "s.8(2)",
    penaltyExposure: "Up to ₹50 crore (general obligations)",
    dependsOn: ["UC-GOV-07"],
    questions: [
      {
        text: "Is every Processor engaged only under a valid written contract?",
        helpText:
          "DPDP s.8(2) permits processing by a Processor only under a valid contract.",
        evidenceRequired: true,
      },
      {
        text: "Does the contract bind the Processor to appropriate security safeguards?",
        evidenceRequired: true,
      },
      {
        text: "Does the contract restrict the Processor to the Fiduciary's instructions and notified purposes?",
      },
      {
        text: "Does the contract require the Processor to assist with Data Principal rights requests?",
      },
      {
        text: "Does the contract require breach notification from the Processor to the Fiduciary?",
      },
      {
        text: "Does the contract require erasure / return of personal data on termination?",
      },
      {
        text: "Are sub-processors permitted only with controls and flow-down obligations?",
      },
      {
        text: "Is a current list of all Processors and the data they handle maintained?",
        evidenceRequired: true,
      },
      {
        text: "Does the Fiduciary retain accountability for Processor compliance?",
        helpText:
          "Accountability stays with the Fiduciary regardless of the contract (s.8(1)).",
      },
      {
        text: "Are contracts reviewed and renewed on a defined cycle?",
      },
    ],
  },
  {
    code: "UC-TPM-02",
    category: "Third Parties & Processors",
    title: "Vendor Due Diligence & Risk",
    description:
      "Third parties handling personal data are risk-assessed for security posture, data location and DPA status, and tracked in a vendor risk register.",
    riskWeight: 3,
    applicabilityRules: { when: { usesProcessors: true } },
    evidence:
      "Vendor risk assessments; due-diligence questionnaires; vendor risk register",
    owner: "Data Protection Officer",
    department: "Procurement / Security",
    frequency: "Annual",
    dpdpReference: "s.8(2)",
    penaltyExposure: "Up to ₹50 crore (general obligations)",
    dependsOn: ["UC-TPM-01"],
    questions: [
      {
        text: "Are vendors assessed for whether they process personal data before onboarding?",
        evidenceRequired: true,
      },
      {
        text: "Is each vendor's security posture evaluated (e.g. certifications, questionnaire)?",
        evidenceRequired: true,
      },
      {
        text: "Is the data location / hosting region of each vendor recorded?",
      },
      {
        text: "Is the DPA / contract status tracked for each vendor handling personal data?",
      },
      {
        text: "Is a vendor risk rating assigned and maintained?",
        evidenceRequired: true,
      },
      {
        text: "Are high-risk vendors subject to enhanced due diligence or monitoring?",
      },
      {
        text: "Is there a periodic re-assessment of existing vendors?",
      },
      {
        text: "Is there an offboarding process ensuring data return/erasure when a vendor exits?",
      },
      {
        text: "Are vendor risks reported into the organisation's risk register?",
      },
    ],
  },
  {
    code: "UC-XBR-01",
    category: "Cross-Border Transfer",
    title: "Cross-Border Data Transfer",
    description:
      "Transfers of personal data outside India are restricted to countries not barred by Central Government notification, with the transfer basis documented.",
    riskWeight: 3,
    applicabilityRules: { when: { crossBorder: true } },
    evidence:
      "Transfer register; destination-country assessment; transfer safeguards",
    owner: "Data Protection Officer",
    department: "Legal / Compliance",
    frequency: "Annual",
    dpdpReference: "s.16",
    penaltyExposure: "Up to ₹50 crore (general obligations)",
    dependsOn: ["UC-DLC-03"],
    questions: [
      {
        text: "Are all cross-border transfers of personal data identified and recorded?",
        evidenceRequired: true,
      },
      {
        text: "Is transfer restricted to countries not notified as restricted by the Central Government?",
        helpText:
          "DPDP s.16 lets the Central Government restrict transfer to notified countries.",
      },
      {
        text: "Is the destination country / region documented for each transfer?",
        evidenceRequired: true,
      },
      {
        text: "Are sector-specific transfer restrictions (e.g. RBI data localisation) also honoured?",
        helpText:
          "DPDP s.16(2) preserves stricter localisation requirements under other laws.",
      },
      {
        text: "Are transfers to Processors abroad covered by appropriate contractual safeguards?",
      },
      {
        text: "Is the transfer register reviewed when new vendors or regions are added?",
      },
      {
        text: "Are staff aware of approval requirements before transferring personal data abroad?",
      },
    ],
  },
  {
    code: "UC-TRN-01",
    category: "Training & Awareness",
    title: "Privacy Training & Awareness",
    description:
      "Staff who handle personal data receive role-appropriate data protection training, and awareness is maintained across the organisation.",
    riskWeight: 2,
    applicabilityRules: { always: true },
    evidence: "Training records; completion rates; awareness materials",
    owner: "Data Protection Officer",
    department: "HR / Compliance",
    frequency: "Annual",
    dpdpReference: "s.8(1)",
    penaltyExposure: "Up to ₹50 crore (general obligations)",
    dependsOn: ["UC-GOV-07"],
    questions: [
      {
        text: "Do staff who handle personal data receive data protection training?",
        evidenceRequired: true,
      },
      {
        text: "Is training role-appropriate (e.g. deeper for engineering, support, marketing)?",
      },
      {
        text: "Is training completion tracked with records retained?",
        evidenceRequired: true,
      },
      {
        text: "Is training refreshed periodically (at least annually)?",
      },
      {
        text: "Are new joiners trained on data protection during onboarding?",
      },
      {
        text: "Is general privacy awareness maintained (e.g. reminders, updates on the Act/Rules)?",
      },
    ],
  },
  {
    code: "UC-MON-01",
    category: "Monitoring & Improvement",
    title: "Continuous Monitoring & Periodic Review",
    description:
      "The data protection programme is monitored on an ongoing basis and re-assessed periodically and on significant change, with findings driving remediation.",
    riskWeight: 2,
    applicabilityRules: { always: true },
    evidence:
      "Review calendar; periodic assessment reports; remediation tracker",
    owner: "Data Protection Officer",
    department: "Compliance",
    frequency: "Quarterly",
    dpdpReference: "s.8(1)",
    penaltyExposure: "Up to ₹50 crore (general obligations)",
    dependsOn: ["UC-GOV-07"],
    questions: [
      {
        text: "Is the data protection programme monitored on an ongoing basis?",
        evidenceRequired: true,
      },
      {
        text: "Is a full compliance re-assessment performed on a defined cadence?",
      },
      {
        text: "Is a re-assessment triggered by significant change (new system, M&A, new processing)?",
      },
      {
        text: "Are gaps tracked through to remediation with owners and due dates?",
        evidenceRequired: true,
      },
      {
        text: "Are compliance metrics reported to senior management?",
      },
      {
        text: "Are changes in the DPDP Rules / regulatory guidance monitored and actioned?",
      },
    ],
  },
];
