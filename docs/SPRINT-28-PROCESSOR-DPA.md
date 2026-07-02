# Sprint 28 — Vendor / Processor DPA Lifecycle

> **Thesis:** under the DPDP Act **§8(2)**, a Data Fiduciary remains responsible
> for personal data even when a **Data Processor** handles it — and may only
> engage a processor under a **valid contract**. The platform already has a
> Vendor risk register (Sprint 6); Sprint 28 turns it into a **processor DPA
> lifecycle**: track the Data Processing Agreement per vendor (status, effective
> / expiry dates, document), sub-processors, flow-down obligations, and an
> expiry clock that flags missing/expiring/expired DPAs — feeding Mission
> Control like the other operational consoles.

**Builds on:** the existing `Vendor` model (`processesPII`, `dpaSigned`,
`securityAssessed`, `riskRating`) and the S25–S27 console / clock / program-
integration / export patterns. This is mostly additive lifecycle data + a
focused console.

---

## What it delivers

| Capability | Detail |
| ---------- | ------ |
| **DPA per vendor** | Status (none → drafting → sent → signed → expired), effective + expiry dates, document link, notes. |
| **Sub-processor register** | The sub-processors a processor relies on (name, purpose, location) — DPDP flow-down visibility. |
| **Flow-down checklist** | Standard DPA obligations (purpose limitation, security, breach notice, sub-processor consent, deletion-on-termination) tracked per vendor. |
| **Expiry clock** | DPAs flagged active / expiring-soon / expired / missing; expiring + missing DPAs feed Today's Priorities, Program Health and a notification. |
| **Register export** | CSV of the processor/DPA register for audits. |

---

## Architecture (additive, mirrors S25–S27)

New Prisma models:

| Model | Purpose |
| ----- | ------- |
| `VendorDpa { id, orgId, vendorId @unique, status, effectiveDate?, expiryDate?, documentUrl?, flowDowns[], notes?, updatedAt }` | the current DPA state for a vendor |
| `SubProcessor { id, vendorId, name, purpose?, location?, createdAt }` | sub-processors under a vendor |

`src/lib/processor/dpa.ts` — pure: `dpaStatus(status, expiryDate, now)` →
`missing | active | expiring_soon | expired`; `FLOW_DOWN_OBLIGATIONS` constant.
Unit-tested. (Default expiring-soon window: 30 days.)

---

## Phases & tasks

### P0 — Foundation

**S28-1 — DPA models + status/clock lib + tests.**
`VendorDpa` / `SubProcessor` models; `prisma db push`. `src/lib/processor/dpa.ts`
pure `dpaStatus` + flow-down obligation list. Vitest tests. No UI.

### P1 — Console

**S28-2 — Processor DPA console** (`/governance/processors`, governance-gated).
Vendor list with DPA status badges + risk; per-vendor panel to set DPA status /
effective+expiry dates / document link / flow-down checklist, and add/remove
sub-processors. APIs: `PATCH /api/vendor-dpa`, `POST`/`DELETE /api/sub-processor`
(Admin, audited). Linked from Governance.

### P2 — Integration & audit

**S28-3 — Program integration + export.**
Missing/expired/expiring DPAs feed `getTodaysPriorities`, `getProgramHealth`, a
Mission Control "Processor DPAs" signal, and a new `dpaExpiring` notification
type. CSV export (`/api/processor-export`) of the processor/DPA register.

### P3 — Verify

**S28-4 — Verify.** `format` · `ci` · `build` · `e2e` green. New e2e: processors
console renders; set a DPA to signed with an expiry → status badge updates; add
a sub-processor → appears. en/hi parity.

---

## Sequencing

```
S28-1 ─► S28-2 ─► S28-3 ─► S28-4 (verify)
```

Minimal valuable slice: **S28-1, S28-2, S28-4** — DPA lifecycle + console +
verify. Program integration + export (S28-3) layer on.

## Open decisions (flag before build)

1. **Placement** — dedicated `/governance/processors` console (default) vs
   extending the existing Vendor tab inside `GovernanceHub`. Default: dedicated
   (avoids refactoring the complex hub client; cross-links to it).
2. **Expiring-soon window** — 30 days (default), configurable. Confirm/override.
3. **DPA history** — keep a single current DPA per vendor (default) vs a full
   versioned DPA history. Default: single current; status reflects lifecycle.

_Status: planning artifact only. No implementation has started — build kicks off
on explicit go-ahead._
