# Sprint 30 — Consultant Portfolio Operations

> **Thesis:** Sprints 25–29 built a deep operational program (rights, breaches,
> consent, processors) and a governance hub — but for a single org. Consultants
> manage **many** client orgs and need to see, at a glance, which clients have
> overdue DPRs, breach clocks running, consent gaps or expiring DPAs — across
> their whole book. Sprint 30 rolls the per-client governance hub up into a
> **consultant portfolio cockpit**: one screen, every client's operational
> status, sorted by what needs attention. This is the channel multiplier — it
> turns the operational depth into managed-service leverage.

**Builds on:** `ClientEngagement` (consultant ↔ client orgs), `consultant-rbac`
(`canAccessClient`/isolation), `getGovernanceHub(orgId)` (S29), the count
helpers, and the existing consultant portal (S9/S13). The notification rollup
(S14-8) already aggregates across engagements — this extends that pattern to the
full operational hub.

---

## What it delivers

| Capability | Detail |
| ---------- | ------ |
| **Portfolio rollup** | For each client engagement: governance-hub readiness state + key counts (open/overdue DPRs, open incidents, consent gaps, DPA gaps, control-health) + Trust Score. |
| **Attention-first cockpit** | A clients × status grid, sorted so the clients needing attention surface first; portfolio KPIs (total overdue items across the book, clients at risk). |
| **Scoped drill-in** | Each client row links into the consultant's existing client-delivery view for that org (RBAC-guarded). |
| **Isolation** | Only the consultant's own engagement orgs are aggregated — the same `orgScope`/`canAccessClient` guarantees as the notification rollup. |

---

## Architecture (pure aggregation, RBAC-guarded)

`src/lib/consultant/portfolio.ts`:

- `getConsultantPortfolio(consultantUserId)` → resolves the consultant's active
  engagement org ids (via `ClientEngagement`), then composes `getGovernanceHub`
  + Trust Score per client into portfolio rows. Isolation comes from the
  engagement list (a consultant only ever sees orgs they're engaged on; super-
  admins see all).
- `summarizePortfolio(rows)` — **pure**: portfolio aggregate (clients at
  attention/critical, total attention items, average Trust Score). Unit-tested.

No new Prisma models, no migration.

---

## Phases & tasks

### P0 — Aggregator

**S30-1 — Portfolio aggregator + pure rollup + tests.**
`src/lib/consultant/portfolio.ts`: `getConsultantPortfolio(consultantUserId)`
composing per-client hub summaries + Trust Score; pure `summarizePortfolio(rows)`
→ aggregate KPIs. Vitest tests for `summarizePortfolio` (sorting/at-risk counts).
Reuses the consultant engagement resolution + `getGovernanceHub`.

### P1 — Cockpit

**S30-2 — Portfolio cockpit view.**
Add a portfolio rollup to the consultant portal: KPI strip (clients at risk ·
total attention items · avg Trust Score) + a clients table (name · readiness
state · open/overdue counts · Trust Score), sorted attention-first, each row
linking into that client's delivery view. Consultant/Super-Admin only. en/hi.

### P2 — Verify

**S30-3 — Verify.** `format` · `ci` · `build` · `e2e` green. New e2e (seeded
consultant `consultant@dataspace.test` with 3 client engagements): portfolio
cockpit renders the KPI strip + a row per client; isolation holds (only own
engagements). en/hi parity.

---

## Sequencing

```
S30-1 ─► S30-2 ─► S30-3 (verify)
```

## Open decisions (flag before build)

1. **Drill-in depth** — client rows link to the **existing consultant client-
   delivery view** (default, RBAC already handles it), vs deep-linking into each
   gated console with a consultant org-context switch (larger; needs the
   consoles to accept a client-org param for consultants — fast-follow). Default:
   link to the existing client view.
2. **Placement** — extend the **existing `/consultant` portal** with a portfolio
   rollup section (default), vs a new `/consultant/portfolio` route. Default:
   extend the existing portal.
3. **Seed** — the e2e uses the seeded `consultant@dataspace.test` (3
   engagements) already in `prisma/seed.ts`; no seed change needed. Confirm.

_Status: planning artifact only. No implementation has started — build kicks off
on explicit go-ahead._
