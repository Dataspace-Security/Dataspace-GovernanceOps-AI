/**
 * Legal entity details for the operating business.
 *
 * Single source of truth — the footer, the /legal page, the Organization
 * JSON-LD and invoices all read from here. Payment-gateway and merchant
 * onboarding reviews (Cashfree) require the registered legal name to be
 * publicly visible on the website, so these values must match the
 * Certificate of Incorporation / GST registration exactly.
 *
 * ⚠️ REGISTERED_ADDRESS is a placeholder — replace it with the registered
 * office address on the Certificate of Incorporation before going live.
 */

/** Registered legal name, exactly as on the Certificate of Incorporation. */
export const LEGAL_NAME = "Dataspace Security Private Limited";

/** Consumer-facing brand for the company. */
export const BRAND_NAME = "Dataspace Security";

/** Product brand operated by the company. */
export const PRODUCT_NAME = "Dataspace GovernanceOps AI";

/** Attribution line shown in the footer of every page. */
export const POWERED_BY = `Powered by ${BRAND_NAME}`;

/**
 * Registered office address.
 * TODO: replace each line with the address on the incorporation certificate.
 */
export const REGISTERED_ADDRESS = {
  line1: "Registered office address line 1",
  line2: "Registered office address line 2",
  city: "Pune",
  state: "Maharashtra",
  postalCode: "411001",
  country: "India",
} as const;

/** Registered office as a single display string. */
export const REGISTERED_ADDRESS_LINES: readonly string[] = [
  REGISTERED_ADDRESS.line1,
  REGISTERED_ADDRESS.line2,
  `${REGISTERED_ADDRESS.city}, ${REGISTERED_ADDRESS.state} ${REGISTERED_ADDRESS.postalCode}`,
  REGISTERED_ADDRESS.country,
];

/** Support contact published alongside the legal name. */
export const SUPPORT_EMAIL = "support@dataspacesecurity.com";

/** Copyright year shown in the footer. */
export const COPYRIGHT_YEAR = 2026;

/** `© 2026 Dataspace Security Private Limited. All rights reserved.` */
export const COPYRIGHT_LINE = `© ${COPYRIGHT_YEAR} ${LEGAL_NAME}.`;
