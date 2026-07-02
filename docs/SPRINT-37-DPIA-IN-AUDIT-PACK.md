# Sprint 37 — DPIAs in the Audit Pack

> **Thesis:** Sprint 36 added Data Protection Impact Assessments; Sprints 33–35
> made the **Audit Pack** the one regulator-ready artifact. Right now the pack
> doesn't know DPIAs exist. Sprint 37 closes that loop: the pack's PDF gains a
> **DPIA section** (count, approved, in-review, high/severe residual), and the
> ZIP gains the **DPIA register CSV** — so "download the audit pack" now hands a
> regulator the org's impact-assessment posture too.

**Builds on:** `getAuditPack` / `buildAuditPackPdf` (S33–34), `allRegisterCsvs`
+ the register-CSV pattern (S34), the public landing/share (S35), and the DPIA
queries `getDpiaCounts` + `summarizeDpia` (S36).

---

## What it delivers

| Change | Surface |
| ------ | ------- |
| DPIA section in the pack PDF (total · approved · in-review · high/severe residual) | `buildAuditPackPdf` |
| DPIA register CSV added to the ZIP bundle | `allRegisterCsvs` → `/api/audit-pack.zip` |
| DPIA data folded into `getAuditPack(orgId, opts)` (framework-scoped) | `lib/compliance/audit-pack.ts` |
| Pure summary count rolled into `summarizeAuditPack` open-items headline (optional) | tested |

---

## Architecture

- **`getDpiaPackSection(orgId, framework?)`** in `lib/dpia/queries.ts` (or reuse
  `getDpiaCounts` + a total) → `{ total, approved, inReview, highResidual }`.
  Framework scoping uses `DpiaLink`/framework where it makes sense; default is
  org-wide (DPIAs aren't framework-keyed like controls, so framework scoping is
  best-effort — flag as a decision).
- **`getAuditPack`** composes the DPIA section into its returned object.
- **`buildAuditPackPdf`** renders a "Data Protection Impact Assessments"
  heading + the counts (and a "—" empty state).
- **`dpiaRegisterCsv(orgId)`** added to `lib/compliance/registers.ts` (reusing
  `toCsv` + `summarizeDpia` — the same builder the standalone `/api/dpia-export`
  uses, refactored to share); `allRegisterCsvs` includes it so the ZIP carries
  `registers/dpia-register.csv`.
- The **public** pack (`/api/audit-pack/[token]`) shows the DPIA **counts** only
  — never the per-DPIA detail — consistent with the activity-trail omission.

---

## Phases & tasks

### P0 — Data

**S37-1 — DPIA pack section + shared register CSV.** Add the DPIA section to
`getAuditPack`; extract/centralise `dpiaRegisterCsv` in `registers.ts` and have
`/api/dpia-export` reuse it; add it to `allRegisterCsvs`. Unit-test the section
shape.

### P1 — Render

**S37-2 — Render DPIA in PDF + ZIP.** `buildAuditPackPdf` draws the DPIA
section; the ZIP now bundles `dpia-register.csv`. Public pack shows counts only.

### P2 — Verify

**S37-3 — Verify.** `format` · `ci` · `build` · `e2e` green. New/updated e2e:
the ZIP contains a `dpia-register.csv` entry (unzip check or content-length
sanity) and the PDF still streams; existing audit-pack tests stay green. en/hi.
Live-check.

---

## Sequencing

```
S37-1 ─► S37-2 ─► S37-3 (verify)
```

## Open decisions (flag before build)

1. **Framework scoping of DPIAs** — DPIAs aren't framework-keyed the way
   controls are. Default: the DPIA section is **org-wide** even when the pack is
   framework-scoped (the rest of the pack still scopes). Confirm, or scope DPIAs
   by linked-system/RoPA framework (more work, fuzzy).
2. **Public exposure** — public packs show DPIA **counts only**, never titles or
   residual-risk per DPIA. Default: counts only.
3. **ZIP register** — add `dpia-register.csv` to the existing four. Default: yes.
4. **Open-items headline** — fold `inReview + highResidual` into the pack's
   `openItems` headline, or keep it as its own section line. Default: **own
   section line** (don't double-count against the existing governance gaps).

_Status: **shipped** with all four defaults (DPIA section org-wide · public =
counts only · dpia-register.csv added to the ZIP · own section line, not folded
into openItems)._

- **Data:** `getDpiaPackSection(orgId)` → `{ total, approved, inReview, highResidual }`, folded into `getAuditPack`. `dpiaRegisterCsv` centralised in `registers.ts` (reuses `toCsv` + `summarizeDpia`); `/api/dpia-export` now reuses it; `allRegisterCsvs` includes it so the ZIP carries `registers/dpia-register.csv`.
- **Render:** `buildAuditPackPdf` draws a "Data Protection Impact Assessments" section (counts + empty state); public pack shows counts only.
- **Verified:** prettier · eslint · tsc · **234 unit tests** · build green · **39 e2e (2 new)** green — ZIP carries `dpia-register.csv`, PDF still streams; dev server healthy.
