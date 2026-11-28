import { randomBytes } from "node:crypto";

/**
 * Option B — franchise self-serve enablement. A provisioned franchise sub-tenant
 * is entitled to the (global) DPDP control library + checklist via its plan, but
 * needs a login before anyone can run it. We mint a first ADMIN user for the
 * franchise org with a one-time temporary password the brand DPO passes on
 * out-of-band (no email service is wired). The franchise admin then self-serves
 * the assessment; HQ keeps read-only oversight.
 */

/** Policy-compliant temporary password (AUTHZ-09). */
export function generateTempPassword(): string {
  return randomBytes(9).toString("base64url") + "A1!";
}
