// SEBI CSCRF — STANDALONE catalog (native standard set).
//
// This file is the authoritative **native** SEBI CSCRF standard set. Every
// standard below is seeded as its own control under the standalone `sebi_cscrf`
// framework so a Regulated Entity (RE) answers the CSCRF directly.
//
// SOURCE — transcribed from the official SEBI master circular
//   SEBI/HO/ITD-1/ITD_CSC_EXT/P/CIR/2024/113, dated August 20, 2024 (Version 1.0),
//   "Cybersecurity and Cyber Resilience Framework (CSCRF) for SEBI Regulated
//   Entities", Part I "CSCRF Objectives and Standards" (pp. 53–76). Each
//   subcategory's numbered "Standard" items are the individual standards (the
//   number = the ".Sn" suffix). `description` is the official standard text
//   (faithful). `category` is the official subcategory name.
//
// CSCRF is structured on six NIST-CSF-2.0 functions plus a CSCRF-specific
// seventh, **Evolve (EV)**:
//   GV Govern · ID Identify · PR Protect · DE Detect · RS Respond · RC Recover · EV Evolve
//
// NOTE on `riskWeight`: the official circular does NOT assign per-standard risk
// weights — `riskWeight` here is an INTERNAL readiness-weighting heuristic only
// (it no longer drives category scoping; that is the official Exemption Table in
// lib/sebi/profile.ts). `torClauses` cross-references the NSE Cyber-Audit TOR
// (Annexure G) where applicable; empty otherwise.

export type SebiFunction =
  | "GV" // Govern
  | "ID" // Identify
  | "PR" // Protect
  | "DE" // Detect
  | "RS" // Respond
  | "RC" // Recover
  | "EV"; // Evolve

export type SebiStandard = {
  /** Official CSCRF standard code, e.g. "GV.RR.S3". */
  code: string;
  fn: SebiFunction;
  /** Official subcategory name within the function (e.g. "Organizational Context"). */
  category: string;
  /** Short, authored title. */
  title: string;
  /** Official standard text (CSCRF Part I), faithful. */
  description: string;
  /** Optional NSE Cyber-Audit TOR (Annexure G) cross-references. */
  torClauses: string[];
  /** 1 (low) … 5 (critical) — INTERNAL readiness-rollup weighting only. */
  riskWeight: number;
  /** Typical evidence an auditor expects. */
  evidence: string;
};

export const SEBI_CSCRF_FUNCTIONS: Record<SebiFunction, string> = {
  GV: "Governance",
  ID: "Identify",
  PR: "Protect",
  DE: "Detect",
  RS: "Respond",
  RC: "Recover",
  EV: "Evolve",
};

export const SEBI_CSCRF_STANDARDS: SebiStandard[] = [
  // ── Govern (GV) ─────────────────────────────────────────────────
  // GV.OC: Organizational Context
  {
    code: "GV.OC.S1",
    fn: "GV",
    category: "Organizational Context",
    title: "Stakeholder critical objectives understood",
    description:
      "Critical objectives, capabilities, and services that external stakeholders depend on or expect from the REs shall be understood and communicated.",
    torClauses: [],
    riskWeight: 3,
    evidence:
      "Documented critical services/dependencies; stakeholder communication.",
  },
  {
    code: "GV.OC.S2",
    fn: "GV",
    category: "Organizational Context",
    title: "Legal & regulatory requirements managed",
    description:
      "Legal and regulatory requirements regarding cybersecurity, including data protection and data privacy, shall be understood and managed.",
    torClauses: [],
    riskWeight: 4,
    evidence:
      "Compliance register citing IT Act/DPDP/SEBI; legal-obligations mapping.",
  },
  {
    code: "GV.OC.S3",
    fn: "GV",
    category: "Organizational Context",
    title: "External-dependency outcomes communicated",
    description:
      "REs shall understand and communicate the outcomes, capabilities, and services dependency on external resources such as third-party service providers.",
    torClauses: [],
    riskWeight: 3,
    evidence: "Third-party dependency map; communicated dependency register.",
  },

  // GV.RR: Roles, Responsibilities and Authorities
  {
    code: "GV.RR.S1",
    fn: "GV",
    category: "Roles, Responsibilities & Authorities",
    title: "Leadership accountability & risk-aware culture",
    description:
      "The responsibility and accountability for cybersecurity risk lies with the REs' leadership, and the leadership is responsible for nurturing a culture that is risk-aware, cybersecurity conscious, and continually improving.",
    torClauses: [],
    riskWeight: 4,
    evidence: "Board/leadership charter; culture/awareness programme records.",
  },
  {
    code: "GV.RR.S2",
    fn: "GV",
    category: "Roles, Responsibilities & Authorities",
    title: "Roles & authorities defined and enforced",
    description:
      "Cybersecurity risk management roles, responsibilities, and authorities shall be developed, communicated, understood, and enforced.",
    torClauses: [],
    riskWeight: 3,
    evidence: "RACI matrix; role descriptions; enforcement evidence.",
  },
  {
    code: "GV.RR.S3",
    fn: "GV",
    category: "Roles, Responsibilities & Authorities",
    title: "CISO / Designated Officer appointed",
    description:
      "A CISO/ Designated Officer shall be appointed and report to designated authority in the organization.",
    torClauses: [],
    riskWeight: 4,
    evidence: "CISO appointment letter; reporting line; board minutes.",
  },
  {
    code: "GV.RR.S4",
    fn: "GV",
    category: "Roles, Responsibilities & Authorities",
    title: "Budget & resources aligned to risk strategy",
    description:
      "Budgetary planning process shall be aligned with information security and privacy management objectives and processes. Adequate resources shall be allocated and aligned with cybersecurity risk strategy, roles and responsibilities, and policies.",
    torClauses: [],
    riskWeight: 3,
    evidence: "Approved security budget; resource-allocation records.",
  },
  {
    code: "GV.RR.S5",
    fn: "GV",
    category: "Roles, Responsibilities & Authorities",
    title: "Confidentiality & integrity agreements before access",
    description:
      "Employees and third-party service providers shall be allowed access to REs' information systems once they have signed a confidentiality and integrity agreement.",
    torClauses: [],
    riskWeight: 3,
    evidence: "Signed NDAs/confidentiality agreements for staff and vendors.",
  },
  {
    code: "GV.RR.S6",
    fn: "GV",
    category: "Roles, Responsibilities & Authorities",
    title: "Cybersecurity in HR training",
    description:
      "Cybersecurity shall be included in human resources training programs.",
    torClauses: [],
    riskWeight: 2,
    evidence: "HR training curriculum including cybersecurity; attendance.",
  },

  // GV.PO: Policy
  {
    code: "GV.PO.S1",
    fn: "GV",
    category: "Policy",
    title: "Board-approved cybersecurity & resilience policy",
    description:
      "A comprehensive cybersecurity and cyber resilience policy shall be documented and implemented after receiving approval from Board/ Partners/ Proprietor. The policy shall include industry best practices, and encompass standards and guidelines mentioned in this framework.",
    torClauses: [],
    riskWeight: 4,
    evidence: "Board-approved policy document; approval minutes.",
  },
  {
    code: "GV.PO.S2",
    fn: "GV",
    category: "Policy",
    title: "Policy reviewed periodically",
    description:
      "The cybersecurity and cyber resilience policy shall be reviewed periodically by the REs.",
    torClauses: [],
    riskWeight: 2,
    evidence: "Policy review log with dates and approver.",
  },
  {
    code: "GV.PO.S3",
    fn: "GV",
    category: "Policy",
    title: "Cyber-risk management policy established",
    description:
      "A policy for managing cybersecurity risks shall be established based on organizational context, cybersecurity strategy, and priorities, and the same shall be communicated and enforced.",
    torClauses: [],
    riskWeight: 3,
    evidence: "Risk-management policy; communication and enforcement records.",
  },
  {
    code: "GV.PO.S4",
    fn: "GV",
    category: "Policy",
    title: "Risk policy updated for changing threats",
    description:
      "The policy for managing cybersecurity risks shall be reviewed, updated, communicated, and enforced to reflect changes in requirements, threats, and technologies.",
    torClauses: [],
    riskWeight: 2,
    evidence: "Versioned policy updates tied to threat/technology changes.",
  },
  {
    code: "GV.PO.S5",
    fn: "GV",
    category: "Policy",
    title: "Asset ownership & approval chain",
    description:
      "Clear definition of ownership, custodian of every asset and a proper chain of command for receiving approvals shall be established and followed.",
    torClauses: [],
    riskWeight: 3,
    evidence: "Asset ownership register; documented approval workflow.",
  },

  // GV.OV: Oversight
  {
    code: "GV.OV.S1",
    fn: "GV",
    category: "Oversight",
    title: "Strategy outcomes reviewed",
    description:
      "Cybersecurity risk management strategy outcomes shall be reviewed to inform and adjust strategy and directions.",
    torClauses: [],
    riskWeight: 2,
    evidence: "Strategy review records; resulting adjustments.",
  },
  {
    code: "GV.OV.S2",
    fn: "GV",
    category: "Oversight",
    title: "Strategy covers org requirements & risks",
    description:
      "The cybersecurity risk management strategy is reviewed and adjusted to ensure coverage of organizational requirements and risks.",
    torClauses: [],
    riskWeight: 2,
    evidence: "Coverage assessment of strategy vs. requirements/risks.",
  },
  {
    code: "GV.OV.S3",
    fn: "GV",
    category: "Oversight",
    title: "Risk-management performance evaluated",
    description:
      "Organizational cybersecurity risk management performance is evaluated and reviewed for adjustment needed.",
    torClauses: [],
    riskWeight: 2,
    evidence: "Performance metrics/KRIs; review of effectiveness.",
  },
  {
    code: "GV.OV.S4",
    fn: "GV",
    category: "Oversight",
    title: "Cyber resilience assessed via CCI",
    description:
      "Organizations to assess their cyber resilience posture using the Cyber Capability Index (CCI) on a periodic basis (per Annexure-K methodology).",
    torClauses: [],
    riskWeight: 4,
    evidence: "Periodic CCI assessment per Annexure-K; submission evidence.",
  },

  // GV.RM: Risk Management
  {
    code: "GV.RM.S1",
    fn: "GV",
    category: "Risk Management",
    title: "Cyber risk management framework",
    description:
      "REs shall prepare a cyber risk management framework to identify, assess, mitigate and monitor risks and define security processes and procedures to address them. Cyber risk management objectives shall be agreed to by the REs' stakeholders.",
    torClauses: [],
    riskWeight: 4,
    evidence:
      "Documented cyber risk management framework; stakeholder sign-off.",
  },
  {
    code: "GV.RM.S2",
    fn: "GV",
    category: "Risk Management",
    title: "Cyber risk in enterprise risk processes",
    description:
      "Cybersecurity risk management activities and outcomes shall be included in risk management processes of the REs.",
    torClauses: [],
    riskWeight: 3,
    evidence: "Enterprise risk register including cyber risks.",
  },
  {
    code: "GV.RM.S3",
    fn: "GV",
    category: "Risk Management",
    title: "Scenario response documented & tested",
    description:
      "Different scenarios and their respective responses shall be documented and tested on a periodic basis to check the risk management plan of the REs.",
    torClauses: [],
    riskWeight: 3,
    evidence: "Scenario library; periodic test results.",
  },
  {
    code: "GV.RM.S4",
    fn: "GV",
    category: "Risk Management",
    title: "Risk tolerance & risk register",
    description:
      "Risk tolerance and risk appetite statements shall be established, communicated, and maintained. The risk tolerance shall be informed by the RE's role in critical infrastructure and/or sector-specific risk analysis. REs shall maintain a risk register which shall be periodically reviewed by their IT Committee for REs.",
    torClauses: [],
    riskWeight: 3,
    evidence:
      "Risk appetite/tolerance statement; risk register; IT Committee review.",
  },

  // GV.SC: Cybersecurity Supply Chain Risk Management
  {
    code: "GV.SC.S1",
    fn: "GV",
    category: "Cybersecurity Supply Chain Risk Management",
    title: "Supply-chain risk management strategy",
    description:
      "Cybersecurity supply chain risk management strategy/ process shall be identified, established, assessed, managed, and agreed to by organizational stakeholders.",
    torClauses: [],
    riskWeight: 3,
    evidence: "Supply-chain risk management strategy; stakeholder agreement.",
  },
  {
    code: "GV.SC.S2",
    fn: "GV",
    category: "Cybersecurity Supply Chain Risk Management",
    title: "Suppliers identified & risk-assessed",
    description:
      "Suppliers and third-party service providers of information systems, components, and services shall be identified, prioritized, and assessed using a cyber-supply chain risk assessment process.",
    torClauses: [],
    riskWeight: 3,
    evidence: "Vendor inventory with prioritization and risk assessments.",
  },
  {
    code: "GV.SC.S3",
    fn: "GV",
    category: "Cybersecurity Supply Chain Risk Management",
    title: "Security clauses in supplier contracts",
    description:
      "Contracts with suppliers and third-party service providers shall include appropriate measures to meet the objectives of the RE's cybersecurity program and supply chain risk management plan (including manpower adequacy in cybersecurity domain).",
    torClauses: [],
    riskWeight: 3,
    evidence: "Contract templates with security/manpower clauses.",
  },
  {
    code: "GV.SC.S4",
    fn: "GV",
    category: "Cybersecurity Supply Chain Risk Management",
    title: "Monitor critical third-party compliance",
    description:
      "REs shall monitor, review and ensure compliance of third-party service providers performing critical activities for their respective organization on a periodic basis.",
    torClauses: [],
    riskWeight: 3,
    evidence: "Periodic vendor compliance reviews for critical providers.",
  },
  {
    code: "GV.SC.S5",
    fn: "GV",
    category: "Cybersecurity Supply Chain Risk Management",
    title: "SBOM obtained & maintained",
    description:
      "SBOM shall be obtained for all new software procurements of core and critical activities and kept updated with every upgrade or change. Where SBOM cannot be obtained for legacy/proprietary systems, the Board/ Partners/ Proprietor shall approve the same with proper limitation, rationale, and risk management approach.",
    torClauses: [],
    riskWeight: 3,
    evidence: "SBOM repository; update logs; board approval for exceptions.",
  },
  {
    code: "GV.SC.S6",
    fn: "GV",
    category: "Cybersecurity Supply Chain Risk Management",
    title: "Response/recovery testing with third parties",
    description:
      "Response and recovery planning, and testing shall be conducted along with third-party service providers.",
    torClauses: [],
    riskWeight: 3,
    evidence: "Joint response/recovery test records with vendors.",
  },
  {
    code: "GV.SC.S7",
    fn: "GV",
    category: "Cybersecurity Supply Chain Risk Management",
    title: "Concentration risk on outsourced agencies",
    description:
      "Concentration risk on outsourced agencies shall be assessed and reviewed to achieve operational resiliency.",
    torClauses: [],
    riskWeight: 3,
    evidence: "Concentration-risk assessment of outsourcing arrangements.",
  },
  {
    code: "GV.SC.S8",
    fn: "GV",
    category: "Cybersecurity Supply Chain Risk Management",
    title: "Third parties mandated to follow standards",
    description:
      "Third-party service providers shall also be mandated to follow similar standards of information security.",
    torClauses: [],
    riskWeight: 3,
    evidence: "Contractual mandate; evidence of vendor security standards.",
  },

  // ── Identify (ID) ───────────────────────────────────────────────
  // ID.AM: Asset Management
  {
    code: "ID.AM.S1",
    fn: "ID",
    category: "Asset Management",
    title: "Time-bound asset inventory",
    description:
      "Physical devices, digital assets (such as URLs, domain names, applications, APIs, etc.), shared resources (including cloud assets) and other interfacing systems within the organization are inventoried in a time bound manner.",
    torClauses: [],
    riskWeight: 4,
    evidence: "Comprehensive asset inventory (hardware/software/cloud/APIs).",
  },
  {
    code: "ID.AM.S2",
    fn: "ID",
    category: "Asset Management",
    title: "Data flows & encryption inventoried",
    description:
      "Organizational communication, data flows and encryption methods shall be mapped and inventoried with respect to all IT systems and network resources.",
    torClauses: [],
    riskWeight: 3,
    evidence: "Data-flow diagrams; encryption inventory.",
  },
  {
    code: "ID.AM.S3",
    fn: "ID",
    category: "Asset Management",
    title: "No shadow IT",
    description:
      "REs shall ensure that no shadow IT assets are present in the organization.",
    torClauses: [],
    riskWeight: 3,
    evidence: "Shadow-IT discovery scans; remediation records.",
  },
  {
    code: "ID.AM.S4",
    fn: "ID",
    category: "Asset Management",
    title: "Board-approved critical systems list",
    description:
      "Board/ Partners/ Proprietor shall approve the list of critical systems.",
    torClauses: [],
    riskWeight: 4,
    evidence: "Board-approved critical-systems list.",
  },
  {
    code: "ID.AM.S5",
    fn: "ID",
    category: "Asset Management",
    title: "Data & metadata inventories maintained",
    description:
      "Inventories of data, and corresponding metadata for designated data types are maintained.",
    torClauses: [],
    riskWeight: 3,
    evidence: "Data inventory with metadata for designated data types.",
  },
  {
    code: "ID.AM.S6",
    fn: "ID",
    category: "Asset Management",
    title: "Asset lifecycle management",
    description:
      "All inventoried IT assets and data are managed throughout their lifecycles.",
    torClauses: [],
    riskWeight: 2,
    evidence: "Asset lifecycle process (procure→retire); decommissioning logs.",
  },

  // ID.RA: Risk Assessment
  {
    code: "ID.RA.S1",
    fn: "ID",
    category: "Risk Assessment",
    title: "Asset vulnerabilities identified & managed",
    description:
      "Asset vulnerabilities shall be identified, validated and documented. Risk factors shall be assessed and managed for all IT assets of the REs.",
    torClauses: [],
    riskWeight: 4,
    evidence: "Vulnerability register; validation and remediation tracking.",
  },
  {
    code: "ID.RA.S2",
    fn: "ID",
    category: "Risk Assessment",
    title: "Periodic risk assessment (incl. post-quantum)",
    description:
      "Risk assessment (including post-quantum risks) of REs' IT environment shall be done on a periodic basis.",
    torClauses: [],
    riskWeight: 3,
    evidence:
      "Periodic risk-assessment reports incl. post-quantum considerations.",
  },
  {
    code: "ID.RA.S3",
    fn: "ID",
    category: "Risk Assessment",
    title: "CTI & CERT-In/CSIRT-Fin advisories",
    description:
      "REs shall receive CTI from reliable/ trusted information forums and sources. REs shall be on-boarded to the CERT-In Intelligence platform and shall implement advisories issued by CERT-In/ CSIRT-Fin in a timely manner.",
    torClauses: [],
    riskWeight: 3,
    evidence: "CERT-In onboarding; advisory-implementation tracker.",
  },
  {
    code: "ID.RA.S4",
    fn: "ID",
    category: "Risk Assessment",
    title: "Threats/impacts drive risk prioritization",
    description:
      "Threats, vulnerabilities, their likelihoods, and impacts shall be used to understand inherent risk and develop risk response prioritization. Vulnerabilities and cyber threats, especially related to access and authentication, shall be identified and documented.",
    torClauses: [],
    riskWeight: 3,
    evidence:
      "Risk analysis with likelihood/impact; prioritized response list.",
  },
  {
    code: "ID.RA.S5",
    fn: "ID",
    category: "Risk Assessment",
    title: "Risk responses chosen & tracked",
    description:
      "Risk responses shall be chosen, prioritized, planned, tracked, and communicated.",
    torClauses: [],
    riskWeight: 3,
    evidence: "Risk treatment plan with tracking and communication.",
  },

  // ── Protect (PR) ────────────────────────────────────────────────
  // PR.AA: Identity Management, Authentication, and Access Control
  {
    code: "PR.AA.S1",
    fn: "PR",
    category: "Identity Management, Authentication & Access Control",
    title: "Identities & credentials managed",
    description:
      "Identities and credentials are issued, managed, verified, revoked, and audited for authorized devices, users and processes.",
    torClauses: [],
    riskWeight: 4,
    evidence: "Identity lifecycle process; credential audit logs.",
  },
  {
    code: "PR.AA.S2",
    fn: "PR",
    category: "Identity Management, Authentication & Access Control",
    title: "Network integrity / segmentation",
    description:
      "Network integrity is protected (through measures such as network segregation, network segmentation, etc.).",
    torClauses: [],
    riskWeight: 4,
    evidence: "Network segmentation design; firewall/VLAN configuration.",
  },
  {
    code: "PR.AA.S3",
    fn: "PR",
    category: "Identity Management, Authentication & Access Control",
    title: "Least privilege & segregation of duties",
    description:
      "While granting access permissions and authorizations to resources (both on-premise and cloud), the Principle of Least Privilege shall be followed along with segregation of duties.",
    torClauses: [],
    riskWeight: 4,
    evidence: "Access-control matrix; SoD policy; least-privilege reviews.",
  },
  {
    code: "PR.AA.S4",
    fn: "PR",
    category: "Identity Management, Authentication & Access Control",
    title: "Zero Trust model",
    description:
      "REs shall follow Zero Trust Model to allow individuals, devices, and resources to access organization's resources.",
    torClauses: [],
    riskWeight: 3,
    evidence: "Zero-Trust architecture documentation and enforcement.",
  },
  {
    code: "PR.AA.S5",
    fn: "PR",
    category: "Identity Management, Authentication & Access Control",
    title: "Access reviews & maker-checker",
    description:
      "Access rights shall be reviewed and documented on a periodic basis. Maker-Checker framework shall be implemented for granting, revoking, and modifying user rights in applications, databases, etc.",
    torClauses: [],
    riskWeight: 3,
    evidence: "Periodic access-review records; maker-checker workflow.",
  },
  {
    code: "PR.AA.S6",
    fn: "PR",
    category: "Identity Management, Authentication & Access Control",
    title: "Comprehensive authentication policy",
    description:
      "A comprehensive authentication policy shall be documented and implemented. Identities shall be proofed and bound to credentials; users, devices, and other assets are authenticated (single-factor or multifactor) commensurate with the risk of the transaction.",
    torClauses: [],
    riskWeight: 4,
    evidence: "Authentication policy; password controls; MFA configuration.",
  },
  {
    code: "PR.AA.S7",
    fn: "PR",
    category: "Identity Management, Authentication & Access Control",
    title: "MFA for untrusted→trusted access",
    description:
      "All critical systems shall have MFA implemented for all users accessing from untrusted network to trusted network.",
    torClauses: [],
    riskWeight: 5,
    evidence: "MFA enforcement evidence for remote/critical access.",
  },
  {
    code: "PR.AA.S8",
    fn: "PR",
    category: "Identity Management, Authentication & Access Control",
    title: "Log management policy",
    description:
      "A comprehensive log management policy shall be documented and implemented.",
    torClauses: [],
    riskWeight: 3,
    evidence: "Log management policy; centralized logging configuration.",
  },
  {
    code: "PR.AA.S9",
    fn: "PR",
    category: "Identity Management, Authentication & Access Control",
    title: "Unique log identification & retention",
    description:
      "User logs shall be uniquely identified and stored for a specified period.",
    torClauses: [],
    riskWeight: 3,
    evidence: "Log retention schedule; unique log identifiers.",
  },
  {
    code: "PR.AA.S10",
    fn: "PR",
    category: "Identity Management, Authentication & Access Control",
    title: "Physical access managed & screened",
    description:
      "Physical access to assets is managed, monitored, and protected. Physical access to critical systems shall be monitored and recorded on a continuous basis. Individuals shall be screened before granting access to organizational information and information systems.",
    torClauses: [],
    riskWeight: 3,
    evidence: "Physical access logs/CCTV; background-screening records.",
  },
  {
    code: "PR.AA.S11",
    fn: "PR",
    category: "Identity Management, Authentication & Access Control",
    title: "Privileged access reviewed & restricted",
    description:
      "Privileged users' activities shall be reviewed periodically. Access restriction shall be there for employees as well as third-party service providers; if granted, it shall be for a limited time-period, on need-to-know basis, and subject to stringent supervision and monitoring.",
    torClauses: [],
    riskWeight: 4,
    evidence: "PIM/PAM logs; privileged-access reviews.",
  },
  {
    code: "PR.AA.S12",
    fn: "PR",
    category: "Identity Management, Authentication & Access Control",
    title: "Remote access tracked & administered",
    description:
      "Remote access to assets shall be strictly tracked and administered.",
    torClauses: [],
    riskWeight: 4,
    evidence: "Remote-access policy; VPN/session logs.",
  },
  {
    code: "PR.AA.S13",
    fn: "PR",
    category: "Identity Management, Authentication & Access Control",
    title: "Data-disposal & retention policy",
    description:
      "A comprehensive data-disposal and data-retention policy shall be documented and implemented.",
    torClauses: [],
    riskWeight: 3,
    evidence: "Data retention/disposal policy; disposal records.",
  },
  {
    code: "PR.AA.S14",
    fn: "PR",
    category: "Identity Management, Authentication & Access Control",
    title: "Storage-media handling SOPs",
    description:
      "Comprehensive SOPs shall be documented for handling storage media devices and their disposal.",
    torClauses: [],
    riskWeight: 2,
    evidence: "Media-handling SOPs; secure-disposal certificates.",
  },
  {
    code: "PR.AA.S15",
    fn: "PR",
    category: "Identity Management, Authentication & Access Control",
    title: "Access control for endpoints/media/APIs",
    description:
      "Access control for using systems such as endpoint devices, networks, APIs, removable media, laptops, mobiles, etc. shall be defined and implemented.",
    torClauses: [],
    riskWeight: 3,
    evidence: "Endpoint/removable-media/API access controls.",
  },
  {
    code: "PR.AA.S16",
    fn: "PR",
    category: "Identity Management, Authentication & Access Control",
    title: "Mobile apps vetted & tested",
    description:
      "Mobile applications shall be properly vetted against security requirements, and thoroughly tested before deployment.",
    torClauses: [],
    riskWeight: 3,
    evidence: "Mobile app security testing reports (e.g. MASVS).",
  },
  {
    code: "PR.AA.S17",
    fn: "PR",
    category: "Identity Management, Authentication & Access Control",
    title: "API authentication & authorization",
    description:
      "API security with proper authentication and authorization mechanisms shall be defined and implemented.",
    torClauses: [],
    riskWeight: 3,
    evidence: "API security design (auth, rate-limiting); OWASP API checks.",
  },

  // PR.AT: Awareness and Training
  {
    code: "PR.AT.S1",
    fn: "PR",
    category: "Awareness & Training",
    title: "Mandatory awareness programmes",
    description:
      "Mandatory programs for building awareness of cybersecurity, cyber resilience, and system hygiene among employees shall be established, conducted periodically, and updated as per emergence of new threats, state-of-the-art technologies and industry trends.",
    torClauses: [],
    riskWeight: 3,
    evidence: "Awareness programme schedule; attendance; updated content.",
  },
  {
    code: "PR.AT.S2",
    fn: "PR",
    category: "Awareness & Training",
    title: "Privileged users understand roles",
    description:
      "REs shall ensure that privileged users understand their roles and responsibilities.",
    torClauses: [],
    riskWeight: 2,
    evidence: "Privileged-user training records.",
  },
  {
    code: "PR.AT.S3",
    fn: "PR",
    category: "Awareness & Training",
    title: "Third-party stakeholders understand roles",
    description:
      "REs shall ensure that third-party stakeholders (e.g., suppliers, customers/ investors, partners) understand their roles and responsibilities.",
    torClauses: [],
    riskWeight: 2,
    evidence: "Third-party awareness communications.",
  },
  {
    code: "PR.AT.S4",
    fn: "PR",
    category: "Awareness & Training",
    title: "Board/senior-exec cyber programme",
    description:
      "REs shall ensure that senior executives/ Board members understand their roles and responsibilities. A dedicated program on cybersecurity, cyber resilience, and system hygiene shall be made for Board members.",
    torClauses: [],
    riskWeight: 3,
    evidence: "Board cybersecurity briefing/training records.",
  },
  {
    code: "PR.AT.S5",
    fn: "PR",
    category: "Awareness & Training",
    title: "Security personnel understand roles",
    description:
      "REs shall ensure that physical and information security personnel understand their roles and responsibilities.",
    torClauses: [],
    riskWeight: 2,
    evidence: "Security-personnel role training records.",
  },

  // PR.DS: Data Security
  {
    code: "PR.DS.S1",
    fn: "PR",
    category: "Data Security",
    title: "Encrypt data at rest & in transit",
    description:
      "Data-at-rest and Data-in-transit shall be protected with industry-standard encryption algorithms by all REs. MIIs shall also explore solutions for encrypting data while it is being used/ processed.",
    torClauses: [],
    riskWeight: 5,
    evidence: "Encryption standards/config for data at rest and in transit.",
  },
  {
    code: "PR.DS.S2",
    fn: "PR",
    category: "Data Security",
    title: "Data classification (Regulatory vs IT/Cyber)",
    description:
      "REs shall classify their data into Regulatory Data and IT and Cybersecurity Data as defined in this framework, and keep Regulatory Data and IT and Cybersecurity Data available and easily accessible in legible and usable form, within the legal boundaries of India.",
    torClauses: [],
    riskWeight: 4,
    evidence: "Data-classification scheme; localized storage evidence.",
  },
  {
    code: "PR.DS.S3",
    fn: "PR",
    category: "Data Security",
    title: "Capacity ensures availability",
    description:
      "Adequate capacity to ensure Availability of data shall be maintained.",
    torClauses: [],
    riskWeight: 3,
    evidence: "Capacity-management records; availability monitoring.",
  },
  {
    code: "PR.DS.S4",
    fn: "PR",
    category: "Data Security",
    title: "Data-leak prevention",
    description:
      "Measures against data leaks shall be implemented. Appropriate tools shall be put in place to prevent any data leakage.",
    torClauses: [],
    riskWeight: 4,
    evidence: "DLP tooling and policy; leak-monitoring evidence.",
  },
  {
    code: "PR.DS.S5",
    fn: "PR",
    category: "Data Security",
    title: "Separate dev/test from production",
    description:
      "The development and testing environment(s) shall be separated from the production environment. For development of critical software/applications, there shall be at least one non-production environment to perform rigorous testing before deploying to production.",
    torClauses: [],
    riskWeight: 3,
    evidence: "Environment separation evidence; promotion process.",
  },
  {
    code: "PR.DS.S6",
    fn: "PR",
    category: "Data Security",
    title: "Integrity mechanisms (MIIs)",
    description:
      "MIIs shall put in place integrity mechanisms to verify software, firmware, and information integrity of its critical systems and other systems connected to its critical systems.",
    torClauses: [],
    riskWeight: 3,
    evidence: "File/firmware integrity monitoring for critical systems.",
  },

  // PR.IP: Information Protection Processes and Procedures
  {
    code: "PR.IP.S1",
    fn: "PR",
    category: "Information Protection Processes & Procedures",
    title: "Baseline secure configuration",
    description:
      "A baseline configuration of IT systems shall be created and maintained incorporating security principles (e.g. concept of least functionality).",
    torClauses: [],
    riskWeight: 4,
    evidence: "Hardening baselines/benchmarks; configuration compliance.",
  },
  {
    code: "PR.IP.S2",
    fn: "PR",
    category: "Information Protection Processes & Procedures",
    title: "System Development Life Cycle",
    description:
      "A System Development Life Cycle to manage systems shall be implemented.",
    torClauses: [],
    riskWeight: 3,
    evidence: "Documented secure SDLC.",
  },
  {
    code: "PR.IP.S3",
    fn: "PR",
    category: "Information Protection Processes & Procedures",
    title: "Configuration & change management",
    description:
      "REs shall put in place processes for configuration change control as well as change management.",
    torClauses: [],
    riskWeight: 3,
    evidence: "Change-management process; change records/approvals.",
  },
  {
    code: "PR.IP.S4",
    fn: "PR",
    category: "Information Protection Processes & Procedures",
    title: "Scan critical software for malicious code",
    description:
      "REs shall thoroughly scan critical software/ applications to ensure that no malicious code is present.",
    torClauses: [],
    riskWeight: 4,
    evidence: "Malware/SAST scan reports for critical software.",
  },
  {
    code: "PR.IP.S5",
    fn: "PR",
    category: "Information Protection Processes & Procedures",
    title: "Undertaking for third-party source code",
    description:
      "If the source code of software/ application is not owned by the REs, the REs shall obtain an undertaking/ certificate from the third-party service providers stating that their software/ application is free of known vulnerabilities, malwares, malicious/ fraudulent code and any covert channels.",
    torClauses: [],
    riskWeight: 3,
    evidence: "Vendor undertakings/certificates for third-party code.",
  },
  {
    code: "PR.IP.S6",
    fn: "PR",
    category: "Information Protection Processes & Procedures",
    title: "Secure testing & certification",
    description:
      "Testing/ certification of software/ applications shall broadly address objectives such as product/ version/ module functions only as intended, secure design/coding practices, and addresses known flaws/threats due to insecure coding.",
    torClauses: [],
    riskWeight: 3,
    evidence: "Application security test reports; secure-coding evidence.",
  },
  {
    code: "PR.IP.S7",
    fn: "PR",
    category: "Information Protection Processes & Procedures",
    title: "Backup & recovery plan documented",
    description:
      "REs shall document backup and recovery plan of data to ensure that there is no data loss.",
    torClauses: [],
    riskWeight: 4,
    evidence: "Documented backup/recovery plan (RPO/RTO).",
  },
  {
    code: "PR.IP.S8",
    fn: "PR",
    category: "Information Protection Processes & Procedures",
    title: "Backups implemented & restore-tested",
    description:
      "REs shall implement, test, and maintain data backups. Further, drills for restoration of backup data shall be conducted on a periodic basis.",
    torClauses: [],
    riskWeight: 5,
    evidence: "Backup logs; periodic restoration-drill records.",
  },
  {
    code: "PR.IP.S9",
    fn: "PR",
    category: "Information Protection Processes & Procedures",
    title: "Physical operating environment policy",
    description:
      "Policies and regulations regarding the physical operating environment for REs' assets shall be defined and adhered to.",
    torClauses: [],
    riskWeight: 2,
    evidence: "Physical environment policy; facility controls.",
  },
  {
    code: "PR.IP.S10",
    fn: "PR",
    category: "Information Protection Processes & Procedures",
    title: "Protective-tech effectiveness measured",
    description:
      "Effectiveness of protective technologies shall be measured on a regular basis in line with the SLAs.",
    torClauses: [],
    riskWeight: 2,
    evidence: "Protective-tech effectiveness metrics vs. SLAs.",
  },
  {
    code: "PR.IP.S11",
    fn: "PR",
    category: "Information Protection Processes & Procedures",
    title: "Response & recovery plans tested",
    description:
      "Response plans (incident response and business continuity) and recovery plans (incident recovery and disaster recovery) shall be put in place and regularly tested and updated.",
    torClauses: [],
    riskWeight: 4,
    evidence: "IR/BCP/DR plans; test and update records.",
  },
  {
    code: "PR.IP.S12",
    fn: "PR",
    category: "Information Protection Processes & Procedures",
    title: "Vulnerability management plan",
    description:
      "A vulnerability management plan shall be developed and implemented.",
    torClauses: [],
    riskWeight: 4,
    evidence: "Vulnerability management plan; remediation SLAs.",
  },
  {
    code: "PR.IP.S13",
    fn: "PR",
    category: "Information Protection Processes & Procedures",
    title: "Cloud framework compliance",
    description:
      "For applicable cloud instances of REs, SEBI circular 'Framework for Adoption of Cloud Services by SEBI Regulated Entities (REs)' shall be complied with.",
    torClauses: [],
    riskWeight: 3,
    evidence: "Cloud-adoption framework compliance evidence.",
  },
  {
    code: "PR.IP.S14",
    fn: "PR",
    category: "Information Protection Processes & Procedures",
    title: "CERT-In empanelled external/cyber audit",
    description:
      "Only CERT-In empanelled IS auditing organizations shall be onboarded for external audit (including cyber audit) of REs to audit the implementation of standards and mandatory guidelines (as applicable) mentioned in this framework.",
    torClauses: [],
    riskWeight: 4,
    evidence: "CERT-In empanelled auditor engagement; audit reports.",
  },
  {
    code: "PR.IP.S15",
    fn: "PR",
    category: "Information Protection Processes & Procedures",
    title: "Application security & functional audit",
    description:
      "All software services in the form of SaaS/ Hosted services, COTS, customized COTS, in-house developed software, etc. shall be certified for application security and functional audit. COTS products empanelled by stock exchanges/ depositories shall be certified for application security testing, and functional audit by STQC at the time of empanelment.",
    torClauses: [],
    riskWeight: 3,
    evidence: "Application security & functional audit certificates.",
  },
  {
    code: "PR.IP.S16",
    fn: "PR",
    category: "Information Protection Processes & Procedures",
    title: "ISO 27001 certification (MIIs/Qualified)",
    description: "MIIs and Qualified REs shall obtain ISO 27001 certification.",
    torClauses: [],
    riskWeight: 3,
    evidence: "Valid ISO/IEC 27001 certificate.",
  },
  {
    code: "PR.IP.S17",
    fn: "PR",
    category: "Information Protection Processes & Procedures",
    title: "CIS Critical Security Controls (MIIs/Qualified)",
    description:
      "MIIs and Qualified REs shall follow globally recognized standards such as CIS Critical Security Controls to enhance their cyber resilience.",
    torClauses: [],
    riskWeight: 3,
    evidence: "CIS Controls implementation/benchmark evidence.",
  },

  // PR.MA: Maintenance
  {
    code: "PR.MA.S1",
    fn: "PR",
    category: "Maintenance",
    title: "Maintenance performed & logged",
    description:
      "Maintenance and repair of REs' assets shall be performed and logged, with approved and controlled tools.",
    torClauses: [],
    riskWeight: 2,
    evidence: "Maintenance logs; approved-tools list.",
  },
  {
    code: "PR.MA.S2",
    fn: "PR",
    category: "Maintenance",
    title: "Controlled remote maintenance",
    description:
      "Remote maintenance of REs' assets shall be approved, logged, and performed in a manner that prevents unauthorized access.",
    torClauses: [],
    riskWeight: 3,
    evidence: "Remote-maintenance approvals and session logs.",
  },
  {
    code: "PR.MA.S3",
    fn: "PR",
    category: "Maintenance",
    title: "Patch management",
    description:
      "Patches shall be identified and categorized based on their severity. Critical patches shall be implemented at the earliest. Patches shall be tested in non-production environment before applying to DC and DR.",
    torClauses: [],
    riskWeight: 4,
    evidence: "Patch-management policy; patch-compliance reports.",
  },

  // ── Detect (DE) ─────────────────────────────────────────────────
  // DE.CM: Security Continuous Monitoring
  {
    code: "DE.CM.S1",
    fn: "DE",
    category: "Security Continuous Monitoring",
    title: "24x7x365 SOC coverage",
    description:
      "The SOC shall cover (including but not limited to) network, endpoints, physical environment, personnel activities, malicious code, unauthorized mobile code, activities of third-party service providers, and monitoring of unauthorized personnel, devices, connections and software. The SOC shall be up and running 24×7×365 to monitor, prevent, predict, detect, investigate, and respond to cyber threats.",
    torClauses: [],
    riskWeight: 5,
    evidence: "SOC coverage scope; 24x7 staffing roster; SIEM dashboards.",
  },
  {
    code: "DE.CM.S2",
    fn: "DE",
    category: "Security Continuous Monitoring",
    title: "Continuous monitoring for anomalies",
    description:
      "Appropriate continuous security monitoring mechanisms shall be established in SOC for the timely detection of anomalous or malicious activities.",
    torClauses: [],
    riskWeight: 4,
    evidence: "Detection use-cases/correlation rules; alerting evidence.",
  },
  {
    code: "DE.CM.S3",
    fn: "DE",
    category: "Security Continuous Monitoring",
    title: "Anomalies monitored & investigated in time",
    description:
      "All anomalies and alerts generated shall be properly monitored and investigated within stipulated time.",
    torClauses: [],
    riskWeight: 3,
    evidence: "Alert triage SLAs; investigation records.",
  },
  {
    code: "DE.CM.S4",
    fn: "DE",
    category: "Security Continuous Monitoring",
    title: "Capacity utilization monitored",
    description:
      "Capacity utilization shall be monitored for all the critical systems in the organization.",
    torClauses: [],
    riskWeight: 2,
    evidence: "Capacity/utilization monitoring for critical systems.",
  },
  {
    code: "DE.CM.S5",
    fn: "DE",
    category: "Security Continuous Monitoring",
    title: "Audits & VAPT detect vulnerabilities",
    description:
      "Cybersecurity audit, configuration audit, implementation audit, change management audit, and VAPT shall be conducted to detect vulnerabilities in IT environment.",
    torClauses: [],
    riskWeight: 4,
    evidence: "Audit & VAPT reports with findings and closure.",
  },

  // DE.DP: Detection Process
  {
    code: "DE.DP.S1",
    fn: "DE",
    category: "Detection Process",
    title: "Detection roles defined",
    description:
      "Roles and responsibilities for detection are defined to ensure accountability.",
    torClauses: [],
    riskWeight: 2,
    evidence: "Detection RACI; SOC role definitions.",
  },
  {
    code: "DE.DP.S2",
    fn: "DE",
    category: "Detection Process",
    title: "Detection tested via playbooks",
    description:
      "REs shall ensure that detection processes are tested by developing playbooks and use-cases.",
    torClauses: [],
    riskWeight: 3,
    evidence: "Detection playbooks/use-cases; test results.",
  },
  {
    code: "DE.DP.S3",
    fn: "DE",
    category: "Detection Process",
    title: "Event-detection communication",
    description:
      "Event detection information shall be communicated as per the regulatory requirements and organizational policies.",
    torClauses: [],
    riskWeight: 3,
    evidence: "Event-communication procedures aligned to regulation.",
  },
  {
    code: "DE.DP.S4",
    fn: "DE",
    category: "Detection Process",
    title: "Red teaming (MIIs/Qualified)",
    description:
      "MIIs and Qualified REs shall conduct goal-based adversarial simulation red teaming exercise on a periodic basis to identify potential weaknesses within the organization's cyber defense.",
    torClauses: [],
    riskWeight: 4,
    evidence: "Red-team exercise reports; remediation tracking.",
  },
  {
    code: "DE.DP.S5",
    fn: "DE",
    category: "Detection Process",
    title: "Threat hunting & compromise assessment",
    description:
      "REs shall conduct threat hunting and compromise assessment on a regular basis.",
    torClauses: [],
    riskWeight: 3,
    evidence: "Threat-hunting/compromise-assessment reports.",
  },

  // ── Respond (RS) ────────────────────────────────────────────────
  // RS.MA: Incident Management
  {
    code: "RS.MA.S1",
    fn: "RS",
    category: "Incident Management",
    title: "CCMP with scenario-based SOPs",
    description:
      "A comprehensive CCMP shall be documented with scenario-based SOP. Incident response management plan shall be a part of CCMP; response plan and execution of required SOP shall be triggered as soon as an incident occurs.",
    torClauses: [],
    riskWeight: 4,
    evidence: "Cyber Crisis Management Plan; incident-response SOPs.",
  },
  {
    code: "RS.MA.S2",
    fn: "RS",
    category: "Incident Management",
    title: "Timely & appropriate response ability",
    description:
      "REs shall optimize their ability to respond in a timely and appropriate manner to adverse conditions, stresses, attacks, or indicators of these, to maintain business operations, limit consequences, and avoid destabilization.",
    torClauses: [],
    riskWeight: 4,
    evidence: "Response capability evidence; tabletop exercises.",
  },
  {
    code: "RS.MA.S3",
    fn: "RS",
    category: "Incident Management",
    title: "Board-approved contingency & recovery plans",
    description:
      "REs shall prepare contingency plans, COOP, training, exercises, and incident response and recovery plans for their systems and infrastructure and get them approved from their respective Board/ Partners/ Proprietor.",
    torClauses: [],
    riskWeight: 3,
    evidence: "Board-approved contingency/COOP/IR/recovery plans.",
  },
  {
    code: "RS.MA.S4",
    fn: "RS",
    category: "Incident Management",
    title: "Incidents contained & mitigated",
    description:
      "Cybersecurity incidents shall be contained and mitigated. Further, newly identified vulnerabilities shall be mitigated or documented as accepted risks.",
    torClauses: [],
    riskWeight: 4,
    evidence: "Incident containment records; accepted-risk register.",
  },
  {
    code: "RS.MA.S5",
    fn: "RS",
    category: "Incident Management",
    title: "Onboard to CSK & CERT-In initiatives",
    description:
      "MIIs and Qualified REs shall get onboarded to CSK (Cyber Swachhta Kendra) and other CERT-In initiatives as notified from time to time.",
    torClauses: [],
    riskWeight: 2,
    evidence: "CSK onboarding; CERT-In initiative participation.",
  },

  // RS.CO: Incident Response Reporting and Communication
  {
    code: "RS.CO.S1",
    fn: "RS",
    category: "Incident Response Reporting & Communication",
    title: "Incident-response SOP with roles",
    description:
      "An SOP, documenting the roles and responsibilities of REs' personnel (with respect to cybersecurity incident response), shall be prepared and implemented.",
    torClauses: [],
    riskWeight: 3,
    evidence: "Incident-response SOP with defined roles.",
  },
  {
    code: "RS.CO.S2",
    fn: "RS",
    category: "Incident Response Reporting & Communication",
    title: "Report incidents to SEBI/CERT-In/NCIIPC",
    description:
      "Any cybersecurity incident falling under CERT-In Cybersecurity directions shall be notified to SEBI, CERT-In, and NCIIPC (as applicable) within a stipulated time. Any/ all other cybersecurity incidents shall be reported to SEBI, CERT-In and NCIIPC (as applicable) as per guidelines.",
    torClauses: [],
    riskWeight: 5,
    evidence:
      "Incident-reporting records to SEBI/CERT-In/NCIIPC with timestamps.",
  },
  {
    code: "RS.CO.S3",
    fn: "RS",
    category: "Incident Response Reporting & Communication",
    title: "Coordinate with stakeholders per CCMP",
    description:
      "In the event of a cybersecurity incident, REs shall coordinate with stakeholders as per their CCMP.",
    torClauses: [],
    riskWeight: 3,
    evidence: "Stakeholder coordination records during incidents.",
  },

  // RS.AN: Incident Analysis
  {
    code: "RS.AN.S1",
    fn: "RS",
    category: "Incident Analysis",
    title: "Receive & analyze disclosed vulnerabilities",
    description:
      "Processes shall be established to receive, analyze and respond to vulnerabilities/ incidents disclosed to the RE from internal and external sources (e.g. internal testing, security bulletins, or security researchers).",
    torClauses: [],
    riskWeight: 3,
    evidence: "Vulnerability-disclosure intake process; triage records.",
  },
  {
    code: "RS.AN.S2",
    fn: "RS",
    category: "Incident Analysis",
    title: "Incidents categorized per CCMP",
    description:
      "Cybersecurity incidents shall be categorized in-line with categorization given in RE's CCMP.",
    torClauses: [],
    riskWeight: 3,
    evidence: "Incident categorization records aligned to CCMP.",
  },
  {
    code: "RS.AN.S3",
    fn: "RS",
    category: "Incident Analysis",
    title: "Forensic investigation & root cause",
    description:
      "Detailed investigation of cybersecurity incidents, and alerts as well as forensic analysis (as appropriate) shall be done to identify the root-cause of the incident, the modus operandi and lateral movement of the threat actor (if any), and to prevent reoccurrence of similar incidents.",
    torClauses: [],
    riskWeight: 4,
    evidence: "Forensic analysis reports; RCA documents.",
  },
  {
    code: "RS.AN.S4",
    fn: "RS",
    category: "Incident Analysis",
    title: "RCA to find gaps & enhance posture",
    description:
      "RCA shall be done to determine the gaps in terms of people, processes, and technology that led to the incident, and to further enhance the RE's security posture to prevent/ mitigate similar cybersecurity incidents in the future.",
    torClauses: [],
    riskWeight: 3,
    evidence: "RCA with people/process/technology gap analysis.",
  },
  {
    code: "RS.AN.S5",
    fn: "RS",
    category: "Incident Analysis",
    title: "Impact analysis per Annexure-O",
    description:
      "Impact analysis of the incident shall be mandatorily conducted by the REs. Further, RCA and forensics analysis (as appropriate) shall be performed as per the 'Classification and Handling of Cybersecurity Incidents' SOP attached at Annexure-O.",
    torClauses: [],
    riskWeight: 3,
    evidence: "Impact-analysis records; Annexure-O SOP adherence.",
  },

  // RS.IM: Improvements
  {
    code: "RS.IM.S1",
    fn: "RS",
    category: "Improvements",
    title: "Lessons learned into IR plans",
    description:
      "Lessons learned from incident handling activities shall be incorporated into incident response plans, training, and testing, and resulting changes shall be implemented accordingly.",
    torClauses: [],
    riskWeight: 3,
    evidence: "Post-incident lessons-learned; updated IR plans.",
  },
  {
    code: "RS.IM.S2",
    fn: "RS",
    category: "Improvements",
    title: "Response-plan changes communicated",
    description:
      "Changes to the response plan shall be communicated to RE's designated key personnel.",
    torClauses: [],
    riskWeight: 2,
    evidence: "Communication records of IR-plan changes.",
  },

  // ── Recover (RC) ────────────────────────────────────────────────
  // RC.RP: Incident Recovery Plan Execution
  {
    code: "RC.RP.S1",
    fn: "RC",
    category: "Incident Recovery Plan Execution",
    title: "Cyber-scenario-based recovery plan",
    description:
      "Recovery plan of REs shall have different cyber-scenario based classifications.",
    torClauses: [],
    riskWeight: 3,
    evidence: "Recovery plan with scenario classifications.",
  },
  {
    code: "RC.RP.S2",
    fn: "RC",
    category: "Incident Recovery Plan Execution",
    title: "RTO/RPO mandated in recovery",
    description:
      "RTO and RPO, as specified by SEBI, shall be mandated while executing recovery plan for the restoration of systems after a cybersecurity incident.",
    torClauses: [],
    riskWeight: 4,
    evidence: "Defined RTO/RPO; recovery-execution evidence meeting targets.",
  },
  {
    code: "RC.RP.S3",
    fn: "RC",
    category: "Incident Recovery Plan Execution",
    title: "Periodic recovery drills",
    description:
      "REs shall periodically conduct drills for testing different recovery scenarios.",
    torClauses: [],
    riskWeight: 3,
    evidence: "Recovery-drill schedule and results.",
  },
  {
    code: "RC.RP.S4",
    fn: "RC",
    category: "Incident Recovery Plan Execution",
    title: "Backup & recovery plan (no data loss)",
    description:
      "Backup and recovery plan of data shall be documented to ensure that there is no data loss.",
    torClauses: [],
    riskWeight: 4,
    evidence: "Backup/recovery plan; restoration evidence.",
  },

  // RC.CO: Incident Recovery Communication
  {
    code: "RC.CO.S1",
    fn: "RC",
    category: "Incident Recovery Communication",
    title: "PR management in recovery",
    description:
      "Public relations management as defined in the recovery plan shall be undertaken in the event of a cybersecurity incident.",
    torClauses: [],
    riskWeight: 2,
    evidence: "PR/communications plan within recovery plan.",
  },
  {
    code: "RC.CO.S2",
    fn: "RC",
    category: "Incident Recovery Communication",
    title: "Communicate recovery to stakeholders",
    description:
      "REs shall communicate recovery activities to internal and external stakeholders as well as executive and management teams.",
    torClauses: [],
    riskWeight: 2,
    evidence: "Recovery-communication records.",
  },
  {
    code: "RC.CO.S3",
    fn: "RC",
    category: "Incident Recovery Communication",
    title: "Inform actions taken during recovery",
    description:
      "REs shall inform actions taken during recovery process to all related stakeholders.",
    torClauses: [],
    riskWeight: 2,
    evidence: "Stakeholder notifications of recovery actions.",
  },

  // RC.IM: Improvements
  {
    code: "RC.IM.S1",
    fn: "RC",
    category: "Improvements",
    title: "Recovery plans updated from lessons",
    description:
      "Recovery plans shall be updated and improved to incorporate lessons learned from cybersecurity incidents.",
    torClauses: [],
    riskWeight: 2,
    evidence: "Updated recovery plans post-incident.",
  },
  {
    code: "RC.IM.S2",
    fn: "RC",
    category: "Improvements",
    title: "Capabilities upgraded via drills",
    description:
      "REs cyber resilience capabilities shall be upgraded through periodic drills to ensure safe and timely restoration of critical operations.",
    torClauses: [],
    riskWeight: 3,
    evidence: "Drill-driven capability improvement records.",
  },

  // ── Evolve (EV) ─────────────────────────────────────────────────
  // EV.ST: Strategies
  {
    code: "EV.ST.S1",
    fn: "EV",
    category: "Strategies",
    title: "Anticipate new attack vectors",
    description:
      "REs shall formulate strategies to anticipate new attack vectors by removing or applying new controls to compensate for identified vulnerabilities or weaknesses, reducing or manipulating attack surfaces, and proactively orienting controls, practices, and capabilities to prospective, emerging, or potential threats.",
    torClauses: [],
    riskWeight: 3,
    evidence:
      "Threat-anticipation strategy; attack-surface reduction evidence.",
  },
  {
    code: "EV.ST.S2",
    fn: "EV",
    category: "Strategies",
    title: "Heterogeneity to limit common-mode failure",
    description:
      "REs shall demonstrate heterogeneity to minimize common mode failures, particularly threat events exploiting common vulnerabilities.",
    torClauses: [],
    riskWeight: 2,
    evidence: "Architecture heterogeneity / diversity evidence.",
  },
  {
    code: "EV.ST.S3",
    fn: "EV",
    category: "Strategies",
    title: "Post-incident adaptation",
    description:
      "REs shall confirm post-incident modification of business functions and supporting processes to handle adversity and address environmental changes more effectively. Learning from incidents shall be incorporated to improve and evolve their cyber resilience posture.",
    torClauses: [],
    riskWeight: 3,
    evidence: "Post-incident process modifications; resilience improvements.",
  },
  {
    code: "EV.ST.S4",
    fn: "EV",
    category: "Strategies",
    title: "Continuous adaptation (MIIs/Qualified)",
    description:
      "MIIs and Qualified REs shall continuously adapt and evolve to counter new cybersecurity threats and challenges.",
    torClauses: [],
    riskWeight: 3,
    evidence: "Continuous-improvement programme; threat-driven changes.",
  },
  {
    code: "EV.ST.S5",
    fn: "EV",
    category: "Strategies",
    title: "Periodic posture evaluation (Mid/Small)",
    description:
      "Mid-size and Small-size REs shall periodically evaluate their cyber resilience posture.",
    torClauses: [],
    riskWeight: 2,
    evidence: "Periodic posture self-evaluation records.",
  },
];

/** All distinct CSCRF function keys present in the catalog, in canonical order. */
export const SEBI_CSCRF_FUNCTION_ORDER: SebiFunction[] = [
  "GV",
  "ID",
  "PR",
  "DE",
  "RS",
  "RC",
  "EV",
];

export const SEBI_CSCRF_STANDARD_COUNT = SEBI_CSCRF_STANDARDS.length;
