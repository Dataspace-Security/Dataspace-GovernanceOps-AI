# Sprint 33 — DPDP Audit Pack

> **Thesis:** the platform now holds an organisation's entire DPDP posture across
> seven operational consoles — but a regulator, the Data Protection Board, or an
> external auditor wants **one document**, not seven screens + seven CSVs.
> Sprint 33 adds a one-click **Audit Pack**: a single regulator-ready PDF that
> bundles the whole posture — Trust Score, framework readiness, control summary,
> evidence, data-principal requests, breach register, consent posture, processor
> DPAs, and a recent activity (audit-log) trail. The capstone that makes
> everything built since S23 *defensible on demand*.

**Builds on:** every aggregator already shipped (`getGovernanceHub`,
`getTrustScoreForOrg`, `getDashboardData`, `getConsentOverview`, DPR/incident
counts, `getAuditReadiness`, `getDpaGapCount`) + the `pdf-lib` generation pattern
proven in `/api/compliance/board.pdf` + the `AuditLog` table that every console
already writes to.

---

## What it delivers

| Section of the pack | Source |
| ------------------- | ------ |
| Cover + org + generated-at + Trust Score + Program Health | trust-score / program queries |
| Framework readiness (DPDP/ISO/RBI/SEBI) + Audit Readiness % | `getDashboardData` / `getAuditReadiness` |
| Control summary (implemented / in-progress / not-started, control health) | controls board / control health |
| Evidence summary (count by category) | Evidence Hub query |
| Data Principal Requests (open / overdue / by type) | DPR counts |
| Breach & incidents (open / overdue / Board-notified) | incident counts |
| Consent posture (purposes, grant rates, re-consent due) | `getConsentOverview` |
| Processors & DPAs (count, missing/expiring) | processor queries |
| Activity trail (recent audited actions) | `AuditLog` |

Output: a single **PDF** (`pdf-lib`, matching the board report), governance-gated
and itself audited. Per-console CSV exports (already shipped) remain for raw data.

---

## Architecture

`src/lib/compliance/audit-pack.ts`:

- `getAuditPack(orgId)` → a structured object composing the existing aggregators
  (read-only; no new queries of substance, no new model).
- Pure `summarizeAuditPack(parts)` helpers where there's derivation (e.g. overall
  "audit-ready" headline) — unit-tested.

`/api/audit-pack.pdf` — renders the object to PDF with `pdf-lib` (reusing the
board.pdf layout helpers), Admin/governance-gated, writes an audit entry.

---

## Phases & tasks

### P0 — Aggregator

**S33-1 — `getAuditPack` aggregator + pure summary + tests.**
`src/lib/compliance/audit-pack.ts` composing the section data above; pure
`summarizeAuditPack` (headline readiness + counts). Vitest tests for the pure
summary. No new schema.

### P1 — PDF + entry point

**S33-2 — Audit Pack PDF route + button.**
`/api/audit-pack.pdf` (pdf-lib, governance-gated, audited) rendering all
sections. A **"Generate audit pack"** button on Audit Readiness (and Trust
Center) linking to it.

### P2 — Verify

**S33-3 — Verify.** `format` · `ci` · `build` · `e2e` green. New e2e: the audit
pack endpoint returns a `application/pdf` for an entitled admin (and 401/redirect
otherwise). en/hi parity on the button. Live-check.

---

## Sequencing

```
S33-1 ─► S33-2 ─► S33-3 (verify)
```

## Open decisions (flag before build)

1. **Format** — single **PDF** (default, matches the board report; auditor-
   friendly) vs a ZIP bundling the PDF + the per-console CSVs. Default: PDF
   (CSVs already downloadable per console).
2. **Placement** — "Generate audit pack" on **Audit Readiness** (default) + Trust
   Center. Confirm.
3. **Activity trail depth** — include the last N (e.g. 50) audited actions
   (default) vs a full date-ranged log. Default: recent N.

_Status: **shipped.** Built with the documented defaults — single PDF, placement
on Audit Readiness + Trust Center, recent 50 audited actions. `getAuditPack` +
pure `summarizeAuditPack` (3 vitest tests), `/api/audit-pack.pdf` (governance-
gated, audited as `audit-pack.export`), "Generate audit pack" buttons on both
surfaces. Verified: prettier · eslint · tsc · 200 unit tests · build (131 routes
incl. `/api/audit-pack.pdf`) · 29 e2e (2 new) green; live dev server returns a
real `%PDF-` for an entitled admin._
