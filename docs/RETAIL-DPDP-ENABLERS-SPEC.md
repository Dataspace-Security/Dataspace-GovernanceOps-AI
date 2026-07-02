# Retail DPDP Enablers — Engineering Spec (EN-5, EN-6, EN-10)

**Companion to:** [RETAIL-DPDP-ROLLOUT-OPTION-A.md](./RETAIL-DPDP-ROLLOUT-OPTION-A.md)
**Scope:** the three **P1** Track-II enablers — Bulk DPA & Attestation Campaign (EN-5),
Franchise Trust Score (EN-6), Store Manager Workspace (EN-10).
**Status:** spec / not built · **Last updated:** 2026-06-14

> This is a design artifact. Prisma/TS blocks are illustrative spec, not committed code.
> All three build on existing primitives — no new framework, no plan/SKU change.

---

## 0. What already exists (reuse map — verified against repo)

| Need | Existing primitive | File |
|---|---|---|
| Processor entity + DPA | `Vendor` (+ `VendorDpa`, `SubProcessor`), `DpaStatus` enum | `prisma/schema.prisma` |
| Tokened no-login link + status | `AuditPackShare` model + `isShareActive` / `shareStatusLabel` / `expiryFromNow` / `DEFAULT_SHARE_DAYS` | `src/lib/compliance/audit-pack-share.ts` |
| Public tokened submission UX | public consent page / audit-pack landing | `src/app/[locale]/consent/[token]`, `…/audit-pack/[token]` |
| Score blend (clamped weighted) | `trustScore({readiness,evidenceCoverage,monitoringHealth})` | `src/lib/program/trust-score.ts` |
| Scoped authorization (no stray org) | `authorizeAssessmentEdit` + `canEditAssessment` | `src/lib/compliance/edit-access.ts`, `src/lib/consultant-rbac.ts` |
| Roles | `Role` enum (`VISITOR/MEMBER/CONSULTANT/ADMIN/SUPER_ADMIN`) | `prisma/schema.prisma` |
| Location dimension | `SystemAsset.scopeLocationType` + `location` (S43) | `prisma/schema.prisma` |
| Reminders / scheduled send | `AuditPackSchedule` + cron route | `src/app/api/audit-pack-schedule`, `docs/AUDIT-PACK-SCHEDULE.md` |
| Notifications | `lib/notifications.ts` (`NotifType`, `mergeNotifications`) | `src/lib/notifications.ts` |
| Tenant guard / audit | `requireOrg`, `writeAudit`, `hasRole` | `src/lib/compliance/tenant.ts`, `src/lib/audit.ts`, `src/lib/utils.ts` |

---

## 1. Foundational schema (shared by all three)

These additions are prerequisites; keep them in one migration.

```prisma
// Canonical retail estate entity — owned stores AND franchises.
// Unit for EN-1 import, EN-3 DSR origin, EN-7 region heat, EN-10 store scope.
model StoreLocation {
  id            String       @id @default(cuid())
  orgId         String
  org           Organization @relation(fields: [orgId], references: [id], onDelete: Cascade)
  code          String       // store/franchise code, unique within org
  name          String
  region        String?      // East | West | North | South | custom
  kind          StoreKind    @default(owned) // owned | franchise
  vendorId      String?      // franchise → its processor/DPA record (Vendor)
  managerUserId String?      // EN-10: assigned Store Manager
  createdAt     DateTime     @default(now())

  @@unique([orgId, code])
  @@index([orgId])
  @@index([orgId, region])
}

enum StoreKind { owned franchise }

// EN-6/EN-5: a franchise's periodic processor self-attestation.
model FranchiseAttestation {
  id          String             @id @default(cuid())
  orgId       String
  vendorId    String             // the franchise (Vendor) being attested
  answers     Json               // checklist answers
  evidenceUrls String[]
  status      AttestationStatus  @default(pending) // pending | submitted | approved | rejected
  submittedAt DateTime?
  reviewedAt  DateTime?
  dueAt       DateTime?          // EN-9 renewal calendar reads this
  createdAt   DateTime           @default(now())

  @@index([orgId, vendorId])
}

enum AttestationStatus { pending submitted approved rejected }
```

`User` gains an optional store scope; `Role` gains `STORE_MANAGER`:

```prisma
enum Role { VISITOR MEMBER CONSULTANT ADMIN SUPER_ADMIN STORE_MANAGER }
// User { … storeLocationId String? }  // set for STORE_MANAGER
```

> **Franchise = `Vendor` with `type: "franchise"`** linked from `StoreLocation.vendorId`,
> reusing `VendorDpa` for the DPA. No parallel DPA model.

---

## 2. EN-5 — Bulk DPA & Attestation Campaign · P1 · L

### 2.1 Goal
HQ selects a cohort of franchises, sends DPA + attestation requests via tokened
links, tracks responses, and auto-escalates non-responders. Mailchimp-style.

### 2.2 Data model
```prisma
model Campaign {
  id         String           @id @default(cuid())
  orgId      String
  name       String
  kind       CampaignKind     @default(dpa_attestation)
  status     CampaignStatus   @default(draft) // draft | active | closed
  reminderEveryDays Int       @default(7)
  dueAt      DateTime?
  createdBy  String
  createdAt  DateTime         @default(now())
  recipients CampaignRecipient[]

  @@index([orgId])
}

model CampaignRecipient {
  id            String                  @id @default(cuid())
  campaignId    String
  campaign      Campaign                @relation(fields: [campaignId], references: [id], onDelete: Cascade)
  vendorId      String                  // franchise
  token         String                  @unique // reuse AuditPackShare token pattern
  status        RecipientStatus         @default(sent) // sent | opened | submitted | overdue
  lastRemindedAt DateTime?
  openedAt      DateTime?
  submittedAt   DateTime?

  @@index([campaignId])
  @@index([token])
}

enum CampaignKind { dpa_attestation }
enum CampaignStatus { draft active closed }
enum RecipientStatus { sent opened submitted overdue }
```

### 2.3 Reuse
- **Token gen + expiry:** `expiryFromNow`, `DEFAULT_SHARE_DAYS`, `crypto.randomBytes` token (same as `AuditPackShare`).
- **Tokened landing page:** clone the `…/consent/[token]` public-page pattern → `…/franchise/[token]` (the EN-2 attestation form).
- **Reminders:** the `AuditPackSchedule` cron pattern (`docs/AUDIT-PACK-SCHEDULE.md`) — a daily cron marks `overdue` and re-sends per `reminderEveryDays`.

### 2.4 API surface
| Route | Method | Auth | Body / behaviour |
|---|---|---|---|
| `/api/campaigns` | `POST` | ADMIN | `{name, cohort: {region?, kind?, dpaStatus?}}` → resolves franchises, creates `Campaign` + one `CampaignRecipient` per franchise (token each), status `active`; `writeAudit("campaign.create")` |
| `/api/campaigns` | `GET` | ADMIN | list with rollup counts (sent/opened/submitted/overdue) |
| `/api/campaigns/[id]` | `GET` | ADMIN | recipient status board |
| `/api/campaigns/[id]/remind` | `POST` | ADMIN | re-send to non-responders now |
| `/api/campaigns/[id]/export` | `GET` | ADMIN | CSV of recipient statuses |
| `/api/franchise/[token]` | `GET`/`POST` | public (token) | EN-2 attestation form load + submit → `FranchiseAttestation` + flip recipient `submitted`; `x-content-type-options: nosniff` on any file read |
| `/api/cron/campaign-reminders` | `POST` | cron secret | mark overdue, fire reminders, notify HQ |

### 2.5 Pure libs (testable)
- `src/lib/campaign/cohort.ts` → `resolveCohort(filters, franchises): Vendor[]`
- `src/lib/campaign/status.ts` → `recipientRollup(recipients)`, `isOverdue(recipient, now, dueAt)`

### 2.6 UI
- `/governance/processors` → "Campaigns" tab: create wizard (cohort filter + preview count), status board (counts + per-recipient table), "Remind non-responders", export.

### 2.7 Test plan
- **Unit:** `resolveCohort` filters; `recipientRollup` counts; `isOverdue` clock math.
- **Integration:** create campaign → N recipients with unique tokens; token submit flips status + writes attestation; cron marks overdue + reminds.
- **e2e:** ADMIN creates campaign over a 3-franchise cohort → open one token → submit → board shows 1 submitted / 2 overdue after cron.
- **Security:** token is single-purpose (one franchise), tenant-scoped; disabled/closed campaign rejects token; non-ADMIN gets 403.

### 2.8 Dependencies / acceptance
- Depends on §1 schema + EN-2 attestation form. **Done when:** a cohort can be campaigned, tracked to per-recipient status, reminded, and exported.

---

## 3. EN-6 — Franchise Trust Score · P1 · M

### 3.1 Goal
A 0–100 per-franchise composite + band so HQ reviews worst-first, surfaced as a
sortable column in the Processor Register.

### 3.2 Pure lib (mirror `trustScore`)
```ts
// src/lib/franchise/trust-score.ts
export type FranchiseTrustInputs = {
  dpa: "active" | "expiring" | "expired" | "none"; // from VendorDpa.status
  attestation: "fresh" | "stale" | "missing";       // from latest FranchiseAttestation
  evidenceCoverage: number; // 0..100 — attested items w/ evidence
  openIssues: number;       // count of open findings/overdue items
};
export function franchiseTrustScore(i: FranchiseTrustInputs): number; // 0..100, clamped
export function franchiseBand(score: number): "high" | "med" | "low";
```
- Weighting (initial, tunable): DPA 40% · attestation freshness 35% · evidence 20% · −penalty for open issues 5%. Deterministic + unit-tested like `trust-score.test.ts`.
- **Freshness rule:** `fresh` if latest `submittedAt` within review window (e.g. ≤ 365d and `dueAt` not past); else `stale`; none → `missing`.

### 3.3 Reuse
- `VendorDpa.status` (DpaStatus), `FranchiseAttestation` (§1), evidence counts via existing evidence queries.
- Scoring/clamp idiom from `src/lib/program/trust-score.ts`.

### 3.4 Compute strategy
- **Compute-on-read** in the Processor Register query (like `getControlsBoard`) — no stored field initially; optional cached `Vendor.trustScore Int?` later if sorting at 200+ rows needs it.

### 3.5 API / UI
- Extend `GET /api/.../processors` (or the register query) to return `{ score, band, factors }` per franchise.
- Processor Register table: new **Score** column (sortable), band chip, factor tooltip. Matches the doc's Kolkata-01 (91) / Delhi-08 (42) example.
- Mission Control / EN-7 heat map can read the franchise score aggregate.

### 3.6 Test plan
- **Unit:** boundary cases (all-good → ~100; no DPA + missing attestation → low band; expiring vs expired deltas; openIssues penalty).
- **Integration:** register query returns score per franchise; recompute reflects a DPA status change.
- **Snapshot:** band thresholds stable.

### 3.7 Dependencies / acceptance
- Depends on §1 + (ideally) EN-2 attestations existing. **Done when:** every franchise shows score + factors, sortable, recomputing on DPA/attestation change.

---

## 4. EN-10 — Store Manager Workspace · P1 · L

### 4.1 Goal
A `STORE_MANAGER` role scoped to one `StoreLocation`, seeing only **My Store /
My DSRs / My Evidence / My Attestations** — pushes action to 300+ stores without HQ load.

### 4.2 Schema
- `Role` += `STORE_MANAGER`; `User.storeLocationId String?`.
- `DsrRequest.originStoreLocationId String?` (EN-3 tag) so "My DSRs" filters by store.
- Evidence already has an owner/uploader; scope via store assignment.

### 4.3 Authorization (mirror `edit-access.ts`)
```ts
// src/lib/store/scope.ts
export type StoreScope =
  | { user: AuthedUser; storeLocationId: string }
  | { error: string; status: number };
export async function requireStoreScope(): Promise<StoreScope>;
// resolves user; if role !== STORE_MANAGER → 403; if no storeLocationId → 403;
// returns the store id every query MUST filter on. Never mints a stray org.
export function assertSameStore(scope, rowStoreLocationId): boolean;
```
- HQ roles (ADMIN+) bypass to full org scope; STORE_MANAGER is hard-scoped.

### 4.4 Routes / views (all store-filtered)
| Surface | Source | Filter |
|---|---|---|
| `/store` (My Store) | Controls/posture for the location | `storeLocationId` |
| `/store/dsr` (My DSRs) | DSR console subset | `DsrRequest.originStoreLocationId = scope` |
| `/store/evidence` (My Evidence) | Evidence list | uploader/store = scope |
| `/store/attestations` (My Attestations) | store-level items | `storeLocationId` |
- Reuse existing console components; inject the store filter; hide cross-store nav.
- Roll-up: HQ region heat map (EN-7) + Mission Control aggregate store activity.

### 4.5 Test plan (isolation is the headline)
- **Unit:** `requireStoreScope` (wrong role → 403; missing store → 403; correct → store id); `assertSameStore`.
- **Integration:** STORE_MANAGER queries return only their store's DSRs/evidence/attestations; a cross-store id is rejected (no leakage) — mirror the consultant-isolation tests (S41-7/S42).
- **e2e:** seed 2 stores + 2 managers → each sees only their own; manager cannot open the other store's DSR; HQ sees both.
- **Negative:** direct API call with another store's id → 403.

### 4.6 Dependencies / acceptance
- Depends on §1 `StoreLocation` + EN-1 import + EN-3 DSR tag. **Done when:** a store manager logs in and can only see/act on their store, verified by isolation tests; HQ rollups unaffected.

---

## 5. Build order & effort

```
§1 Foundational schema (StoreLocation, FranchiseAttestation, Role+, User.storeLocationId)  [M]
   ├─▶ EN-10 Store Manager scope + views        [L]   (needs StoreLocation)
   ├─▶ EN-6  Franchise Trust Score lib + column  [M]  (needs VendorDpa + attestation)
   └─▶ EN-5  Campaign + tokened attestation form [L]  (needs EN-2 form + tokens)
```
Recommended: land §1 first, then EN-10 and EN-6 in parallel, EN-5 last (it consumes the EN-2 form + token plumbing). All three fit **Sprint 0** of the rollout; EN-6's column and EN-5's board light up in Waves 1–3.

---

## 6. Cross-cutting requirements
- **Tenant isolation:** every new query is `orgId`-scoped; STORE_MANAGER additionally store-scoped. Add isolation tests, not just happy-path.
- **Audit:** `writeAudit` on campaign create/remind, attestation submit/review, store-manager actions.
- **Gating:** all surfaces under `governance` (+ Enterprise role model); STORE_MANAGER is a role, not a plan flag.
- **File safety:** attestation uploads via the existing `storage.ts` guards (`isAllowedType`, `MAX_EVIDENCE_BYTES`, path-traversal) + `nosniff` on read (per the S44 hardening precedent).
- **i18n:** en + hi keys for new surfaces.
- **Verify gate:** `tsc` · `lint` · `vitest` · `build` · `prettier` on new files; live walkthrough per enabler.

---

## 7. Open questions (decide before build)
1. **Franchise identity** — confirm `Vendor(type:"franchise")` linked from `StoreLocation.vendorId` vs a dedicated model. (Spec assumes the former — least new surface.)
2. **Score weights** — sign off EN-6 weighting (DPA 40 / attestation 35 / evidence 20 / issues −5).
3. **Region taxonomy** — fixed East/West/North/South or customer-defined `region` strings?
4. **Store Manager auth** — SSO group → role mapping, or manual assignment of `storeLocationId`?
5. **Campaign channel** — email only at launch (reuse mail infra), or SMS/WhatsApp later?
