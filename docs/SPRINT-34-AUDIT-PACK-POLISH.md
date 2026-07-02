# Sprint 34 — Audit Pack Polish

> **Thesis:** Sprint 33 shipped the one-click **DPDP Audit Pack** — a single
> regulator-ready PDF. Sprint 34 makes it _audit-engagement grade_: the four
> things a real auditor or the Data Protection Board actually asks for once they
> have the pack in hand —
>
> 1. **the raw registers too** (PDF + per-console CSVs in one ZIP),
> 2. **scoped to the period under audit** (date-ranged activity trail),
> 3. **scoped to the framework under audit** (DPDP-only / ISO-only pack), and
> 4. **handed over without a login** (a tokenised, expiring public link).

**Builds on:** `getAuditPack` / `summarizeAuditPack` + `/api/audit-pack.pdf`
(S33), the per-console CSV export routes (`dpr-export`, `incident-export`,
`consent-export`, `processor-export`), and the `TrustShare` public-share pattern
(S24).

---

## What it delivers

| Enhancement | Surface |
| ----------- | ------- |
| **ZIP bundle** — PDF + DPR/incident/consent/processor CSV registers in one download | `/api/audit-pack.zip` + button |
| **Date-ranged activity** — `?from=&to=` scopes the audit-log trail to a period (default: recent 50) | `/api/audit-pack.{pdf,zip}` + date pickers |
| **Per-framework scoping** — `?framework=dpdp` filters controls, audit readiness, evidence, scores | `/api/audit-pack.{pdf,zip}` + framework dropdown |
| **Public shareable link** — tokenised, expiring, no-login download for a regulator/auditor | `/api/audit-pack/[token].pdf` + admin share toggle |

---

## Architecture

**Refactor first (keep everything DRY + green):**

- Extract the PDF drawing from the S33 route into `buildAuditPackPdf(pack)` in
  `src/lib/compliance/audit-pack.ts` so both `.pdf` and `.zip` routes render the
  same document.
- Extend `getAuditPack(orgId, opts?)` with
  `{ framework?: string; from?: Date; to?: Date }`:
  - `framework` → filter `getControlsBoard(orgId, framework)` (already supports
    it), the audit-readiness rows, the dashboard framework scores, and
    evidence-by-category (by the control's framework mapping).
  - `from`/`to` → bound the `AuditLog` activity query (else recent 50).
  - Pure filtering helpers (`scopeAuditPack`) get unit tests.
- Extract the four register CSV builders into
  `src/lib/compliance/registers.ts` (`dsrRegisterCsv`, `incidentRegisterCsv`,
  `consentRegisterCsv`, `processorRegisterCsv`) and refactor the existing export
  routes to call them — single source of truth for the ZIP.

**New dependency:** `jszip` (pure-JS, no native build) for `/api/audit-pack.zip`.

**New model:** `AuditPackShare { id, orgId @unique, token @unique, enabled,
framework String?, expiresAt DateTime?, createdAt }` via `prisma db push` (no
migration, per project convention). Mirrors `TrustShare`.

---

## Phases & tasks

### P0 — Refactor / data layer

**S34-1 — Extract `buildAuditPackPdf` + extend `getAuditPack(orgId, opts)`.**
Pull PDF drawing into a reusable builder; add `{framework, from, to}` scoping
with pure `scopeAuditPack` helpers + vitest tests. `/api/audit-pack.pdf` reads
`?framework`, `?from`, `?to`.

**S34-2 — Extract register CSV builders.**
`src/lib/compliance/registers.ts` with the four CSV builders; refactor
`dpr-export` / `incident-export` / `consent-export` / `processor-export` routes
to use them. Tests on a builder's escaping/headers.

### P1 — Features

**S34-3 — ZIP bundle.** Add `jszip`; `/api/audit-pack.zip` (governance-gated,
audited) bundling the PDF + four CSVs; "Download ZIP" action alongside the PDF
button on Audit Readiness + Trust Center.

**S34-4 — Date-range + framework controls (UI).** A small admin control on
Audit Readiness — framework dropdown + from/to date inputs — that points the
PDF/ZIP buttons at the right query string. en/hi labels.

**S34-5 — Public shareable link.** `AuditPackShare` model + db push; admin share
API (`/api/audit-pack-share`, enable/disable/expiry/framework, audited); public
`/api/audit-pack/[token].pdf` (no auth, checks `enabled` + `expiresAt`, scopes to
`share.framework`, audited as `audit-pack.public-export`); admin toggle UI on
Audit Readiness.

### P2 — Verify

**S34-6 — Verify.** `format` · `ci` · `build` · `e2e` green. New e2e:
ZIP returns `application/zip`; `?framework=dpdp` returns a PDF; a valid public
token downloads, a disabled/expired/unknown token 404s, and the private route
still 307s when unauthenticated. en/hi parity. Live-check.

---

## Sequencing

```
S34-1 ─┬─► S34-3 (ZIP) ─┐
       ├─► S34-4 (UI)   ├─► S34-6 (verify)
S34-2 ─┘                │
S34-5 (public link) ────┘
```

## Open decisions (flag before build)

1. **ZIP contents** — PDF + the **four** governance registers (DPR, incident,
   consent, processor). Default: all four. (Controls/evidence stay PDF-only;
   they have no standalone CSV today.)
2. **Public link default expiry** — **30 days** default, admin-overridable, with
   an explicit disable. Confirm.
3. **Public link scope** — a public pack is **framework-scopable** (e.g. share a
   DPDP-only pack) but never includes the activity trail by default (internal
   actor names/targets). Default: **omit the activity trail on public packs.**
4. **Framework options** — reuse the registered framework keys (dpdp, iso_27701,
   rbi_csf, sebi_cscrf); "All frameworks" remains the default.

_Status: **shipped.** All four enhancements built with the documented defaults._

- **Refactor:** `buildAuditPackPdf(pack)` shared by all routes; `getAuditPack(orgId, {framework, from, to, includeActivity})` with pure `scopeByFramework`/`inRange` + `parsePackParams`; four register CSV builders extracted to `lib/compliance/registers.ts` (the per-console export routes now reuse them).
- **ZIP:** `jszip` + `/api/audit-pack.zip` (PDF + DPR/incident/consent/processor CSVs).
- **Scoping:** `?framework`/`?from`/`?to` on the PDF & ZIP routes; a framework dropdown + date inputs on Audit Readiness.
- **Public link:** `AuditPackShare` model (db push) + `/api/audit-pack-share` admin API + public `/api/audit-pack/[token].pdf` (no login, `isShareActive` expiry check, framework-scoped, activity trail omitted, audited as `audit-pack.public-export`) + admin toggle UI. Default expiry 30 days.
- **Verified:** prettier · eslint · tsc · **219 unit tests** · build (135 routes incl. all four new endpoints) · **32 e2e (3 new)** green; live: protected routes 307, unknown public token 404, en/hi parity.
