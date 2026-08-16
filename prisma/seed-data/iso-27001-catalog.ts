// ISO/IEC 27001:2022 — STANDALONE catalog (native control + clause set).
//
// This is the authoritative native ISO 27001:2022 set seeded under the
// standalone `iso_27001` framework so an organisation answers ISO directly
// (its own ISMS workspace, SoA, risk treatment and certification lifecycle).
//
// SOURCE & COPYRIGHT — the ISO/IEC 27001:2022 and 27002:2022 normative texts are
// copyrighted by ISO/IEC. This file therefore uses only (a) the public control
// identifiers (A.5.1 … A.8.34) and their short, widely-published control TITLES,
// and (b) our OWN paraphrased `intent` + `evidence` wording. It does NOT
// reproduce the standard's normative text. The Annex A 2022 structure is 93
// controls across four themes: Organizational (A.5, 37) · People (A.6, 8) ·
// Physical (A.7, 14) · Technological (A.8, 34). Clauses 4–10 are the mandatory
// ISMS management-system requirements. ⚠️ SME review recommended before any
// certification-grade use.
//
// `riskWeight` (1 low … 5 critical) is an INTERNAL readiness-rollup heuristic
// only — it is not part of the standard. `type`/`properties`/`concepts` mirror
// the 2022 control attributes (control type · CIA properties · cybersecurity
// concept) for filtering; the remaining 2022 attributes (operational
// capabilities, security domains) can be layered in later.

export const ISO_27001_FRAMEWORK = {
  key: "iso_27001",
  name: "ISO/IEC 27001:2022",
  version: "2022",
  description:
    "ISO/IEC 27001:2022 — the international standard for an Information Security Management System (ISMS). A standalone framework covering the management-system clauses 4–10 and the 93 Annex A controls (Organizational, People, Physical, Technological), answered through a dedicated ISO workspace with a Statement of Applicability, risk treatment and a certification lifecycle.",
};

export type IsoTheme =
  | "organizational"
  | "people"
  | "physical"
  | "technological";

export const ISO_THEME: Record<IsoTheme, { label: string; annex: string }> = {
  organizational: { label: "Organizational", annex: "A.5" },
  people: { label: "People", annex: "A.6" },
  physical: { label: "Physical", annex: "A.7" },
  technological: { label: "Technological", annex: "A.8" },
};

export type IsoControlType = "preventive" | "detective" | "corrective";
export type IsoProperty = "confidentiality" | "integrity" | "availability";
export type IsoConcept =
  | "identify"
  | "protect"
  | "detect"
  | "respond"
  | "recover";

export type IsoControl = {
  /** Public Annex A identifier, e.g. "A.5.1". */
  code: string;
  theme: IsoTheme;
  /** Short, published control title. */
  title: string;
  /** Paraphrased control intent (our wording, not the ISO normative text). */
  intent: string;
  /** 2022 attribute: control type(s). */
  type: IsoControlType[];
  /** 2022 attribute: information security properties (CIA). */
  properties: IsoProperty[];
  /** 2022 attribute: cybersecurity concept(s) (NIST-CSF aligned). */
  concepts: IsoConcept[];
  /** Typical evidence an auditor expects. */
  evidence: string;
  /** 1..5 — INTERNAL readiness weighting only (not part of the standard). */
  riskWeight: number;
};

const P: IsoControlType[] = ["preventive"];
const D: IsoControlType[] = ["detective"];
const C_: IsoProperty[] = ["confidentiality"];
const CIA: IsoProperty[] = ["confidentiality", "integrity", "availability"];

export const ISO_27001_ANNEX_A: IsoControl[] = [
  // ── A.5 Organizational (37) ───────────────────────────────────────
  {
    code: "A.5.1",
    theme: "organizational",
    title: "Policies for information security",
    intent:
      "Define, approve, publish and periodically review a set of information security policies endorsed by top management.",
    type: P,
    properties: CIA,
    concepts: ["identify"],
    evidence: "Approved infosec policy set; review/approval records.",
    riskWeight: 4,
  },
  {
    code: "A.5.2",
    theme: "organizational",
    title: "Information security roles and responsibilities",
    intent:
      "Define and allocate information security roles and responsibilities across the organisation.",
    type: P,
    properties: CIA,
    concepts: ["identify"],
    evidence: "RACI / role descriptions; appointment records.",
    riskWeight: 4,
  },
  {
    code: "A.5.3",
    theme: "organizational",
    title: "Segregation of duties",
    intent:
      "Separate conflicting duties and areas of responsibility to reduce the risk of fraud or error.",
    type: P,
    properties: CIA,
    concepts: ["protect"],
    evidence: "Segregation matrix; access reviews.",
    riskWeight: 3,
  },
  {
    code: "A.5.4",
    theme: "organizational",
    title: "Management responsibilities",
    intent:
      "Require all personnel to apply information security per established policies and procedures.",
    type: P,
    properties: CIA,
    concepts: ["identify"],
    evidence: "Acknowledged policies; management directives.",
    riskWeight: 2,
  },
  {
    code: "A.5.5",
    theme: "organizational",
    title: "Contact with authorities",
    intent:
      "Establish and maintain contact with relevant authorities (e.g. regulators, CERTs, law enforcement).",
    type: P,
    properties: CIA,
    concepts: ["respond"],
    evidence: "Authority contact list; engagement records.",
    riskWeight: 2,
  },
  {
    code: "A.5.6",
    theme: "organizational",
    title: "Contact with special interest groups",
    intent:
      "Maintain contact with security forums and professional associations to stay informed.",
    type: P,
    properties: CIA,
    concepts: ["identify"],
    evidence: "Memberships; threat-sharing participation.",
    riskWeight: 1,
  },
  {
    code: "A.5.7",
    theme: "organizational",
    title: "Threat intelligence",
    intent:
      "Collect and analyse information about threats to produce actionable threat intelligence.",
    type: ["preventive", "detective"],
    properties: CIA,
    concepts: ["identify", "detect"],
    evidence: "Threat-intel feeds/process; analysis outputs.",
    riskWeight: 3,
  },
  {
    code: "A.5.8",
    theme: "organizational",
    title: "Information security in project management",
    intent:
      "Integrate information security into project management regardless of project type.",
    type: P,
    properties: CIA,
    concepts: ["identify", "protect"],
    evidence: "Project security checklists; risk assessments.",
    riskWeight: 2,
  },
  {
    code: "A.5.9",
    theme: "organizational",
    title: "Inventory of information and other associated assets",
    intent:
      "Develop and maintain an inventory of information and associated assets with owners.",
    type: P,
    properties: CIA,
    concepts: ["identify"],
    evidence: "Asset register with assigned owners.",
    riskWeight: 4,
  },
  {
    code: "A.5.10",
    theme: "organizational",
    title: "Acceptable use of information and other associated assets",
    intent:
      "Define and enforce rules for the acceptable use and handling of information and assets.",
    type: P,
    properties: CIA,
    concepts: ["protect"],
    evidence: "Acceptable-use policy; acknowledgements.",
    riskWeight: 2,
  },
  {
    code: "A.5.11",
    theme: "organizational",
    title: "Return of assets",
    intent:
      "Require personnel and external parties to return organisational assets on termination or change.",
    type: P,
    properties: CIA,
    concepts: ["protect"],
    evidence: "Offboarding checklist; asset-return records.",
    riskWeight: 2,
  },
  {
    code: "A.5.12",
    theme: "organizational",
    title: "Classification of information",
    intent:
      "Classify information according to its security needs based on confidentiality, integrity and availability.",
    type: P,
    properties: CIA,
    concepts: ["identify"],
    evidence: "Classification scheme; classified asset list.",
    riskWeight: 3,
  },
  {
    code: "A.5.13",
    theme: "organizational",
    title: "Labelling of information",
    intent:
      "Develop and implement procedures for labelling information per the classification scheme.",
    type: P,
    properties: C_,
    concepts: ["protect"],
    evidence: "Labelling procedure; labelled samples.",
    riskWeight: 2,
  },
  {
    code: "A.5.14",
    theme: "organizational",
    title: "Information transfer",
    intent:
      "Protect information in transfer within the organisation and with external parties.",
    type: P,
    properties: CIA,
    concepts: ["protect"],
    evidence: "Transfer agreements; secure-transfer mechanisms.",
    riskWeight: 3,
  },
  {
    code: "A.5.15",
    theme: "organizational",
    title: "Access control",
    intent:
      "Establish and implement rules to control physical and logical access based on business and security requirements.",
    type: P,
    properties: CIA,
    concepts: ["protect"],
    evidence: "Access-control policy; access matrices.",
    riskWeight: 5,
  },
  {
    code: "A.5.16",
    theme: "organizational",
    title: "Identity management",
    intent: "Manage the full life cycle of identities for people and systems.",
    type: P,
    properties: CIA,
    concepts: ["protect"],
    evidence: "Identity lifecycle process; joiner/mover/leaver records.",
    riskWeight: 4,
  },
  {
    code: "A.5.17",
    theme: "organizational",
    title: "Authentication information",
    intent:
      "Control the allocation and management of authentication information (e.g. passwords, secrets).",
    type: P,
    properties: C_,
    concepts: ["protect"],
    evidence: "Credential/secret policy; secret store records.",
    riskWeight: 4,
  },
  {
    code: "A.5.18",
    theme: "organizational",
    title: "Access rights",
    intent:
      "Provision, review, modify and remove access rights in line with the access-control policy.",
    type: P,
    properties: CIA,
    concepts: ["protect"],
    evidence: "Access-review reports; revocation records.",
    riskWeight: 4,
  },
  {
    code: "A.5.19",
    theme: "organizational",
    title: "Information security in supplier relationships",
    intent:
      "Manage the information security risks associated with the use of suppliers' products and services.",
    type: P,
    properties: CIA,
    concepts: ["identify", "protect"],
    evidence: "Supplier risk assessments; supplier register.",
    riskWeight: 3,
  },
  {
    code: "A.5.20",
    theme: "organizational",
    title: "Addressing information security within supplier agreements",
    intent:
      "Establish and agree security requirements with each supplier per the relationship type.",
    type: P,
    properties: CIA,
    concepts: ["protect"],
    evidence: "Supplier contracts with security clauses.",
    riskWeight: 3,
  },
  {
    code: "A.5.21",
    theme: "organizational",
    title: "Managing information security in the ICT supply chain",
    intent:
      "Manage information security risks across the ICT products and services supply chain.",
    type: P,
    properties: CIA,
    concepts: ["identify", "protect"],
    evidence: "Supply-chain risk process; SBOM where applicable.",
    riskWeight: 3,
  },
  {
    code: "A.5.22",
    theme: "organizational",
    title: "Monitoring, review and change management of supplier services",
    intent:
      "Regularly monitor, review, evaluate and manage change in supplier security delivery.",
    type: D,
    properties: CIA,
    concepts: ["detect"],
    evidence: "Supplier review minutes; SLA/KPI reports.",
    riskWeight: 2,
  },
  {
    code: "A.5.23",
    theme: "organizational",
    title: "Information security for use of cloud services",
    intent:
      "Manage information security for the acquisition, use and exit of cloud services.",
    type: P,
    properties: CIA,
    concepts: ["protect"],
    evidence: "Cloud security policy; shared-responsibility matrix.",
    riskWeight: 4,
  },
  {
    code: "A.5.24",
    theme: "organizational",
    title: "Information security incident management planning and preparation",
    intent:
      "Plan and prepare for incident management with defined processes, roles and responsibilities.",
    type: ["corrective"],
    properties: CIA,
    concepts: ["respond"],
    evidence: "Incident response plan; roles defined.",
    riskWeight: 4,
  },
  {
    code: "A.5.25",
    theme: "organizational",
    title: "Assessment and decision on information security events",
    intent:
      "Assess information security events and decide whether to classify them as incidents.",
    type: D,
    properties: CIA,
    concepts: ["detect", "respond"],
    evidence: "Triage procedure; event assessment logs.",
    riskWeight: 3,
  },
  {
    code: "A.5.26",
    theme: "organizational",
    title: "Response to information security incidents",
    intent:
      "Respond to information security incidents per documented procedures.",
    type: ["corrective"],
    properties: CIA,
    concepts: ["respond"],
    evidence: "Incident records; response actions.",
    riskWeight: 4,
  },
  {
    code: "A.5.27",
    theme: "organizational",
    title: "Learning from information security incidents",
    intent: "Use knowledge from incidents to strengthen and improve controls.",
    type: ["corrective"],
    properties: CIA,
    concepts: ["recover"],
    evidence: "Post-incident reviews; improvement actions.",
    riskWeight: 2,
  },
  {
    code: "A.5.28",
    theme: "organizational",
    title: "Collection of evidence",
    intent:
      "Establish procedures for identification, collection and preservation of evidence about events.",
    type: ["corrective"],
    properties: ["integrity"],
    concepts: ["respond"],
    evidence: "Forensic/evidence-handling procedure.",
    riskWeight: 2,
  },
  {
    code: "A.5.29",
    theme: "organizational",
    title: "Information security during disruption",
    intent:
      "Maintain information security at an appropriate level during disruption.",
    type: ["preventive", "corrective"],
    properties: CIA,
    concepts: ["protect", "recover"],
    evidence: "Continuity plans addressing security.",
    riskWeight: 3,
  },
  {
    code: "A.5.30",
    theme: "organizational",
    title: "ICT readiness for business continuity",
    intent:
      "Plan, implement, maintain and test ICT readiness based on continuity objectives and requirements.",
    type: ["corrective"],
    properties: ["availability"],
    concepts: ["recover"],
    evidence: "ICT continuity plan; test results (RTO/RPO).",
    riskWeight: 3,
  },
  {
    code: "A.5.31",
    theme: "organizational",
    title: "Legal, statutory, regulatory and contractual requirements",
    intent:
      "Identify, document and keep current the legal, regulatory and contractual requirements relevant to information security.",
    type: P,
    properties: CIA,
    concepts: ["identify"],
    evidence: "Legal/compliance register.",
    riskWeight: 3,
  },
  {
    code: "A.5.32",
    theme: "organizational",
    title: "Intellectual property rights",
    intent: "Implement procedures to protect intellectual property rights.",
    type: P,
    properties: CIA,
    concepts: ["protect"],
    evidence: "IPR/licensing policy; software-license records.",
    riskWeight: 1,
  },
  {
    code: "A.5.33",
    theme: "organizational",
    title: "Protection of records",
    intent:
      "Protect records from loss, destruction, falsification, unauthorised access and release.",
    type: P,
    properties: ["confidentiality", "integrity"],
    concepts: ["protect"],
    evidence: "Records retention policy; protection controls.",
    riskWeight: 2,
  },
  {
    code: "A.5.34",
    theme: "organizational",
    title: "Privacy and protection of PII",
    intent:
      "Identify and meet requirements for the preservation of privacy and protection of personal data.",
    type: P,
    properties: C_,
    concepts: ["protect"],
    evidence: "Privacy policy; PII inventory (ties to DPDP).",
    riskWeight: 3,
  },
  {
    code: "A.5.35",
    theme: "organizational",
    title: "Independent review of information security",
    intent:
      "Independently review the approach to managing information security at planned intervals.",
    type: D,
    properties: CIA,
    concepts: ["identify"],
    evidence: "Independent review reports.",
    riskWeight: 2,
  },
  {
    code: "A.5.36",
    theme: "organizational",
    title:
      "Compliance with policies, rules and standards for information security",
    intent:
      "Regularly review compliance with the organisation's security policies, rules and standards.",
    type: D,
    properties: CIA,
    concepts: ["identify"],
    evidence: "Compliance review records.",
    riskWeight: 2,
  },
  {
    code: "A.5.37",
    theme: "organizational",
    title: "Documented operating procedures",
    intent:
      "Document operating procedures for information processing facilities and make them available.",
    type: P,
    properties: CIA,
    concepts: ["protect"],
    evidence: "SOPs / runbooks.",
    riskWeight: 2,
  },

  // ── A.6 People (8) ────────────────────────────────────────────────
  {
    code: "A.6.1",
    theme: "people",
    title: "Screening",
    intent:
      "Carry out background verification checks on candidates proportionate to risk before employment.",
    type: P,
    properties: CIA,
    concepts: ["protect"],
    evidence: "Screening policy; verification records.",
    riskWeight: 3,
  },
  {
    code: "A.6.2",
    theme: "people",
    title: "Terms and conditions of employment",
    intent:
      "State information security responsibilities in employment terms and conditions.",
    type: P,
    properties: CIA,
    concepts: ["protect"],
    evidence: "Employment contracts with security clauses.",
    riskWeight: 2,
  },
  {
    code: "A.6.3",
    theme: "people",
    title: "Information security awareness, education and training",
    intent:
      "Provide personnel with appropriate security awareness, education and training and regular updates.",
    type: P,
    properties: CIA,
    concepts: ["protect"],
    evidence: "Training records; awareness campaign logs.",
    riskWeight: 4,
  },
  {
    code: "A.6.4",
    theme: "people",
    title: "Disciplinary process",
    intent:
      "Formalise and communicate a disciplinary process for security policy violations.",
    type: ["corrective"],
    properties: CIA,
    concepts: ["protect"],
    evidence: "Disciplinary procedure.",
    riskWeight: 1,
  },
  {
    code: "A.6.5",
    theme: "people",
    title: "Responsibilities after termination or change of employment",
    intent:
      "Define, enforce and communicate security responsibilities that remain after termination or change.",
    type: P,
    properties: CIA,
    concepts: ["protect"],
    evidence: "Offboarding procedure; ongoing-obligation notices.",
    riskWeight: 2,
  },
  {
    code: "A.6.6",
    theme: "people",
    title: "Confidentiality or non-disclosure agreements",
    intent:
      "Identify, document, review and have personnel/external parties sign confidentiality/NDAs.",
    type: P,
    properties: C_,
    concepts: ["protect"],
    evidence: "Signed NDAs; NDA register.",
    riskWeight: 2,
  },
  {
    code: "A.6.7",
    theme: "people",
    title: "Remote working",
    intent:
      "Implement security measures for personnel working remotely to protect information accessed off-site.",
    type: P,
    properties: CIA,
    concepts: ["protect"],
    evidence: "Remote-working policy; endpoint controls.",
    riskWeight: 3,
  },
  {
    code: "A.6.8",
    theme: "people",
    title: "Information security event reporting",
    intent:
      "Provide a mechanism for personnel to report observed or suspected security events in a timely manner.",
    type: D,
    properties: CIA,
    concepts: ["detect"],
    evidence: "Reporting channel; event reports.",
    riskWeight: 3,
  },

  // ── A.7 Physical (14) ─────────────────────────────────────────────
  {
    code: "A.7.1",
    theme: "physical",
    title: "Physical security perimeters",
    intent:
      "Define and use security perimeters to protect areas containing information and associated assets.",
    type: P,
    properties: CIA,
    concepts: ["protect"],
    evidence: "Perimeter design; site survey.",
    riskWeight: 3,
  },
  {
    code: "A.7.2",
    theme: "physical",
    title: "Physical entry",
    intent:
      "Protect secure areas by appropriate entry controls and access points.",
    type: P,
    properties: CIA,
    concepts: ["protect"],
    evidence: "Access logs; badge/visitor records.",
    riskWeight: 3,
  },
  {
    code: "A.7.3",
    theme: "physical",
    title: "Securing offices, rooms and facilities",
    intent:
      "Design and implement physical security for offices, rooms and facilities.",
    type: P,
    properties: CIA,
    concepts: ["protect"],
    evidence: "Facility security measures.",
    riskWeight: 2,
  },
  {
    code: "A.7.4",
    theme: "physical",
    title: "Physical security monitoring",
    intent: "Continuously monitor premises for unauthorised physical access.",
    type: D,
    properties: CIA,
    concepts: ["detect"],
    evidence: "CCTV/alarm coverage; monitoring logs.",
    riskWeight: 2,
  },
  {
    code: "A.7.5",
    theme: "physical",
    title: "Protecting against physical and environmental threats",
    intent:
      "Design and implement protection against physical and environmental threats (e.g. fire, flood).",
    type: P,
    properties: ["availability"],
    concepts: ["protect"],
    evidence: "Environmental controls; risk assessment.",
    riskWeight: 2,
  },
  {
    code: "A.7.6",
    theme: "physical",
    title: "Working in secure areas",
    intent: "Design and implement measures for working in secure areas.",
    type: P,
    properties: CIA,
    concepts: ["protect"],
    evidence: "Secure-area procedures.",
    riskWeight: 1,
  },
  {
    code: "A.7.7",
    theme: "physical",
    title: "Clear desk and clear screen",
    intent:
      "Define and enforce clear-desk and clear-screen rules for information and processing facilities.",
    type: P,
    properties: C_,
    concepts: ["protect"],
    evidence: "Clear-desk policy; spot-check records.",
    riskWeight: 1,
  },
  {
    code: "A.7.8",
    theme: "physical",
    title: "Equipment siting and protection",
    intent: "Site and protect equipment securely.",
    type: P,
    properties: CIA,
    concepts: ["protect"],
    evidence: "Equipment placement standards.",
    riskWeight: 1,
  },
  {
    code: "A.7.9",
    theme: "physical",
    title: "Security of assets off-premises",
    intent: "Protect off-site assets.",
    type: P,
    properties: CIA,
    concepts: ["protect"],
    evidence: "Off-site asset policy; encryption.",
    riskWeight: 2,
  },
  {
    code: "A.7.10",
    theme: "physical",
    title: "Storage media",
    intent:
      "Manage storage media through their life cycle of acquisition, use, transport and disposal.",
    type: P,
    properties: CIA,
    concepts: ["protect"],
    evidence: "Media handling/disposal records.",
    riskWeight: 2,
  },
  {
    code: "A.7.11",
    theme: "physical",
    title: "Supporting utilities",
    intent:
      "Protect information processing facilities from failures of supporting utilities (power, telecoms).",
    type: P,
    properties: ["availability"],
    concepts: ["protect"],
    evidence: "UPS/generator; utility maintenance.",
    riskWeight: 2,
  },
  {
    code: "A.7.12",
    theme: "physical",
    title: "Cabling security",
    intent:
      "Protect power and telecommunications cabling from interception, interference or damage.",
    type: P,
    properties: ["availability", "confidentiality"],
    concepts: ["protect"],
    evidence: "Cabling standards.",
    riskWeight: 1,
  },
  {
    code: "A.7.13",
    theme: "physical",
    title: "Equipment maintenance",
    intent:
      "Maintain equipment correctly to ensure availability, integrity and confidentiality.",
    type: P,
    properties: CIA,
    concepts: ["protect"],
    evidence: "Maintenance schedule/records.",
    riskWeight: 1,
  },
  {
    code: "A.7.14",
    theme: "physical",
    title: "Secure disposal or re-use of equipment",
    intent:
      "Verify equipment containing storage media is sanitised before disposal or re-use.",
    type: P,
    properties: C_,
    concepts: ["protect"],
    evidence: "Sanitisation/destruction certificates.",
    riskWeight: 3,
  },

  // ── A.8 Technological (34) ────────────────────────────────────────
  {
    code: "A.8.1",
    theme: "technological",
    title: "User endpoint devices",
    intent:
      "Protect information stored on, processed by or accessible via user endpoint devices.",
    type: P,
    properties: CIA,
    concepts: ["protect"],
    evidence: "Endpoint policy; MDM/EDR coverage.",
    riskWeight: 4,
  },
  {
    code: "A.8.2",
    theme: "technological",
    title: "Privileged access rights",
    intent:
      "Restrict and manage the allocation and use of privileged access rights.",
    type: P,
    properties: CIA,
    concepts: ["protect"],
    evidence: "PAM records; privileged-access reviews.",
    riskWeight: 5,
  },
  {
    code: "A.8.3",
    theme: "technological",
    title: "Information access restriction",
    intent:
      "Restrict access to information and assets per the access-control policy.",
    type: P,
    properties: CIA,
    concepts: ["protect"],
    evidence: "Access restrictions; entitlement reviews.",
    riskWeight: 4,
  },
  {
    code: "A.8.4",
    theme: "technological",
    title: "Access to source code",
    intent:
      "Appropriately manage read and write access to source code, tools and libraries.",
    type: P,
    properties: ["confidentiality", "integrity"],
    concepts: ["protect"],
    evidence: "Repo access controls; branch protections.",
    riskWeight: 3,
  },
  {
    code: "A.8.5",
    theme: "technological",
    title: "Secure authentication",
    intent:
      "Implement secure authentication technologies and procedures per access-control rules.",
    type: P,
    properties: CIA,
    concepts: ["protect"],
    evidence: "MFA coverage; authentication standards.",
    riskWeight: 5,
  },
  {
    code: "A.8.6",
    theme: "technological",
    title: "Capacity management",
    intent:
      "Monitor and tune the use of resources to meet current and projected capacity needs.",
    type: ["preventive", "detective"],
    properties: ["availability"],
    concepts: ["protect"],
    evidence: "Capacity monitoring/forecasts.",
    riskWeight: 2,
  },
  {
    code: "A.8.7",
    theme: "technological",
    title: "Protection against malware",
    intent: "Protect against malware, supported by user awareness.",
    type: ["preventive", "detective"],
    properties: CIA,
    concepts: ["protect", "detect"],
    evidence: "Anti-malware coverage; detection logs.",
    riskWeight: 4,
  },
  {
    code: "A.8.8",
    theme: "technological",
    title: "Management of technical vulnerabilities",
    intent:
      "Obtain information about technical vulnerabilities, evaluate exposure and take action.",
    type: ["preventive", "corrective"],
    properties: CIA,
    concepts: ["identify", "protect"],
    evidence: "Vulnerability scans; patch/remediation records.",
    riskWeight: 5,
  },
  {
    code: "A.8.9",
    theme: "technological",
    title: "Configuration management",
    intent:
      "Establish, document, implement, monitor and review configurations of hardware, software and services.",
    type: P,
    properties: CIA,
    concepts: ["protect"],
    evidence: "Baselines; configuration drift monitoring.",
    riskWeight: 3,
  },
  {
    code: "A.8.10",
    theme: "technological",
    title: "Information deletion",
    intent:
      "Delete information no longer required from systems, devices and storage.",
    type: P,
    properties: C_,
    concepts: ["protect"],
    evidence: "Deletion procedures; retention enforcement.",
    riskWeight: 2,
  },
  {
    code: "A.8.11",
    theme: "technological",
    title: "Data masking",
    intent:
      "Use data masking per the access-control policy and business requirements.",
    type: P,
    properties: C_,
    concepts: ["protect"],
    evidence: "Masking/anonymisation in non-prod.",
    riskWeight: 2,
  },
  {
    code: "A.8.12",
    theme: "technological",
    title: "Data leakage prevention",
    intent:
      "Apply data leakage prevention to systems, networks and devices handling sensitive information.",
    type: ["preventive", "detective"],
    properties: C_,
    concepts: ["protect", "detect"],
    evidence: "DLP coverage; policy/alerts.",
    riskWeight: 3,
  },
  {
    code: "A.8.13",
    theme: "technological",
    title: "Information backup",
    intent: "Maintain and regularly test backups per the agreed backup policy.",
    type: ["corrective"],
    properties: ["integrity", "availability"],
    concepts: ["recover"],
    evidence: "Backup policy; restore-test records.",
    riskWeight: 5,
  },
  {
    code: "A.8.14",
    theme: "technological",
    title: "Redundancy of information processing facilities",
    intent:
      "Implement processing facilities with sufficient redundancy to meet availability requirements.",
    type: P,
    properties: ["availability"],
    concepts: ["protect", "recover"],
    evidence: "HA/redundancy architecture.",
    riskWeight: 3,
  },
  {
    code: "A.8.15",
    theme: "technological",
    title: "Logging",
    intent:
      "Produce, store, protect and analyse logs of activities, exceptions, faults and events.",
    type: D,
    properties: CIA,
    concepts: ["detect"],
    evidence: "Centralised logging; log retention.",
    riskWeight: 4,
  },
  {
    code: "A.8.16",
    theme: "technological",
    title: "Monitoring activities",
    intent:
      "Monitor networks, systems and applications for anomalous behaviour and evaluate incidents.",
    type: D,
    properties: CIA,
    concepts: ["detect"],
    evidence: "SIEM/monitoring; alert handling.",
    riskWeight: 4,
  },
  {
    code: "A.8.17",
    theme: "technological",
    title: "Clock synchronization",
    intent: "Synchronise system clocks to approved time sources.",
    type: D,
    properties: ["integrity"],
    concepts: ["detect"],
    evidence: "NTP configuration.",
    riskWeight: 1,
  },
  {
    code: "A.8.18",
    theme: "technological",
    title: "Use of privileged utility programs",
    intent:
      "Restrict and tightly control the use of utility programs that can override controls.",
    type: P,
    properties: CIA,
    concepts: ["protect"],
    evidence: "Restricted utility access; usage logs.",
    riskWeight: 3,
  },
  {
    code: "A.8.19",
    theme: "technological",
    title: "Installation of software on operational systems",
    intent: "Securely manage software installation on operational systems.",
    type: P,
    properties: ["integrity"],
    concepts: ["protect"],
    evidence: "Software-installation controls; allowlisting.",
    riskWeight: 2,
  },
  {
    code: "A.8.20",
    theme: "technological",
    title: "Networks security",
    intent:
      "Secure, manage and control networks and network devices to protect information.",
    type: P,
    properties: CIA,
    concepts: ["protect"],
    evidence: "Network security architecture/controls.",
    riskWeight: 4,
  },
  {
    code: "A.8.21",
    theme: "technological",
    title: "Security of network services",
    intent:
      "Identify, implement and monitor security mechanisms and SLAs for network services.",
    type: P,
    properties: CIA,
    concepts: ["protect"],
    evidence: "Network-service security requirements/SLAs.",
    riskWeight: 2,
  },
  {
    code: "A.8.22",
    theme: "technological",
    title: "Segregation of networks",
    intent:
      "Segregate groups of information services, users and systems on networks.",
    type: P,
    properties: CIA,
    concepts: ["protect"],
    evidence: "Network segmentation; VLAN/firewall design.",
    riskWeight: 3,
  },
  {
    code: "A.8.23",
    theme: "technological",
    title: "Web filtering",
    intent:
      "Manage access to external websites to reduce exposure to malicious content.",
    type: ["preventive"],
    properties: CIA,
    concepts: ["protect"],
    evidence: "Web-filtering/proxy policy.",
    riskWeight: 2,
  },
  {
    code: "A.8.24",
    theme: "technological",
    title: "Use of cryptography",
    intent:
      "Define and implement rules for the effective use of cryptography, including key management.",
    type: P,
    properties: ["confidentiality", "integrity"],
    concepts: ["protect"],
    evidence: "Crypto policy; key-management procedures.",
    riskWeight: 4,
  },
  {
    code: "A.8.25",
    theme: "technological",
    title: "Secure development life cycle",
    intent:
      "Establish and apply rules for the secure development of software and systems.",
    type: P,
    properties: CIA,
    concepts: ["protect"],
    evidence: "Secure SDLC standard.",
    riskWeight: 3,
  },
  {
    code: "A.8.26",
    theme: "technological",
    title: "Application security requirements",
    intent:
      "Identify, specify and approve security requirements when developing or acquiring applications.",
    type: P,
    properties: CIA,
    concepts: ["protect"],
    evidence: "App security requirements; reviews.",
    riskWeight: 3,
  },
  {
    code: "A.8.27",
    theme: "technological",
    title: "Secure system architecture and engineering principles",
    intent:
      "Establish, document and apply secure engineering principles to system development.",
    type: P,
    properties: CIA,
    concepts: ["protect"],
    evidence: "Engineering principles; design reviews.",
    riskWeight: 2,
  },
  {
    code: "A.8.28",
    theme: "technological",
    title: "Secure coding",
    intent: "Apply secure coding principles to software development.",
    type: P,
    properties: ["integrity"],
    concepts: ["protect"],
    evidence: "Secure-coding standards; SAST results.",
    riskWeight: 3,
  },
  {
    code: "A.8.29",
    theme: "technological",
    title: "Security testing in development and acceptance",
    intent:
      "Define and implement security testing across the development life cycle.",
    type: D,
    properties: CIA,
    concepts: ["detect"],
    evidence: "DAST/pen-test results; acceptance gates.",
    riskWeight: 3,
  },
  {
    code: "A.8.30",
    theme: "technological",
    title: "Outsourced development",
    intent:
      "Direct, monitor and review outsourced system development activities.",
    type: D,
    properties: CIA,
    concepts: ["protect"],
    evidence: "Outsourced-dev security requirements; reviews.",
    riskWeight: 2,
  },
  {
    code: "A.8.31",
    theme: "technological",
    title: "Separation of development, test and production environments",
    intent:
      "Separate and secure development, test and production environments.",
    type: P,
    properties: CIA,
    concepts: ["protect"],
    evidence: "Environment separation; access controls.",
    riskWeight: 3,
  },
  {
    code: "A.8.32",
    theme: "technological",
    title: "Change management",
    intent:
      "Subject changes to facilities and systems to change-management procedures.",
    type: P,
    properties: CIA,
    concepts: ["protect"],
    evidence: "Change-management records/approvals.",
    riskWeight: 3,
  },
  {
    code: "A.8.33",
    theme: "technological",
    title: "Test information",
    intent: "Appropriately select, protect and manage test information.",
    type: P,
    properties: C_,
    concepts: ["protect"],
    evidence: "Test-data handling; masking.",
    riskWeight: 2,
  },
  {
    code: "A.8.34",
    theme: "technological",
    title: "Protection of information systems during audit testing",
    intent:
      "Plan and agree audit tests and assurance activities to minimise disruption to systems.",
    type: P,
    properties: ["availability"],
    concepts: ["protect"],
    evidence: "Audit test plans; access agreements.",
    riskWeight: 1,
  },
];

export type IsoClause = {
  /** Sub-clause identifier, e.g. "6.1.2". */
  code: string;
  /** Parent clause number 4..10. */
  clause: number;
  /** Short clause title. */
  title: string;
  /** Paraphrased requirement (our wording). */
  requirement: string;
  /** Typical documented information an auditor expects. */
  evidence: string;
};

// ISMS management-system requirements (clauses 4–10). Mandatory and
// non-excludable — answered for conformance, not selected via the SoA.
export const ISO_27001_CLAUSES: IsoClause[] = [
  {
    code: "4.1",
    clause: 4,
    title: "Understanding the organization and its context",
    requirement:
      "Determine external and internal issues relevant to the ISMS and its intended outcomes.",
    evidence: "Context analysis.",
  },
  {
    code: "4.2",
    clause: 4,
    title: "Needs and expectations of interested parties",
    requirement:
      "Determine interested parties and their relevant requirements for the ISMS.",
    evidence: "Interested-parties register.",
  },
  {
    code: "4.3",
    clause: 4,
    title: "Scope of the ISMS",
    requirement:
      "Determine and document the boundaries and applicability of the ISMS.",
    evidence: "Documented ISMS scope.",
  },
  {
    code: "4.4",
    clause: 4,
    title: "Information security management system",
    requirement:
      "Establish, implement, maintain and continually improve the ISMS.",
    evidence: "ISMS documentation set.",
  },
  {
    code: "5.1",
    clause: 5,
    title: "Leadership and commitment",
    requirement:
      "Top management demonstrates leadership and commitment to the ISMS.",
    evidence: "Management commitment evidence.",
  },
  {
    code: "5.2",
    clause: 5,
    title: "Policy",
    requirement:
      "Establish an information security policy appropriate to the organisation.",
    evidence: "Approved ISMS policy.",
  },
  {
    code: "5.3",
    clause: 5,
    title: "Organizational roles, responsibilities and authorities",
    requirement:
      "Assign and communicate responsibilities and authorities for the ISMS.",
    evidence: "Role assignments.",
  },
  {
    code: "6.1.1",
    clause: 6,
    title: "Actions to address risks and opportunities — general",
    requirement:
      "Plan actions to address risks and opportunities for the ISMS.",
    evidence: "Risk/opportunity plan.",
  },
  {
    code: "6.1.2",
    clause: 6,
    title: "Information security risk assessment",
    requirement:
      "Define and apply an information security risk assessment process.",
    evidence: "Risk assessment methodology + results.",
  },
  {
    code: "6.1.3",
    clause: 6,
    title: "Information security risk treatment",
    requirement:
      "Define and apply a risk treatment process and produce a Statement of Applicability.",
    evidence: "Risk treatment plan + SoA.",
  },
  {
    code: "6.2",
    clause: 6,
    title: "Information security objectives and planning",
    requirement:
      "Establish measurable information security objectives and plans to achieve them.",
    evidence: "Objectives + plans.",
  },
  {
    code: "6.3",
    clause: 6,
    title: "Planning of changes",
    requirement: "Carry out changes to the ISMS in a planned manner.",
    evidence: "Change planning records.",
  },
  {
    code: "7.1",
    clause: 7,
    title: "Resources",
    requirement: "Determine and provide resources for the ISMS.",
    evidence: "Resourcing evidence.",
  },
  {
    code: "7.2",
    clause: 7,
    title: "Competence",
    requirement:
      "Determine and ensure the competence of persons affecting ISMS performance.",
    evidence: "Competence records.",
  },
  {
    code: "7.3",
    clause: 7,
    title: "Awareness",
    requirement:
      "Ensure persons are aware of the policy and their contribution.",
    evidence: "Awareness evidence.",
  },
  {
    code: "7.4",
    clause: 7,
    title: "Communication",
    requirement:
      "Determine internal and external communications relevant to the ISMS.",
    evidence: "Communication plan.",
  },
  {
    code: "7.5",
    clause: 7,
    title: "Documented information",
    requirement:
      "Create, control and maintain the documented information required by the ISMS.",
    evidence: "Document control register.",
  },
  {
    code: "8.1",
    clause: 8,
    title: "Operational planning and control",
    requirement:
      "Plan, implement and control processes to meet ISMS requirements.",
    evidence: "Operational records.",
  },
  {
    code: "8.2",
    clause: 8,
    title: "Information security risk assessment (operation)",
    requirement: "Perform risk assessments at planned intervals and on change.",
    evidence: "Periodic risk assessment results.",
  },
  {
    code: "8.3",
    clause: 8,
    title: "Information security risk treatment (operation)",
    requirement: "Implement the risk treatment plan.",
    evidence: "Treatment implementation records.",
  },
  {
    code: "9.1",
    clause: 9,
    title: "Monitoring, measurement, analysis and evaluation",
    requirement:
      "Evaluate information security performance and ISMS effectiveness.",
    evidence: "Metrics + analysis.",
  },
  {
    code: "9.2",
    clause: 9,
    title: "Internal audit",
    requirement:
      "Conduct internal audits at planned intervals to provide assurance of conformity.",
    evidence: "Internal audit programme + results.",
  },
  {
    code: "9.3",
    clause: 9,
    title: "Management review",
    requirement:
      "Top management reviews the ISMS at planned intervals against the defined inputs.",
    evidence: "Management review minutes.",
  },
  {
    code: "10.1",
    clause: 10,
    title: "Continual improvement",
    requirement:
      "Continually improve the suitability, adequacy and effectiveness of the ISMS.",
    evidence: "Improvement records.",
  },
  {
    code: "10.2",
    clause: 10,
    title: "Nonconformity and corrective action",
    requirement:
      "React to nonconformities, take corrective action and track to closure.",
    evidence: "Nonconformity + corrective-action log.",
  },
];
