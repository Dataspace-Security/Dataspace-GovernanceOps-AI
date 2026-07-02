import type { Classification, ProfileFlags } from "./types";

/**
 * Deterministically classify the organisation's role under the DPDP Act from its
 * profile flags. Pure — no DB, no AI. Order matters: most specific first.
 */
export function classifyOrg(flags: ProfileFlags): Classification {
  if (flags.govtEntity) {
    return {
      role: "govt_entity",
      rationale:
        "Identified as a State / government entity. Processing for sovereign and statutory functions may rely on legitimate uses under s.7, with specific exemptions under s.17 — though core obligations (security, breach, purpose limitation) still apply.",
    };
  }

  if (flags.likelySDF) {
    const reasons: string[] = [];
    if (flags.healthcare) reasons.push("processing of health data");
    if (flags.processesChildren) reasons.push("processing of children's data");
    if (flags.rbiRegulated || flags.sebiRegulated)
      reasons.push("regulated financial-sector data at scale");
    if (flags.crossBorder) reasons.push("cross-border data flows");
    const because = reasons.length
      ? ` (factors: ${reasons.join(", ")})`
      : " (high volume / sensitivity of personal data)";
    return {
      role: "significant_data_fiduciary",
      rationale:
        `Likely to be notified as a Significant Data Fiduciary under s.10${because}. ` +
        "Additional obligations apply: an India-based DPO accountable to the Board, an independent data auditor, periodic DPIAs and audits.",
    };
  }

  if (
    flags.usesProcessors &&
    flags.customerType === "B2B" &&
    !flags.processesEmployees
  ) {
    return {
      role: "data_processor",
      rationale:
        "Appears to process personal data on behalf of other Data Fiduciaries (B2B, processor-led). Obligations flow primarily through the s.8(2) processing contract; the engaging Fiduciary remains accountable, but security safeguards still apply.",
    };
  }

  return {
    role: "data_fiduciary",
    rationale:
      "Determines the purpose and means of processing personal data, so is a Data Fiduciary under the DPDP Act. The full set of Data Fiduciary obligations (notice, consent, security, breach notification, rights, retention) applies.",
  };
}
