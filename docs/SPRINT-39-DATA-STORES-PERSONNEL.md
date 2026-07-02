# Sprint 39 — DPDP Data-Store & Personnel Accountability

> **Thesis:** the platform tracks the *paperwork* of DPDP (RoPA, consent, DSR,
> DPIA, notices, incidents) but not the two things an auditor asks for first —
> **where personal data physically lives** and **who can touch it**. Sprint 39
> adds a **Data Store register** (systems holding personal data, classified +
> risk-scored + cross-border aware) and a **Personnel accountability register**
> (access + privacy-training acknowledgement), and wires both into the existing
> RoPA / DPIA / Evidence / Audit-Pack fabric so they generate audit evidence
> automatically instead of being standalone CRUD.

**Why these two (not the rest of the Vanta-style sidebar):** DPDP is a
data-protection law, not a security framework. The infra items in reference GRC
tools (subnets, network config, code changes) carry little DPDP weight. The two
that map directly to statute are **data inventory** and **people/accountability**.

**Builds on:** System Inventory, RoPA + Data-Flow mapping (S6), DPIA (S36),
Evidence Hub (S23), connector live-fetchers + dedup (S24 / fetchers.ts), Notice
versioning capture (S32), Audit Pack register CSVs (S34/S37), governance gating
(`hasPlanFeature(orgId,"governance")`), `writeAudit`.

---

## DPDP coverage this unlocks

| DPDP obligation | Delivered by |
| --------------- | ------------ |
| Know where personal data resides (§8 accountability) | Data Store register + connector discovery |
| Reasonable security safeguards (§8(5)) | Encryption-at-rest status, access control, training acks |
| Retention & erasure limits (§8(7)) | Per-store retention clock |
| Cross-border transfer control (§16) | Storage-region flag vs India allow-list |
| Significant-Data-Fiduciary / DPIA trigger | Sensitive- & children's-data flags → DPIA CTA |
| Breach readiness (§8(6)) | Data-store risk feeds Incident scoping |
| Staff awareness & accountability | Personnel training acknowledgement + access map |

---

## What it delivers

| Capability | Surface |
| ---------- | ------- |
| Data Store register — type, region, env, encryption, owner, risk | `/governance/data-stores` + `/api/data-stores` |
| Link stores ↔ RoPA records + data categories (sensitive/children) | Data Store detail view |
| Cross-border flag when region ∉ India allow-list (§16) | Register table + risk score |
| Auto-discovery of stores from connectors (S3, SharePoint, Drive) | Review-and-confirm queue (reuses live-fetchers) |
| Personnel roster — access map, onboarding/offboarding | `/governance/personnel` + `/api/personnel` |
| Privacy-training publish + per-person acknowledgement + coverage % | Personnel console (reuses notice-versioning pattern) |
| Both registers surfaced on Governance hub + Mission Control + Audit Pack | hub aggregator, Audit-Pack CSV/PDF |

---

## Architecture

**Models** (`prisma db push`, no migration):

- `DataStore { id, orgId, name, type ("database"|"object_storage"|"saas"|"file_share"|"spreadsheet"), host?, region?, environment ("prod"|"staging"|"dev"), encryptionAtRest Boolean, ownerUserId?, retentionDays Int?, createdAt }`
- `DataStoreCategory { id, dataStoreId, category, sensitive Boolean, childrensData Boolean }`
- `DataStoreLink { dataStoreId, ropaId }` (`@@id([dataStoreId, ropaId])`)
- `Personnel { id, orgId, name, email, role, department?, status ("active"|"offboarded"), startedAt, offboardedAt?, createdAt }`
- `PersonnelAccess { id, personnelId, dataStoreId?, category? }` (what they can reach)
- `TrainingVersion { id, orgId, title, body, version Int, publishedAt }`
- `TrainingAck { id, personnelId, trainingVersionId, ackedAt }` (`@@unique([personnelId, trainingVersionId])`)

**Pure logic (unit-tested, no DB):**

- `lib/governance/data-store-risk.ts` — `storeRiskScore({sensitive, childrensData, crossBorder, encryptionAtRest, environment})`, `riskBand(score)`, `isCrossBorder(region)` (India allow-list), `retentionStatus(retentionDays, oldestRecordAt)`.
- `lib/governance/personnel.ts` — `trainingCoverage(personnel, acks, currentVersion) → %`, `accessRevoked(personnel) → boolean`, `staleAccess(personnel)` (offboarded but access rows remain).

**Routes** (Admin/governance-gated, audited):

- `GET/POST/PATCH/DELETE /api/data-stores` — CRUD + category/RoPA links.
- `POST /api/data-stores/discover` — run connector live-fetch, return *suggested* stores (no write); confirm creates rows. Reuses graceful-fallback/dedup.
- `GET/POST/PATCH/DELETE /api/personnel` — roster + access + offboard.
- `POST /api/personnel/training` — publish a `TrainingVersion`; `POST /api/personnel/training/ack` — record an acknowledgement.

**UI:**

- `/governance/data-stores` — register table (risk badge, cross-border ✦, encryption ✓/✗, owner), create/edit drawer, detail with linked RoPA + categories + "Open DPIA" CTA when sensitive/children's data present.
- `/governance/personnel` — roster, access map, training-coverage bar, onboarding/offboarding workflow (records access-revocation evidence).
- Nav restructure: nest under **Assets** (Inventory · Data Stores) and **People** parents; en/hi i18n.

**Integration / evidence:**

- Governance hub + Mission Control show store count, cross-border/unencrypted gaps, training coverage %.
- Emit `Evidence` rows ("Data inventory maintained", "Access revoked on offboarding", "Privacy training ≥ X%") tagged to the *Data lifecycle*, *Security safeguards*, *Training & awareness*, *Governance & accountability* controls (matches the connector evidence pattern).
- Audit Pack gains **Data Store register** + **Personnel/Training register** CSV sections (reuse `registers.ts` builders) and a PDF section.

---

## Phases & tasks

### Epic A — Data Store Register

**S39-1 — Models + risk lib + tests.** `DataStore`/`DataStoreCategory`/`DataStoreLink` (`db push`); `data-store-risk.ts` pure (risk, band, cross-border, retention) + vitest.

**S39-2 — Console + CRUD.** `/governance/data-stores` register + create/edit; `/api/data-stores`; cross-border + encryption flags; retention clock.

**S39-3 — Detail + DPIA bridge.** Linked RoPA records + data categories; "Open DPIA" CTA when sensitive/children's data; risk breakdown.

**S39-4 — Connector auto-discovery.** Extend live-fetchers (AWS S3, SharePoint sites, Drive) → `/api/data-stores/discover` review-and-confirm queue; dedup + fallback.

**S39-5 — Hub + evidence integration.** Surface counts/gaps on Governance hub + Mission Control; emit Evidence to *Data lifecycle* / *Security safeguards* controls.

### Epic B — Personnel Accountability

**S39-6 — Models + logic + tests.** `Personnel`/`PersonnelAccess`/`TrainingVersion`/`TrainingAck` (`db push`); `personnel.ts` pure (coverage, access-revoked, stale-access) + vitest.

**S39-7 — Console + onboarding/offboarding.** `/governance/personnel` roster + access map; offboarding workflow records access-revocation evidence.

**S39-8 — Training acknowledgement.** Publish a `TrainingVersion` (notice-versioning pattern); capture per-person acks; coverage %.

**S39-9 — Hub + evidence integration.** Training-coverage + offboarding-evidence to *Training & awareness* / *Governance & accountability* controls; flag owner-less stores.

### Cross-cutting

**S39-10 — Nav restructure + i18n.** Assets/People parents; en/hi keys.

**S39-11 — Audit Pack sections.** Data Store + Personnel/Training register CSVs + PDF section (reuse `registers.ts` / `audit-pack.ts`).

**S39-12 — Verify Sprint 39.** `format` · `ci` (risk + personnel unit tests) · `build` · `playwright --workers=1` (new e2e: both consoles render, discovery suggests + confirms, gating redirect) · live-check (clean-dev) · en/hi.

---

## Sequencing

```
S39-1 ─► S39-2 ─► S39-3 ─► S39-4 ─► S39-5 ┐
S39-6 ─► S39-7 ─► S39-8 ─► S39-9 ─────────┤
                                          ├─► S39-10 ─► S39-11 ─► S39-12 (verify)
(Epics A & B are independent; can run in parallel)
```

---

## Open decisions (flag before build)

1. **India allow-list source** — hardcode `["ap-south-1","ap-south-2", India regions]` for cross-border detection, or make it an admin-editable list. Default: hardcoded constant in `data-store-risk.ts`, override later.
2. **Discovery scope** — auto-discovery only *suggests* (never auto-creates) stores, to keep the human in the loop. Default: review-and-confirm queue.
3. **Personnel source** — manual roster + optional connector (M365/Google directory) import. Default: manual in S39; directory import a follow-up.
4. **Training content** — single current `TrainingVersion` per org (like the Notice model), acks captured against it; not a course/LMS (Academy stays removed). Default: single version.
5. **Retention clock** — `retentionDays` per store + a manual/derived `oldestRecordAt`; status = ok / approaching / overdue. Default: manual `oldestRecordAt`, auto-derive later.

_Status: **planned** (defaults above). Out of scope → Sprint 40 candidates: **Vulnerabilities** and **Alarms→Incident** automation (Tier-2 security posture). Pure-infra items (code changes, network config, subnets) intentionally excluded as non-DPDP._
