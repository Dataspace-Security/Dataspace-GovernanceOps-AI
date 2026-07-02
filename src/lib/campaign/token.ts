import { randomBytes } from "crypto";

/** Opaque, unguessable per-recipient campaign token (reuses the share pattern). */
export function newCampaignToken(): string {
  return randomBytes(24).toString("hex");
}

/** Standard franchise processor self-attestation checklist (DPDP §8 flow-downs). */
export const FRANCHISE_ATTESTATION_ITEMS: { key: string; label: string }[] = [
  {
    key: "dpa_signed",
    label: "We have signed the brand's Data Processing Agreement",
  },
  {
    key: "purpose_limitation",
    label:
      "We process customer data only on the brand's documented instructions",
  },
  { key: "security", label: "We maintain reasonable security safeguards" },
  {
    key: "breach_notice",
    label: "We will notify the brand of any personal-data breach without delay",
  },
  {
    key: "deletion",
    label: "We will delete or return customer data on termination",
  },
];
