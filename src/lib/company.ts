/**
 * Legal entity details for the operating business.
 *
 * Single source of truth — the footer, the /legal page, the Organization
 * JSON-LD and invoices all read from here. Payment-gateway and merchant
 * onboarding reviews (Cashfree) require the registered legal name to be
 * publicly visible on the website, so these values must match the
 * Certificate of Incorporation / GST registration exactly.
 *
 * Address, email and certifications match dataspacesecurity.com. Confirm
 * REGISTERED_ADDRESS against the Certificate of Incorporation before going
 * live (the website lists this as the company's only office).
 */

/** Registered legal name, exactly as on the Certificate of Incorporation. */
export const LEGAL_NAME = "Dataspace Security Private Limited";

/** Consumer-facing brand for the company. */
export const BRAND_NAME = "Dataspace Security";

/** Product brand operated by the company. */
export const PRODUCT_NAME = "Dataspace GovernanceOps AI";

/** Attribution line shown in the footer of every page. */
export const POWERED_BY = `Powered by ${BRAND_NAME}`;

/** Registered / head office address (Kolkata). */
export const REGISTERED_ADDRESS = {
  line1: "Unit-701A, 7th Floor, Tower-II, PS Srijan Corporate Park",
  line2: "Salt Lake Sector-V",
  city: "Kolkata",
  state: "West Bengal",
  postalCode: "700091",
  country: "India",
} as const;

/** Street part of the address, for schema.org PostalAddress. */
export const STREET_ADDRESS = `${REGISTERED_ADDRESS.line1}, ${REGISTERED_ADDRESS.line2}`;

/** Google Maps search link for the office. */
export const MAPS_URL =
  "https://www.google.com/maps/search/?api=1&query=PS+Srijan+Corporate+Park+Tower+II+Salt+Lake+Sector+V+Kolkata+700091";

/** Registered office as a single display string. */
export const REGISTERED_ADDRESS_LINES: readonly string[] = [
  REGISTERED_ADDRESS.line1,
  REGISTERED_ADDRESS.line2,
  `${REGISTERED_ADDRESS.city}, ${REGISTERED_ADDRESS.state} ${REGISTERED_ADDRESS.postalCode}`,
  REGISTERED_ADDRESS.country,
];

/** Company website. */
export const COMPANY_URL = "https://dataspacesecurity.com";

/** General, sales and support contact (as published on dataspacesecurity.com). */
export const SUPPORT_EMAIL = "info@dataspacesecurity.com";

/** Vulnerability disclosure inbox (dataspacesecurity.com/trust#disclosure). */
export const SECURITY_EMAIL = "audit@dataspacesecurity.com";

/** Independently audited management-system certifications of the company. */
export const CERTIFICATIONS = ["ISO/IEC 27001:2022", "ISO 9001"] as const;

/** Track record, as stated on dataspacesecurity.com. */
export const YEARS_EXPERIENCE = "12+";
export const ORGANIZATIONS_SERVED = "6,000+";

/** Published reply time for enquiries. */
export const RESPONSE_TIME = "within one business day";

/** Copyright year shown in the footer. */
export const COPYRIGHT_YEAR = 2026;

/** `© 2026 Dataspace Security Private Limited. All rights reserved.` */
export const COPYRIGHT_LINE = `© ${COPYRIGHT_YEAR} ${LEGAL_NAME}.`;
