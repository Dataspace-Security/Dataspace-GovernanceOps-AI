# Sprint 26 — Breach & Incident Management

> **Thesis:** DSR (Sprint 25) made the platform operate data-principal _rights_;
> breaches are the other statutory operational duty. Under the DPDP Act
> **§8(6)**, a Data Fiduciary must, on a personal-data breach, notify the **Data
> Protection Board** and each **affected Data Principal**. The 2025 Draft Rules
> require notifying affected principals **without delay** and giving the Board
> details **within 72 hours** of becoming aware. Sprint 26 makes the platform
> the system of record for that: log → contain → notify (Board + principals) →
> review → close, against a 72-hour clock, with a full audit trail.

**Builds on S25:** identical console / workflow / SLA-clock / program-integration
/ export patterns — so this sprint is small and fast. Incidents can link to
controls and spawn remediation tasks (reusing existing models).

---

## What it delivers

| Capability | Detail |
| ---------- | ------ |
| **Incident register** | Log any incident/breach: type, severity, affected data categories, # affected principals, discovery/confirmation dates, status. |
| **72-hour clock** | From "aware" timestamp, a countdown to the Board-notification deadline; overdue incidents flag and feed Mission Control / Program Health. |
| **Notification workflow** | Generate a **DPB notification** (template) and **affected-principal notices** (template); record when each was sent. |
| **Containment & review** | Record containment actions and a **post-incident review** (root cause, impact, preventive actions). |
| **Audit & export** | Full per-incident timeline + CSV register export for the regulator. |

---

## Architecture (additive, mirrors S25)

New Prisma models:

| Model | Purpose |
| ----- | ------- |
| `Incident { id, orgId, title, type, severity, status, dataCategories[], affectedCount?, description, discoveredAt, confirmedAt?, boardNotifiedAt?, principalsNotifiedAt?, rootCause?, closedAt?, createdAt }` | one row per incident |
| `IncidentEvent { id, incidentId, action, note?, actorId?, createdAt }` | append-only timeline / audit |

Enums: `IncidentType` (personal_data_breach \| security_incident \| availability \| other), `IncidentSeverity` (low \| medium \| high \| critical), `IncidentStatus` (open \| contained \| notified \| resolved \| closed).

`src/lib/incident/clock.ts` — pure: `boardDeadline(discoveredAt)` = +72h, `clockStatus(deadline, now, boardNotifiedAt)` → on_track \| due_soon \| overdue \| done. Unit-tested.

---

## Phases & tasks

### P0 — Foundation

**S26-1 — Incident models + 72h clock lib + tests.**
`Incident` / `IncidentEvent` models + enums; `prisma db push`. `src/lib/incident/clock.ts` pure deadline/status functions (72h Board window; due-soon threshold). Vitest tests. No UI.

### P1 — Console & workflow

**S26-2 — Incident register console** (`/governance/incidents`, governance-gated) **+ create.**
Register: severity + status + 72h-clock badges, filters (status, severity, overdue), counts. Internal "Report incident" create form (type, severity, discovery date, data categories, affected count, description). Linked from Governance + a Mission Control tile.

**S26-3 — Incident detail + workflow.**
Per-incident view with timeline + 72h countdown. Actions (Admin/DPO): confirm, record containment, **notify Board** (template + records `boardNotifiedAt`), **notify principals** (template + records `principalsNotifiedAt`), add post-incident review (root cause), resolve/close. Each writes an `IncidentEvent` (audited). `PATCH /api/incident/[id]`.

### P2 — Integration & audit

**S26-4 — Program integration + templates + export.**
Open/overdue incidents feed `getTodaysPriorities`, `getProgramHealth`, a Mission Control "Open incidents · Breach clock" tile, and a new `incidentOverdue` notification type. Built-in **DPB notification** + **affected-principal notice** templates. CSV register export (`/api/incident-export`) for the regulator.

### P3 — Verify

**S26-5 — Verify.** `format` · `ci` · `build` · `e2e` green. New e2e: report an incident → appears in register; detail workflow advances status + writes a timeline event + records Board/principal notification; overdue incident surfaces on Mission Control. en/hi parity.

---

## Sequencing

```
S26-1 ─► S26-2 ─► S26-3 ─► S26-4 ─► S26-5 (verify)
```

Minimal valuable slice: **S26-1, S26-2, S26-3, S26-5** — register + 72h clock +
notification workflow, provable end-to-end. Program integration + templates +
export (S26-4) layer on.

## Open decisions (flag before build)

1. **Clock windows** — Board notification **72h** from "aware" (per Draft
   Rules); affected-principal notice "without delay" — default I'll treat as a
   72h due-soon nudge too, configurable. Confirm or override.
2. **Reporting channel** — internal "Report incident" only (default), or also a
   public/staff report intake link (like the DSR token)? Default: internal only;
   public report channel can be a fast-follow.
3. **Console placement** — Governance tab `/governance/incidents` (default,
   consistent with DSR) vs a top-level nav item.

_Status: planning artifact only. No implementation has started — build kicks off
on explicit go-ahead._
