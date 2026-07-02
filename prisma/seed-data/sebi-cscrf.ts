// SEBI Cyber Security & Cyber Resilience Framework (CSCRF) — a STANDALONE
// framework (the platform's SEBI product), entirely separate from DPDP.
//
// SEBI CSCRF is seeded as its own native control set (UniversalControl codes
// prefixed `SEBI-`, one per CSCRF standard) by `seedSebiCscrfStandalone`, and an
// RE answers it through its own dedicated /sebi workspace assessment. It does
// NOT crosswalk onto, borrow from, or otherwise touch the DPDP universal
// controls — the two frameworks are independent products with independent
// control libraries, scores and entitlements.
//
// (Historical note: an earlier design crosswalked ~14 DPDP controls onto SEBI
// for "shared evidence" via a SEBI_CSCRF_REFERENCES table. That coupling has
// been removed so SEBI CSCRF no longer appears under the DPDP framework.)

export const SEBI_CSCRF_FRAMEWORK = {
  key: "sebi_cscrf",
  name: "SEBI CSCRF",
  version: "2024 (consolidated)",
  description:
    "SEBI Cyber Security & Cyber Resilience Framework for regulated market intermediaries — a standalone, NIST-CSF-aligned framework (governance, protection, detection, response and third-party controls) answered through its own dedicated SEBI workspace.",
  planTier: "professional",
};
