# Sprint 25 — Data Principal Requests & Grievance Operations

> **Thesis:** the platform can _assess_ DPDP compliance and now _automate_
> evidence — but it can't yet _operate_ the day-to-day duties the Act imposes.
> The biggest gap is **Data Principal rights**: under the DPDP Act every data
> fiduciary must accept and action access / correction / erasure / nomination /
> consent-withdrawal requests and run a **grievance redressal** mechanism within
> statutory timelines. Sprint 25 makes the platform the system of record for
> those requests — intake, SLA clock, workflow, escalation, audit trail.

**Builds on what exists:** the consent ledger (`ConsentRecord`/`ConsentPurpose`),
org model, the S23 program layer (Today's Priorities / Program Health), and the
S24 public-token pattern (`TrustShare`) for unauthenticated intake.

**Terminology:** DPDP says _Data Principal_ (the individual) and _Data
Fiduciary_ (the org). We surface the module as **Data Principal Requests (DPR)**;
"DSR" (data-subject request) is the common acronym used in code.

---

## What it delivers

| Capability | Detail |
| ---------- | ------ |
| **Public intake** | A per-org tokenised, unauthenticated form where a data principal files a request (access/correction/erasure/nomination/consent-withdrawal/grievance) — `/[locale]/dpr/[token]`. Org shares the link on its site/privacy notice. |
| **Request register** | Internal console: every request with type, status, SLA clock, assignee, source, audit timeline. |
| **SLA clock** | Each request gets an `slaDueAt`; overdue requests are flagged and feed Mission Control / Today's Priorities / Program Health. |
| **Workflow** | Acknowledge → assign → respond (with templates) → close, or **escalate** to grievance / Data Protection Board. Every step writes a `DsrEvent`. |
| **Audit & export** | Full per-request timeline + a CSV/PDF register for regulators. |

---

## Architecture (small, additive)

New Prisma models:

| Model | Purpose |
| ----- | ------- |
| `DsrRequest { id, orgId, type, principalName, principalEmail, details, status, source, slaDueAt, assignedToUserId?, resolutionNote?, createdAt, closedAt? }` | one row per request |
| `DsrEvent { id, requestId, action, note?, actorId?, createdAt }` | append-only timeline / audit |
| `DsrShare { orgId, token, enabled }` | tokenised public intake link (mirrors `TrustShare`) |

Enums: `DsrType` (access \| correction \| erasure \| nomination \| consent_withdrawal \| grievance), `DsrStatus` (new \| acknowledged \| in_progress \| resolved \| rejected \| escalated).

`src/lib/dsr/` — pure helpers: `slaDueFor(type, createdAt, days)`, `slaStatus(req)` → on_track \| due_soon \| overdue, default SLA windows per type. Unit-tested.

---

## Phases & tasks

### P0 — Foundation

**S25-1 — DSR models + SLA pure lib + tests.**
`DsrRequest` / `DsrEvent` / `DsrShare` models + enums; `prisma db push`. `src/lib/dsr/sla.ts` — pure SLA window + status functions (default 30 days; grievance 7), unit-tested. No UI yet.

**S25-2 — Public intake form + submit API.**
`/[locale]/dpr/[token]` — unauthenticated form (type, name, email, details), reads `DsrShare`. `POST /api/dpr/[token]` creates a `DsrRequest` (source=`portal`) + initial `DsrEvent`, sets `slaDueAt`, rate-limited. Mirrors the S24 token pattern; 404 on bad/disabled token.

### P1 — Console & workflow

**S25-3 — DPR console** (`/governance/dpr`, governance-gated).
Request register: filters (type, status, overdue, assignee), SLA badges (🟢/🟡/🔴), counts. Built on `DsrRequest`. Linked from Governance + a Mission Control tile.

**S25-4 — Request detail + workflow.**
Per-request view with the `DsrEvent` timeline. Actions (Admin/DPO): acknowledge, assign, add note, respond (template), resolve/reject, **escalate to grievance/DPB**. Each writes a `DsrEvent` (audited). `PATCH /api/dpr/[id]`.

### P2 — Integration & audit

**S25-5 — Program integration + notifications.**
Overdue/open DPRs feed `getTodaysPriorities`, `getProgramHealth` and a Mission Control "Open requests · Overdue" tile; a notification type for new + overdue requests (extends `lib/notifications.ts`). Admin can enable/copy the public intake link from the console (DsrShare toggle, like Trust share).

**S25-6 — Response templates + register export.**
Built-in response templates per request type; CSV/PDF export of the request register (for audits / DPB), reusing the xlsx/report libs.

### P3 — Verify

**S25-7 — Verify.** `format` · `ci` · `build` · `e2e` green. New e2e: public intake form submits a request (unauthenticated) → appears in the console; console filters by overdue; detail workflow advances status + writes a timeline event; bad token 404s. en/hi parity.

---

## Sequencing

```
S25-1 ─► S25-2 ─► S25-3 ─► S25-4 ─┬─► S25-5
                                   ├─► S25-6
                                   └─► S25-7 (verify)
```

Minimal valuable slice: **S25-1, S25-2, S25-3, S25-7** — public intake → register
→ SLA visibility, provable end-to-end. Workflow depth (S25-4), program
integration (S25-5) and templates/export (S25-6) layer on.

## Open decisions (flag before build)

1. **SLA windows** — what default response timelines? (Draft DPDP Rules are still
   firming up; default I'll use: 30 days general, 7 days grievance — configurable
   per org. Confirm or override.)
2. **Intake placement** — public form at `/dpr/[token]` (chosen, mirrors Trust
   share) vs an authenticated-only internal-create flow. Default: both — public
   token + internal manual-create.
3. **Console placement** — Governance tab (`/governance/dpr`) vs a new top-level
   nav item. Default: under Governance (consistent with the S23 IA decision that
   Governance is the domain).

_Status: planning artifact only. No implementation has started — build kicks off
on explicit go-ahead._
