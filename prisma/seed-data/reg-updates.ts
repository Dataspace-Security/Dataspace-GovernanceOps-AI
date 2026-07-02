// Regulatory Watch feed (premium). Each update is published by a regulator/source
// and tagged to the universal controls it impacts (by code), so the platform can
// tell an org "N of your controls are affected — re-assess". Dates are fixed
// (seed must be deterministic). `status` is the admin-side triage state.

export type RegUpdateDef = {
  source: "dpdp" | "rbi" | "sebi" | "certin" | "iso" | "pci";
  frameworkKey: string; // Framework.key the update belongs to
  title: string;
  summary: string;
  publishedAt: string; // ISO date
  status: "new" | "reviewed" | "actioned";
  impactedControlCodes: string[];
};

export const REG_UPDATES: RegUpdateDef[] = [
  {
    source: "dpdp",
    frameworkKey: "dpdp",
    title: "DPDP Rules, 2025 — consent & notice obligations notified",
    summary:
      "The Government notified operative DPDP Rules covering the form of notice, itemised consent and Consent Manager registration. Data Fiduciaries must align notice and consent flows to the prescribed particulars.",
    publishedAt: "2026-03-18",
    status: "new",
    impactedControlCodes: ["UC-GOV-01", "UC-CON-01", "UC-CON-02", "UC-CON-03"],
  },
  {
    source: "dpdp",
    frameworkKey: "dpdp",
    title: "Draft rules on verifiable parental consent for children's data",
    summary:
      "Draft rules detail mechanisms for verifiable parental consent and the bar on tracking/behavioural monitoring and targeted advertising directed at children.",
    publishedAt: "2026-02-02",
    status: "new",
    impactedControlCodes: ["UC-CON-04", "UC-GOV-02"],
  },
  {
    source: "certin",
    frameworkKey: "dpdp",
    title: "CERT-In: 6-hour incident reporting timeline reaffirmed",
    summary:
      "CERT-In reiterated the six-hour reporting window for cyber incidents and expanded the indicative list of reportable events, tightening breach detection and notification expectations.",
    publishedAt: "2026-01-15",
    status: "reviewed",
    impactedControlCodes: ["UC-SEC-03", "UC-SEC-04"],
  },
  {
    source: "rbi",
    frameworkKey: "dpdp",
    title: "RBI: data localisation & outsourcing controls for REs",
    summary:
      "RBI guidance reinforces storage of payment/customer data in India and stronger due-diligence over outsourced processors and cross-border flows for regulated entities.",
    publishedAt: "2025-12-04",
    status: "reviewed",
    impactedControlCodes: ["UC-XBR-01", "UC-TPM-01", "UC-TPM-02"],
  },
];
