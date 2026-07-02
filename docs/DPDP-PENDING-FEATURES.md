# DPDP — Pending Features: Detailed Workflows

> **Scope.** The DPDP product already operationalises consent, data-principal
> requests, breach incidents, processor DPAs, DPIA, data/RoPA/system registers,
> personnel + training, regulatory watch, and the audit pack — and the 250-Q
> control library _assesses_ the whole Act. This document specifies the **eight
> operational gaps** (plus two minor ones) found in the gap analysis: obligations
> that are today only a _flag_ or an _assessment question_, with no tool to
> actually _do_ them.
>
> **No code** — this is a build + operational-workflow spec.

## House conventions every feature follows

- **Surface:** a console at `/governance/*`, added as a tab in the Governance
  hub (`DPDP_HUBS` in `workspace-hubs.ts` → `WorkspaceHubTabs`). Premium
  `PageHeader` + `MasterDetail`/`Drawer` pattern.
- **APIs:** org-scoped, **plan-gated** (`governance` feature), **audited**
  (`writeAudit`), zod-validated, IDOR-safe (`where: { id, orgId }`) — per the
  security-pass conventions.
- **Pure logic:** `src/lib/<area>/*.ts` with colocated vitest (no prisma mock —
  pure functions only, the house testing rule).
- **Fold-ins:** Audit Pack (PDF section + CSV), Compliance Calendar (due dates),
  Action Center (overdue items), Governance-hub health rollup, and Trust Center
  where principal-facing.
- **AI** (where useful): optional, schema-validated, with a deterministic
  fallback so it works with **no API key** (the S31 discipline).
- **i18n:** English + Hindi (real translations).
- **Verify:** `npm run ci` (prettier/eslint/tsc/vitest) + `npm run build` + live
  walkthrough; e2e where a golden path exists.

## Priority & sequencing

| Phase | Feature | DPDP basis | Size |
| ----- | ------- | ---------- | ---- |
| **P1** | 1. Retention & auto-erasure | §8(7) + Rules | M |
| **P1** | 2. Breach-notification artifacts | §8(6) + Rules | M |
| **P1** | 3. Children's data & verifiable parental consent | §9 + Rules | M–L |
| **P2** | 4. DPO / data-protection contact | §8(9), §13 | S |
| **P2** | 5. Significant Data Fiduciary (SDF) module | §10 | M |
| **P3** | 6. Cross-border transfer control | §16 | M |
| **P3** | 7. Itemized, multi-language privacy notice | §5 + Rules | M–L |
| **P3** | 8. Consent Manager integration | §6(7)–(9) + Rules | M (stub) |
| Minor | 9. Grievance officer & escalation | §13 | S |
| Minor | 10. Nominee register | §14 | S |

**Dependencies:** #5 SDF needs #4 DPO (and reuses DPIA). #7 notice builds on the
S32 notice-versioning/re-consent. #3 extends the consent-collection flow. #8
needs an external Consent Manager → ship a connector **stub** first (mirrors the
L-1/L-2 OAuth-connector scaffolding).

```
P1: Retention ─► Breach-notify ─► Children's consent
P2: DPO contact ─► SDF module        (+ grievance, nominee alongside)
P3: Cross-border ─► Multi-lang notice ─► Consent Manager (stub)
```

---

## 1 — Retention & auto-erasure

**DPDP basis.** §8(7): erase personal data once the purpose is served / consent
withdrawn (and cause processors to do the same). Rules prescribe fixed retention
for certain classes (e.g. ~3 years for large e-commerce / online-gaming / social-
media intermediaries).

**Current state.** `DataStore.retentionDays` and `RopaEntry.retention` are
_recorded_, but nothing acts on them — no erasure worklist, no trigger.

**Operational workflow**

1. Admin defines **retention policies**: scope (data category / store / RoPA
   purpose), a period, and a **trigger** — _purpose-served_, _consent-withdrawn_,
   _fixed-duration_, or _legal-hold_.
2. A nightly **cron** computes each store/record's _erase-by_ date
   (last-activity or collection date + period) and builds a **"Due for erasure"**
   worklist (overdue / due-soon).
3. The DPO reviews each due item and chooses: **Erase** (record the action +
   evidence), **Extend** (with written justification → audited), or **Place legal
   hold** (pauses the clock).
4. A **consent withdrawal** (existing consent console) auto-creates an erasure
   task for that principal's affected purposes.
5. Everything is logged; due dates flow to the **calendar**, overdue items to
   **Action Center**, and a retention register folds into the **Audit Pack**.

**Data model.** `RetentionPolicy` — org, name, scope-kind, target-ref, period-
days, trigger, legal-hold default. `RetentionAction` (log) — org, subject-ref,
action (erase / extend / hold / release), reason, actor, timestamp. Reuse
`DataStore.retentionDays` + `childrensData`.

**APIs.** `/api/governance/retention` (policy CRUD); `…/retention/[id]/action`
(erase / extend / hold); cron `/api/cron/retention-sweep` (CRON_SECRET) to
recompute due items + raise Action-Center entries.

**Surface.** `/governance/retention` tab — MasterDetail: policies list + a "Due
for erasure" filter on the left; policy editor / due-items with per-item action
drawer on the right.

**Pure lib.** `lib/governance/retention.ts` — `eraseByDate(collectedAt, period,
trigger)`, `dueState(eraseBy, now)`, `summarizeRetention(items)` + tests.

**Phases.** P0 model + lib + tests → P1 policy console → P2 due-worklist +
actions + cron → P3 calendar/Action-Center/Audit-Pack fold → verify.

---

## 2 — Breach-notification artifacts

**DPDP basis.** §8(6) + Rules: on a personal-data breach, **intimate the Data
Protection Board** and **each affected Data Principal** without delay; file a
detailed report to the Board within the prescribed window (72h-class) covering
nature, scope, timing, likely consequences, mitigation and contact.

**Current state.** Incident register + 72-h clock + CERT-In timeline exist; there
is **no generated Board intimation or affected-principal notice**, and no dispatch
tracking.

**Operational workflow**

1. From an existing **Incident** (breach), the user clicks **"Prepare
   notifications."**
2. **Scope step:** select affected data categories and the affected-principal
   set (count or list, pulled from data stores / consent records).
3. The system **generates artifacts** pre-filled from the incident: (a) **Board
   intimation** — initial + 72-h detailed report; (b) **affected-principal
   notice** — plain language. Optional AI drafts the narrative (fallback-safe).
4. The user reviews/edits, marks the Board intimation **sent** (record
   reference/ack), and **dispatches** the principal notices (export list / email).
5. The **detailed-report clock** (reuse the incident 72-h logic) tracks the Board
   deadline; **calendar** + **Action Center** surface it.
6. Artifacts + dispatch log attach to the incident and fold into the **Audit
   Pack** breach section.

**Data model.** Extend `Incident`: affected-categories, affected-count,
board-intimated-at, board-ref, detailed-report-due-at, detailed-report-submitted-
at. New `BreachNotice` — incident, kind (board-initial / board-detailed /
principal), status, sent-at, ref, recipient-count, content.

**APIs.** `/api/incident/[id]/notifications` (generate / update / mark-sent),
reusing the incident PATCH guards.

**Surface.** A **"Notifications"** section/drawer on the incident detail page:
artifact list + generate + status + dispatch.

**Pure lib.** `lib/incident/notify.ts` — `detailedReportDue(detectedAt)`, notice-
content builder (template, `winAnsi`-safe for PDF), `summarizeBreachNotice` +
tests.

**Phases.** P0 schema + lib + tests → P1 generate + review → P2 dispatch/track +
clocks → P3 incident-timeline / calendar / Audit-Pack fold (+ optional AI draft)
→ verify.

---

## 3 — Children's data & verifiable parental consent

**DPDP basis.** §9: obtain **verifiable consent of a parent/guardian** before
processing a child's data; **no tracking, behavioural monitoring, or targeted
advertising** to children; the same guardian rule for persons with disability.

**Current state.** Only booleans (`CompanyProfile.processesChildren`,
`DataStore.childrensData`) + assessment questions — no guardian-consent capture,
age-gating, or child-restriction controls.

**Operational workflow**

1. Admin marks which **purposes / stores involve children**, sets the
   **age-of-consent** (default 18) and the **verification method**.
2. The **public collection flow** (extends `consent/[token]`): if the subject is
   a child, capture age/declaration → route to a **guardian-verification** step
   (guardian identity + verifiable consent; method pluggable — attestation/stub
   now, DigiLocker-style later).
3. The guardian provides verifiable consent → a `ConsentEntry` is recorded with
   **guardian linkage + verification evidence**.
4. A **"Children's data"** console view lists child-data purposes and guardian-
   consent status, flagging any purpose **lacking verifiable parental consent**.
5. A **child-restriction control** blocks targeted-advertising / tracking
   purposes for children (policy attestation + a checklist gate).
6. Folds into the **Audit Pack** (children's-data register) and the hub
   (attention when child data lacks guardian consent).

**Data model.** Extend `ConsentEntry`: subject-is-minor, guardian-name, guardian-
contact, verification-method, verified-at. Extend `CompanyProfile`:
age-of-consent, child-verification-method. Purpose-level child-data flag.

**APIs.** Extend the public consent-collection POST; a guardian-verification
token route; the console list query.

**Surface.** A **"Children"** filter/section on `/governance/consent`; the
guardian step on the public consent page.

**Pure lib.** `lib/consent/children.ts` — `requiresGuardianConsent(purpose,
subjectAge, ageOfConsent)`, `guardianConsentStatus(entry)` + tests.

**Phases.** P0 schema + lib + tests → P1 console + flags + restriction gate → P2
public guardian-consent flow → P3 Audit-Pack / Trust-Center fold → verify.
**Note:** start verification as **attestation/stub**; treat real verifiable-
parental-consent (DigiLocker / token-to-guardian) as a follow-on.

---

## 4 — DPO / data-protection contact

**DPDP basis.** §8(9): publish the **contact of the DPO or person able to answer
questions** about processing. §10: an SDF must appoint an **India-based DPO who
reports to the board**.

**Current state.** No record/model ("DPO Copilot" is just the AI advisor name).

**Operational workflow**

1. Admin **designates** a DPO / data-protection contact: name, email, phone,
   India-based flag, reports-to-board flag, role (DPO / grievance officer /
   contact person).
2. The contact is **published** automatically in: the Trust Center (public), the
   privacy notice, the DPR/grievance intake pages, and the Audit Pack.
3. DPR/grievance requests **route** to the designated officer (assignment + SLA
   already exist).
4. The dashboard flags **"DPO not designated"** when required (e.g. SDF — see #5).

**Data model.** A small `DataProtectionContact` model — org, name, email, phone,
india-based, reports-to-board, role, published-at (supports multiple roles).

**APIs.** `/api/governance/contacts` CRUD (admin-gated, audited).

**Surface.** A compact section in Admin/Org settings (or a small console),
surfaced read-only on the Trust Center + intake pages.

**Pure lib.** `contactCompleteness(contact)` (validation/coverage helper) + test.

**Phases.** P0 model → P1 designate UI + publish surfaces → P2 wire into intake /
Trust / Audit Pack → verify. **Smallest item; a good warm-up and a dependency of
#5.**

---

## 5 — Significant Data Fiduciary (SDF) module

**DPDP basis.** §10: the Govt may classify **SDFs** by volume/sensitivity; an SDF
must appoint a **DPO** + an **independent Data Auditor**, conduct **periodic DPIA
& audit**, and take additional measures.

**Current state.** No SDF classification; the extra duties aren't triggered.

**Operational workflow**

1. Admin **sets SDF status** + basis (volume / sensitivity / sector).
2. Turning SDF **on unlocks/enforces** the extra obligations: DPO designated
   (#4), an **independent Data Audit** schedule, a **periodic DPIA cadence**
   (reuse the DPIA module), and data-minimisation / algorithmic-risk
   attestations.
3. An **"SDF obligations" checklist** tracks each duty with due dates + evidence.
4. Folds into readiness scoring, the **calendar** (audit/DPIA cadence), and the
   Audit Pack.

**Data model.** `CompanyProfile`: is-SDF + sdf-basis. New `DataAudit` — org,
period, auditor, status, report-ref, due-at (the independent audit). Reuse `Dpia`
for the periodic-DPIA cadence.

**APIs.** `/api/governance/sdf` (toggle + basis); data-audit CRUD.

**Surface.** `/governance/sdf` (or a governance card) — SDF status + obligations
checklist + the data-audit register.

**Pure lib.** `lib/governance/sdf.ts` — `sdfObligations(profile)` → checklist +
cadence; `sdfReadiness(state)` + tests.

**Phases.** P0 model + lib + tests → P1 classification + obligations checklist →
P2 data-audit register + cadence → P3 readiness/calendar/Audit-Pack fold → verify.

---

## 6 — Cross-border transfer control

**DPDP basis.** §16: the Central Govt may **restrict transfer** of personal data
to notified countries/territories (a negative list); a fiduciary must not
transfer to a restricted one.

**Current state.** The "Regions" console tracks locations / residency; there's no
restricted-country check or transfer-approval flow.

**Operational workflow**

1. Maintain a **restricted-countries list** (seeded from the govt negative list,
   admin-editable).
2. Data stores / processors / sub-processors **record their hosting/processing
   country** (extend existing region data).
3. The system **flags any transfer to a restricted country** → blocks or requires
   a justification + approval.
4. A **transfer register** captures source → destination country → legal basis →
   status, with a review workflow.
5. Folds into **RoPA** (transfers), the Audit Pack, and the hub (attention on
   restricted transfers).

**Data model.** Extend `DataStore` / `Vendor` / `SubProcessor` with country +
transfer-basis. `RestrictedCountry` list (seeded + editable). Reuse
`StoreLocation`.

**APIs.** `/api/governance/transfers` (or extend the store/vendor endpoints) +
the restricted-list admin endpoint.

**Surface.** A **"Transfers / residency"** view in the Regions console (register
+ flags); a restricted-list editor in Admin.

**Pure lib.** `lib/governance/transfers.ts` — `isRestricted(country, list)`,
`transferState(entry)`, `summarizeTransfers` + tests.

**Phases.** P0 model + lib + tests → P1 country capture + restricted list → P2
transfer register + flags → P3 RoPA / Audit-Pack fold → verify.

---

## 7 — Itemized, multi-language privacy notice

**DPDP basis.** §5 + Rules: the notice must be **itemized** (what data, purposes,
how to exercise rights, how to complain to the Board) and available in **English
or any Eighth-Schedule language**; the consent request must be accompanied by the
notice.

**Current state.** Consent _purposes_ exist and S32 added notice versioning /
re-consent; there's no published, itemized, multi-language notice document.

**Operational workflow**

1. Admin **builds the notice** from the consent purposes — itemized sections:
   data collected, purposes, rights + how to exercise, withdrawal, grievance,
   Board complaint, DPO contact (#4). **Versioned** (reuse S32).
2. **Translate** into selected Eighth-Schedule languages (AI translate + manual
   edit, schema-validated, fallback).
3. **Publish** to a public notice URL (token/public page), embed in consent
   collection + the Trust Center, with a language switcher.
4. On a **material change** → new version → **re-consent** trigger (reuse S32).

**Data model.** `PrivacyNotice` — org, version, status, published-at.
`PrivacyNoticeText` — notice, lang, content (one row per language). Link to
purposes.

**APIs.** `/api/governance/notice` (build / version / publish);
`…/notice/translate` (AI); public `/notice/[token]`.

**Surface.** `/governance/notice` editor (itemized sections + language tabs +
preview + publish); a public notice page with a language switcher.

**Pure lib.** `lib/governance/notice.ts` — `noticeCompleteness(sections)`,
required-language coverage + tests.

**Phases.** P0 model + lib + tests → P1 itemized editor + versioning → P2 multi-
language translate + public page → P3 consent / Trust / Audit fold + re-consent →
verify.

---

## 8 — Consent Manager integration

**DPDP basis.** §6(7)–(9) + Rules: a Data Principal may give/manage/withdraw
consent **through a registered Consent Manager** (interoperable, accountable to
the Board); the Rules set its registration / net-worth / obligations.

**Current state.** Not modeled.

**Operational workflow**

1. Admin **connects a Consent Manager** (select from a registry / configure
   endpoint + credentials).
2. Consent requests + withdrawals can be **routed through the CM** (a
   DEPA / account-aggregator-style flow): the app requests a consent artifact,
   the CM returns a **signed artifact**; withdrawals propagate back.
3. The **consent ledger** records CM-sourced artifacts (artifact id, CM id,
   signature) alongside direct consents.
4. The console shows CM connection status + CM-sourced vs direct consents.

**Data model.** `ConsentManager` — org, name, registration-id, endpoint,
credentials (encrypted at rest, per the connector pattern), status. Extend
`ConsentEntry`: source-CM, artifact-id, signature.

**APIs.** `/api/governance/consent-manager` (connect/config); a **signature-
verified webhook** for artifacts + withdrawals (the Razorpay-webhook
verification pattern — fail-closed).

**Surface.** A "Consent Manager" section in the consent console / Integrations.

**Pure lib.** artifact-signature verification + status helpers + tests.

**Phases.** P0 model + lib + tests → P1 connect/config UI → P2 artifact ingest +
withdrawal callback (signed) → P3 ledger / Audit fold → verify.
**Note:** real interop needs an external registered CM + the published spec —
ship the **connector stub** now (config + artifact ingest + signature verify),
go live when a CM is available (same philosophy as the L-1/L-2 OAuth scaffolding).

---

## 9 — Grievance officer & escalation (minor)

**DPDP basis.** §13: a Data Principal has the right to a readily-available
grievance-redressal mechanism.

**Current state.** Grievance is a DPR _type_ with a 7-day SLA; no dedicated
officer or escalation.

**Workflow / build.** Designate a grievance officer (from #4); add an
**escalation ladder** + **overdue-escalation** on the existing `/governance/dpr`
console (reuse the DSR event timeline + SLA lib). Pure helper for escalation
state + tests. **Size: S.**

---

## 10 — Nominee register (minor)

**DPDP basis.** §14: a Data Principal may **nominate** another to exercise rights
in the event of death or incapacity.

**Current state.** Nomination is a DPR _type_; no stored nominee record.

**Workflow / build.** A per-principal **nominee register** (principal → nominee
+ scope + capture date), surfaced on the DPR console and folded into the Audit
Pack. Small model + console section. **Size: S.**

---

## Cross-cutting checklist (every feature)

- [ ] Plan-gated (`governance`), org-scoped, audited, zod-validated, IDOR-safe.
- [ ] Pure logic extracted to `lib/<area>` with vitest (no prisma mock).
- [ ] Console tab wired into `DPDP_HUBS` governance hub + en/hi nav keys.
- [ ] Fold-ins: Audit Pack (PDF + CSV), Compliance Calendar, Action Center,
      Governance-hub health rollup, Trust Center (if principal-facing).
- [ ] Optional AI is schema-validated with a deterministic fallback (no-key safe).
- [ ] `npm run ci` + `npm run build` green; live walkthrough; e2e for golden paths.

_Document owner: GovernanceOps. Source: DPDP gap analysis (DPDP Act 2023 + DPDP
Rules). Update the per-feature status line as each ships._
