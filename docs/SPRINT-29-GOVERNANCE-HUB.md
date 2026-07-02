# Sprint 29 — Unified Governance Hub Landing

> **Thesis:** Sprints 25–28 added five operational consoles (DPR, Incidents,
> Consent, Processors, plus Monitoring & Evidence from S23) — but they're
> reached today via a row of header buttons on `/governance`, with no at-a-glance
> status. Sprint 29 gives the operational program a **coherent front door**: a
> hub landing that shows each module's live status (open items, overdue clocks,
> gaps) on a card, plus a single **DPDP operational-readiness** rollup. No new
> data — it composes the count functions every prior sprint already exposed.

**Builds on:** `getDsrCounts`, `getIncidentCounts`, `getConsentGapCount`,
`getDpaGapCount`, `getControlHealth`, `getRegWatchAlert` — all already shipped.
Pure aggregation + a UI consolidation. Lightest sprint of the series.

---

## What it delivers

| Capability | Detail |
| ---------- | ------ |
| **Hub landing** | `/governance` becomes a module grid: Monitoring · Evidence · Data Principal Requests · Breach & Incidents · Consent · Processors & DPAs · Regulatory Watch — each a card with a live status badge + key metric, linking to its console. |
| **Operational readiness** | A single rollup (🟢/🟡/🔴 + a count of items needing attention across all modules) at the top of the hub — the "is my DPDP program under control?" answer. |
| **Workspace preserved** | The existing vendor/system/RoPA/data-flow workspace moves to a "Workspace" section/tab below the hub (no functionality lost). |
| **Cross-links** | Mission Control's Program Health links into the hub; the hub readiness mirrors Program Health. |

---

## Architecture (pure aggregation)

`src/lib/governance/hub.ts`:

- `getGovernanceHub(orgId)` → array of module statuses `{ key, label, href, state: ok|attention|critical, metric }` composed from the existing count helpers, plus an overall `{ state, attentionCount }`.
- `summarizeHub(modules)` — **pure** function that derives the overall readiness state + attention count from the module list. Unit-tested (the DB calls stay in `getGovernanceHub`; the rollup logic is pure).

No new Prisma models, no migration.

---

## Phases & tasks

### P0 — Aggregator

**S29-1 — Governance hub aggregator + tests.**
`src/lib/governance/hub.ts`: `getGovernanceHub(orgId)` composing the existing
module counts into status cards; pure `summarizeHub(modules)` → overall state +
attention count. Vitest tests for `summarizeHub` (all-clear → ok; any attention →
attention; any critical/overdue → critical).

### P1 — Hub landing

**S29-2 — Governance hub landing UI.**
Rework `/governance` into: an **operational-readiness** summary tile (🟢/🟡/🔴 +
"N items need attention") + a **module card grid** (one card per console with
status badge + key metric, linking through). Keep the existing
vendor/system/RoPA workspace under a clearly-labelled section below. en/hi keys.

### P2 — Verify

**S29-3 — Verify.** `format` · `ci` · `build` · `e2e` green. New e2e: governance
hub renders the readiness tile + module cards; each card links to its console.
en/hi parity. Live-check.

---

## Sequencing

```
S29-1 ─► S29-2 ─► S29-3 (verify)
```

## Open decisions (flag before build)

1. **Landing layout** — make the **module grid the primary `/governance` view**
   with the vendor/system workspace below (default), vs keep the workspace
   primary and add the hub as a top strip. Default: grid primary.
2. **Hub scope** — operational consoles only (default), vs also surface
   assessment/controls/audit-readiness cards on the same hub. Default:
   operational only (Controls Center already owns the assessment surface).

_Status: planning artifact only. No implementation has started — build kicks off
on explicit go-ahead._
