import type { ControlDef } from "./types";

// ── Consent Management ───────────────────────────────────────
export const CONSENT_CONTROLS: ControlDef[] = [
  {
    code: "UC-CON-01",
    category: "Consent Management",
    title: "Consent Collection",
    description:
      "Consent is free, specific, informed, unconditional and unambiguous with a clear affirmative action, limited to the personal data necessary for the specified purpose.",
    riskWeight: 5,
    applicabilityRules: { always: true },
    evidence:
      "Consent records/ledger; consent UI screenshots; consent request wording",
    owner: "Data Protection Officer",
    department: "Product / Compliance",
    frequency: "Quarterly",
    dpdpReference: "s.6",
    penaltyExposure: "Up to ₹50 crore (general obligations)",
    dependsOn: ["UC-GOV-01"],
    questions: [
      {
        text: "Is consent obtained through a clear affirmative action (e.g. an unticked opt-in)?",
        helpText:
          "Pre-ticked boxes, silence or inactivity do not constitute valid consent.",
        evidenceRequired: true,
      },
      {
        text: "Is consent free, specific, informed, unconditional and unambiguous?",
        helpText: "DPDP s.6(1) sets these as the standard for valid consent.",
      },
      {
        text: "Is consent limited to the personal data necessary for the specified purpose?",
      },
      {
        text: "Is a separate consent obtained for each distinct purpose (no bundling)?",
        evidenceRequired: true,
      },
      {
        text: "Is the consent request accompanied or preceded by the privacy notice?",
      },
      {
        text: "Is a record kept of when and how each consent was obtained?",
        evidenceRequired: true,
      },
      {
        text: "Is the consent request available in English and Eighth Schedule languages?",
      },
      {
        text: "Is provision of goods/services kept independent of consent that is not necessary for them?",
        helpText:
          "Consent must be unconditional — service cannot be denied for refusing unnecessary consent.",
      },
      {
        text: "Where consent is the basis, can the organisation demonstrate the consent on request?",
        evidenceRequired: true,
      },
      {
        text: "Is the wording of the consent request stored alongside each consent record?",
      },
      {
        text: "Is consent re-obtained when the purpose materially changes?",
      },
      {
        text: "Are contact details for a Consent Manager / DPO included with the consent request?",
      },
      {
        text: "Is invalid or expired consent prevented from being relied upon for processing?",
      },
    ],
  },
  {
    code: "UC-CON-02",
    category: "Consent Management",
    title: "Consent Withdrawal",
    description:
      "Data Principals can withdraw consent as easily as it was given, and on withdrawal the Data Fiduciary and its Processors cease processing within a reasonable time.",
    riskWeight: 4,
    applicabilityRules: { always: true },
    evidence:
      "Withdrawal mechanism; cessation workflow; processor notification logs",
    owner: "Data Protection Officer",
    department: "Product / Compliance",
    frequency: "Quarterly",
    dpdpReference: "s.6(4)",
    penaltyExposure: "Up to ₹50 crore (general obligations)",
    dependsOn: ["UC-CON-01"],
    questions: [
      {
        text: "Can a Data Principal withdraw consent at any time?",
        evidenceRequired: true,
      },
      {
        text: "Is withdrawing consent as easy as giving it?",
        helpText:
          "DPDP s.6(5) requires the ease of withdrawal to be comparable to giving consent.",
      },
      {
        text: "On withdrawal, does the Data Fiduciary cease processing within a reasonable time?",
        evidenceRequired: true,
      },
      {
        text: "Are Processors instructed to cease processing when consent is withdrawn?",
      },
      {
        text: "Are the consequences of withdrawal borne by the Data Principal clearly explained?",
        helpText:
          "DPDP s.6(6): withdrawal does not affect prior lawful processing.",
      },
      {
        text: "Is each withdrawal recorded with a timestamp?",
        evidenceRequired: true,
      },
      {
        text: "Does withdrawal trigger downstream deletion/retention review where no other basis applies?",
      },
      {
        text: "Is the withdrawal channel monitored and tested for reliability?",
      },
    ],
  },
  {
    code: "UC-CON-03",
    category: "Consent Management",
    title: "Consent Manager Integration",
    description:
      "Where Data Principals give, manage, review or withdraw consent through a Consent Manager, the Data Fiduciary integrates with a registered Consent Manager and honours its records.",
    riskWeight: 2,
    applicabilityRules: { always: true },
    evidence: "Consent Manager integration design; interoperability records",
    owner: "Data Protection Officer",
    department: "Engineering / Compliance",
    frequency: "Annual",
    dpdpReference: "s.6(7)",
    penaltyExposure: "Up to ₹50 crore (general obligations)",
    dependsOn: ["UC-CON-01"],
    questions: [
      {
        text: "Has the organisation evaluated whether to offer consent management via a Consent Manager?",
        helpText:
          "DPDP s.6(7)–(9) lets Data Principals act through a registered Consent Manager.",
      },
      {
        text: "If used, is the Consent Manager registered with the Data Protection Board?",
        evidenceRequired: true,
      },
      {
        text: "Can Data Principals give, manage, review and withdraw consent through the Consent Manager?",
      },
      {
        text: "Are consent records exchanged with the Consent Manager kept accurate and current?",
      },
      {
        text: "Is the Consent Manager accountable to the Data Principal under the integration design?",
      },
      {
        text: "Are technical interfaces with the Consent Manager secured and access-controlled?",
      },
      {
        text: "Is the integration reviewed against the latest Consent Manager rules and standards?",
      },
    ],
  },
  {
    code: "UC-CON-04",
    category: "Consent Management",
    title: "Children's & Persons-with-Disability Data",
    description:
      "Before processing the data of a child or a person with a disability who has a lawful guardian, verifiable consent of the parent/guardian is obtained, and tracking, behavioural monitoring and targeted advertising directed at children are not undertaken.",
    riskWeight: 5,
    applicabilityRules: { when: { processesChildren: true } },
    evidence:
      "Age-gating design; verifiable parental-consent records; ad-targeting controls",
    owner: "Data Protection Officer",
    department: "Product / Compliance",
    frequency: "Quarterly",
    dpdpReference: "s.9",
    penaltyExposure: "Up to ₹200 crore (children's data)",
    dependsOn: ["UC-CON-01"],
    questions: [
      {
        text: "Does the organisation determine whether any Data Principals are children (under 18)?",
        evidenceRequired: true,
      },
      {
        text: "Is verifiable consent of a parent or lawful guardian obtained before processing a child's data?",
        helpText:
          "DPDP s.9(1) requires verifiable parental consent for children.",
        evidenceRequired: true,
      },
      {
        text: "Is verifiable guardian consent obtained for persons with disabilities who have a lawful guardian?",
      },
      {
        text: "Is processing that is likely to cause a detrimental effect on the well-being of a child prevented?",
        helpText:
          "DPDP s.9(2) prohibits detrimental processing of children's data.",
      },
      {
        text: "Is tracking or behavioural monitoring of children prevented?",
        helpText:
          "DPDP s.9(3) bars tracking/behavioural monitoring and targeted ads to children.",
        evidenceRequired: true,
      },
      {
        text: "Is targeted advertising directed at children prevented?",
      },
      {
        text: "Is the mechanism for verifying parental consent documented and tested?",
        evidenceRequired: true,
      },
      {
        text: "Are age-assurance / age-gating mechanisms in place where children may access the service?",
      },
      {
        text: "Are staff aware of the special obligations relating to children's data?",
      },
      {
        text: "Are any exemptions relied upon for children's data documented and justified?",
        helpText:
          "Certain classes of Data Fiduciary / purposes may be exempt under s.9(4)–(5).",
      },
    ],
  },
  {
    code: "UC-CON-05",
    category: "Consent Management",
    title: "Legitimate Uses",
    description:
      "Where processing relies on a legitimate use under s.7 rather than consent, the specific ground is identified, documented and applied within its limits.",
    riskWeight: 3,
    applicabilityRules: { always: true },
    evidence: "Legitimate-use register; justification notes per activity",
    owner: "Data Protection Officer",
    department: "Legal / Compliance",
    frequency: "Annual",
    dpdpReference: "s.7",
    penaltyExposure: "Up to ₹50 crore (general obligations)",
    dependsOn: ["UC-GOV-02"],
    questions: [
      {
        text: "Are the legitimate uses relied upon (s.7) individually identified for each activity?",
        evidenceRequired: true,
      },
      {
        text: "For voluntary provision of data for a specified purpose, is the scope kept to that purpose?",
        helpText:
          "s.7(a): data voluntarily provided where consent has not been refused.",
      },
      {
        text: "For State functions / subsidies / services, is the statutory basis documented?",
      },
      {
        text: "For medical emergencies or threats to life, is reliance limited to the emergency?",
      },
      {
        text: "For employment-related purposes, is processing limited to what is necessary?",
        helpText:
          "s.7(i) covers employment purposes and safeguarding the employer from loss.",
      },
      {
        text: "Is there a control to prevent legitimate-use grounds being stretched beyond their limits?",
      },
      {
        text: "Are legitimate-use determinations reviewed when purposes change?",
      },
    ],
  },
];
