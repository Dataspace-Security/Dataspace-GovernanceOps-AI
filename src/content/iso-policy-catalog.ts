// Canonical catalog of the policies an ISO/IEC 27001:2022 ISMS is expected to
// maintain: the apex Information Security Policy (clause 5.2) plus the
// topic-specific policies that Annex A 5.1 ("Policies for information security")
// calls for. Each entry cites the Annex A control(s)/clause it supports — we
// cite the mandate, we never fabricate normative text. Titles/purposes are
// authored summaries; the documents themselves are generated (AI, company-aware)
// or authored by the organisation.

export type IsoPolicyGroup =
  | "Management system"
  | "Organizational"
  | "People"
  | "Physical"
  | "Technological";

export type IsoPolicyCatalogEntry = {
  /** Stable key — the URL/register key. */
  key: string;
  title: string;
  /** One-line authored purpose (not normative text). */
  purpose: string;
  group: IsoPolicyGroup;
  /** Annex A control codes (and clause refs) this policy supports. */
  annexRefs: string[];
  /** Authored review-cadence expectation. */
  reviewCadence: string;
};

export const ISO_POLICY_CATALOG: IsoPolicyCatalogEntry[] = [
  // ── Management system (clause 5.2) ──
  {
    key: "isms_policy",
    title: "Information Security Policy (ISMS)",
    purpose:
      "The top-management-approved apex policy setting the information security objectives and the organisation's commitment to the ISMS (clause 5.2).",
    group: "Management system",
    annexRefs: ["Clause 5.2", "A.5.1"],
    reviewCadence: "At least annually and on material change.",
  },
  // ── Organizational (Annex A 5.x) ──
  {
    key: "acceptable_use",
    title: "Acceptable Use of Information & Associated Assets",
    purpose:
      "Rules for the acceptable use and handling of information and assets by personnel and third parties.",
    group: "Organizational",
    annexRefs: ["A.5.10", "A.8.1"],
    reviewCadence: "At least annually.",
  },
  {
    key: "access_control",
    title: "Access Control Policy",
    purpose:
      "Governs identity, authentication and authorisation — least privilege, privileged access and access provisioning/review.",
    group: "Technological",
    annexRefs: [
      "A.5.15",
      "A.5.16",
      "A.5.17",
      "A.5.18",
      "A.8.2",
      "A.8.3",
      "A.8.5",
    ],
    reviewCadence: "At least annually.",
  },
  {
    key: "classification",
    title: "Information Classification & Handling Policy",
    purpose:
      "Defines the classification scheme, labelling and handling rules for information across its lifecycle.",
    group: "Organizational",
    annexRefs: ["A.5.12", "A.5.13", "A.5.10"],
    reviewCadence: "At least annually.",
  },
  {
    key: "supplier_security",
    title: "Supplier & Third-Party Security Policy",
    purpose:
      "Governs information security in supplier relationships, agreements, the ICT supply chain and cloud services.",
    group: "Organizational",
    annexRefs: ["A.5.19", "A.5.20", "A.5.21", "A.5.22", "A.5.23"],
    reviewCadence: "At least annually and on onboarding of critical suppliers.",
  },
  {
    key: "incident_management",
    title: "Information Security Incident Management Policy",
    purpose:
      "Establishes how security events are reported, assessed, responded to and learned from, including evidence handling.",
    group: "Organizational",
    annexRefs: ["A.5.24", "A.5.25", "A.5.26", "A.5.27", "A.5.28"],
    reviewCadence: "At least annually and after major incidents.",
  },
  {
    key: "business_continuity",
    title: "Continuity & ICT Readiness Policy",
    purpose:
      "Maintains information security during disruption and the ICT readiness required for business continuity.",
    group: "Organizational",
    annexRefs: ["A.5.29", "A.5.30", "A.8.14"],
    reviewCadence: "At least annually and on significant change.",
  },
  {
    key: "privacy_pii",
    title: "Privacy & PII Protection Policy",
    purpose:
      "Governs the protection of personally identifiable information and privacy obligations within the ISMS scope.",
    group: "Organizational",
    annexRefs: ["A.5.34", "A.5.31"],
    reviewCadence: "At least annually and on regulatory change.",
  },
  // ── People (Annex A 6.x) ──
  {
    key: "hr_security",
    title: "Human Resource Security Policy",
    purpose:
      "Screening, terms of employment, awareness, the disciplinary process and responsibilities on termination/change.",
    group: "People",
    annexRefs: ["A.6.1", "A.6.2", "A.6.4", "A.6.5", "A.6.6"],
    reviewCadence: "At least annually.",
  },
  {
    key: "remote_endpoint",
    title: "Remote Working & Endpoint Policy",
    purpose:
      "Security requirements for remote working and user endpoint devices, including assets off-premises.",
    group: "People",
    annexRefs: ["A.6.7", "A.8.1", "A.7.9"],
    reviewCadence: "At least annually.",
  },
  // ── Physical (Annex A 7.x) ──
  {
    key: "physical_security",
    title: "Physical & Environmental Security Policy",
    purpose:
      "Protects premises, secure areas and equipment against physical and environmental threats.",
    group: "Physical",
    annexRefs: ["A.7.1", "A.7.2", "A.7.3", "A.7.4", "A.7.8"],
    reviewCadence: "At least annually.",
  },
  {
    key: "clear_desk_screen",
    title: "Clear Desk & Clear Screen Policy",
    purpose:
      "Rules for protecting information left on desks, screens and shared spaces.",
    group: "Physical",
    annexRefs: ["A.7.7"],
    reviewCadence: "At least annually.",
  },
  // ── Technological (Annex A 8.x) ──
  {
    key: "cryptography",
    title: "Cryptography & Key Management Policy",
    purpose:
      "Governs the use of cryptography and the management of cryptographic keys through their lifecycle.",
    group: "Technological",
    annexRefs: ["A.8.24"],
    reviewCadence: "At least annually.",
  },
  {
    key: "backup",
    title: "Backup Policy",
    purpose:
      "Requirements for taking, protecting and testing backups of information, software and systems.",
    group: "Technological",
    annexRefs: ["A.8.13"],
    reviewCadence: "At least annually.",
  },
  {
    key: "vulnerability_management",
    title: "Technical Vulnerability & Change Management Policy",
    purpose:
      "Governs vulnerability identification and remediation, configuration management and change control.",
    group: "Technological",
    annexRefs: ["A.8.8", "A.8.9", "A.8.32"],
    reviewCadence: "At least annually.",
  },
  {
    key: "secure_development",
    title: "Secure Development Policy",
    purpose:
      "Security in the development lifecycle: secure coding, testing, separation of environments and outsourced development.",
    group: "Technological",
    annexRefs: ["A.8.25", "A.8.26", "A.8.27", "A.8.28", "A.8.29", "A.8.31"],
    reviewCadence: "At least annually.",
  },
  {
    key: "logging_monitoring",
    title: "Logging & Monitoring Policy",
    purpose:
      "Requirements for event logging, protection of logs, clock synchronisation and monitoring activities.",
    group: "Technological",
    annexRefs: ["A.8.15", "A.8.16", "A.8.17"],
    reviewCadence: "At least annually.",
  },
];

export const isoPolicyByKey = new Map(
  ISO_POLICY_CATALOG.map((e) => [e.key, e]),
);
