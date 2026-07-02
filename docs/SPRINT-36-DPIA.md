# Sprint 36 — Data Protection Impact Assessment (DPIA)

> **Thesis:** the DPDP Act empowers the Board to require a **Significant Data
> Fiduciary** to carry out a **Data Protection Impact Assessment** for
> high-risk processing. The platform tracks controls, consent, breaches,
> processors and audit packs — but has no first-class place to _run a DPIA_.
> Sprint 36 adds it: a templated questionnaire → an auto-computed **risk
> rating** → **mitigation actions** → **sign-off**, linkable to the systems and
> RoPA entries it concerns. The last big DPDP-obligation gap.

**Builds on:** the Incident workflow pattern (model + event timeline + console +
detail + status transitions), the governance-hub module registry
(`getGovernanceHub` / `summarizeHub`), RoPA/System inventory for linkage, and the
S5 AI discipline (optional, schema-validated, rule fallback).

---

## What it delivers

| Capability | Surface |
| ---------- | ------- |
| DPIA register (list, status, residual-risk chip) + "New DPIA" | `/governance/dpia` |
| Templated questionnaire (necessity, proportionality, risks to principals, safeguards) | DPIA detail |
| Auto risk rating (likelihood × severity → low/medium/high/severe) before & after mitigations | pure `lib/dpia/risk.ts` |
| Mitigation actions (add, owner, status) that lower residual risk | DPIA detail |
| Sign-off workflow (draft → in_review → approved/rejected) with an event timeline | DPIA detail |
| Linkage to systems / RoPA entries the DPIA covers | DPIA detail |
| CSV register export (for the Board / audit pack) | `/api/dpia-export` |
| Governance-hub module + Trust/Program signal | hub + program |

---

## Architecture

**Models** (mirror Incident; `prisma db push`, no migration):

- `Dpia { id, orgId, title, processingDesc, necessity, proportionality,
  status (DpiaStatus), inherentLikelihood, inherentSeverity, residualLikelihood,
  residualSeverity, owner?, decision?, decidedAt?, createdAt, updatedAt }`
- `DpiaRisk { id, dpiaId, description, likelihood, severity, mitigation?,
  mitigationOwner?, mitigated Boolean }` — per-risk rows.
- `DpiaEvent { id, dpiaId, action, note?, actorId?, createdAt }` — timeline.
- `DpiaLink { id, dpiaId, kind ("system"|"ropa"), refId, label }` — soft links
  (no hard FK, so it survives inventory edits).
- `enum DpiaStatus { draft in_review approved rejected }`

**Pure logic** `src/lib/dpia/risk.ts` (unit-tested):

- `riskScore(likelihood, severity) → number` (1–5 each → 1–25).
- `riskBand(score) → "low"|"medium"|"high"|"severe"`.
- `dpiaResidualRisk(risks) → band` (worst residual across mitigated rows).
- `summarizeDpia(dpia, risks) → { inherentBand, residualBand, openRisks }`.

**Console + detail** mirror `/governance/incidents`: a register list with status
+ residual-risk chips and a create form; a detail page with the questionnaire,
risk table (add/mitigate), linkage picker, sign-off actions and the event
timeline. APIs: `POST /api/dpia` (create), `PATCH /api/dpia/[id]` (edit /
status / risk / link), `GET /api/dpia-export` (CSV). All Admin/governance-gated
and audited.

**Optional AI** (`lib/ai/operational.ts` style): a "suggest risks & safeguards"
draft from the processing description — schema-validated, with a deterministic
template fallback when there's no key.

**Integration:** a `dpia` module in `getGovernanceHub` (attention when an
approved DPIA carries **high/severe residual risk**, or a DPIA sits in review);
counts fold into Today's Priorities / Program Health the same way DSR/incident
gaps do.

---

## Phases & tasks

### P0 — Data layer

**S36-1 — DPIA models + pure risk lib + tests.** Models above (`db push`);
`lib/dpia/risk.ts` with `riskScore`/`riskBand`/`dpiaResidualRisk`/`summarizeDpia`
+ vitest.

### P1 — Console & workflow

**S36-2 — DPIA register console + create.** `/governance/dpia` list (status +
residual-risk chips) + "New DPIA" (title, processing description). `POST /api/dpia`.

**S36-3 — DPIA detail: questionnaire + risks + linkage.** Detail page with the
necessity/proportionality fields, the risk table (add risk, set likelihood/
severity, record mitigation), and the system/RoPA linkage picker. `PATCH /api/dpia/[id]`.

**S36-4 — Sign-off workflow + timeline + AI suggest.** draft → in_review →
approved/rejected transitions with an event log; optional AI "suggest risks &
safeguards" (schema-validated + fallback).

### P2 — Integration & export

**S36-5 — Program/hub integration + CSV export.** `dpia` module in
`getGovernanceHub`; fold into Today's Priorities / Program Health;
`GET /api/dpia-export` CSV register; "New DPIA" in Quick Create + nav entry.

### P3 — Verify

**S36-6 — Verify.** `format` · `ci` · `build` · `e2e` green. New e2e: create a
DPIA, add a risk, take it through review→approved, see the residual-risk chip,
export CSV. en/hi parity. Live-check (clean-dev + `--workers=1`).

---

## Sequencing

```
S36-1 ─► S36-2 ─► S36-3 ─► S36-4 ─► S36-5 ─► S36-6 (verify)
```

## Open decisions (flag before build)

1. **Risk scale** — default **1–5 likelihood × 1–5 severity** → bands
   low(≤4)/medium(≤9)/high(≤16)/severe(>16). Confirm or swap for a 3×3.
2. **Gating** — DPIA behind the **`governance`** feature (same as the other
   consoles), not a separate SDF tier. Default: `governance`.
3. **Linkage** — soft links (`kind`+`refId`+`label`) to systems/RoPA, no hard
   FK (survives inventory deletes). Default: soft.
4. **AI** — include the optional "suggest risks & safeguards" draft (default,
   matches S31), or ship rule-only this sprint. Default: include (fallback-safe).
5. **Approval reuse** — a self-contained sign-off on the DPIA (default), rather
   than routing through the maker-checker `ApprovalRequest` engine. Default:
   self-contained (simpler; the approvals engine stays for policies).

_Status: **shipped** with all five defaults (1–5×1–5 risk scale · `governance`
gating · soft links · AI suggest included · self-contained sign-off)._

- **Models:** `Dpia` / `DpiaRisk` / `DpiaEvent` / `DpiaLink` + `DpiaStatus` (`db push`). Pure `lib/dpia/risk.ts` (`riskScore`/`riskBand`/`worstBand`/`dpiaResidualRisk`/`summarizeDpia`), 10 tests.
- **Console:** `/governance/dpia` register (status + residual-risk chips) + `POST /api/dpia`.
- **Detail:** questionnaire (necessity/proportionality/owner/inherent L×S), risk table (add/mitigate/remove), system+RoPA soft-linkage picker, `PATCH /api/dpia/[id]` (discriminated actions).
- **Sign-off:** draft → in_review → approved/rejected with a `DpiaEvent` timeline; AI "Suggest risks" (`/api/dpia/[id]/ai-suggest` → `suggestDpiaRisks`, schema-validated + deterministic fallback).
- **Integration:** `dpia` module in `getGovernanceHub` (critical on high/severe residual, attention in-review); `GET /api/dpia-export` CSV; "New DPIA" in Quick Create + en/hi key.
- **Verified:** prettier · eslint · tsc · **234 unit tests** · build (143 routes incl. all six DPIA routes) · **37 e2e (2 new)** green; live: console/export auth-gated (307), en/hi parity.
