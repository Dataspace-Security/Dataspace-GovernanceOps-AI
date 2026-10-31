# End-to-end framework review — DPDP · SEBI CSCRF · ISO 27001

Date: 2026-10-31 · Build: `1fab523` on production · Reviewed as super admin on the demo org
(`seed-org-demo`) plus an org-admin test account. Evidence: rendered page text + full-page
screenshots of 45 journey pages, cross-checked against `src/lib/{assessment,compliance,program,sebi,iso,dsr,incident}`.

Severity: **Critical** = wrong/misleading regulatory output or broken journey · **High** = materially
misleading numbers or missing mandatory element · **Medium** = UX/consistency · **Low** = polish.

---

## 1. Cross-cutting (all frameworks)

| # | Sev | Where | Finding | Recommendation |
|---|-----|-------|---------|----------------|
| X1 | High | Assessment (all) | Every question **defaults to "Not impl."**; an untouched assessment is indistinguishable from one answered negatively. Readiness 4 % with 10/290 answered reads as "we assessed and failed". | Add an explicit `unanswered` state (null status); score only answered items, show "answered coverage" separately. |
| X2 | High | Mission Control | Contradictory panels: "50 critical controls — action required" / "282 open gaps" next to **"Action items: Nothing needs your attention right now"**. `getTodaysPriorities` window misses the generated +30/+60/+90-day tasks. | Feed the panel from the Action Center's top N by priority, not only "due soon". |
| X3 | High | Mission Control, Board | **Compliance Journey marks Profile / Assessment / Gap Analysis "completed"** at 3 % progress — `dashboard.ts` uses existence checks (`assessments.length > 0`, `items.length > 0`). | Use completion thresholds (e.g. ≥ 80 % answered) and show "in progress". |
| X4 | High | Action Center, SEBI Tasks | Plan rows are generated on every render with `Date.now() + 30/60/90` (`action-center.ts:141`) — due dates roll forward daily and can never become overdue; no owner. | Persist tasks when the plan is accepted; freeze due dates; require/assign owner. |
| X5 | Medium | Action Center | KPI tiles Critical 11 + High 0 + Medium 12 ≠ "Open actions (50)" — Low rows uncounted. | Add Low tile / total. |
| X6 | Medium | Mission Control | **"AI Insights" shows the raw audit feed** ("iso vulnerability create 2026-10-31"). | Either real insights (regulatory impacts, score deltas) or rename to "Recent activity". |
| X7 | Medium | Mission Control, Board | "Franchise estate 3/250 entities · 3 unprovisioned" appears for a single-org tenant. | Show only when `managedEntityCap > 0`. |
| X8 | Medium | Frameworks catalog | "~60 days / ~120 days" labelled **Readiness**; "100 % Owned by your organisation" is filler. | Label "Typical time to ready"; drop/replace the stat. |
| X9 | Medium | Trust score | Benchmarks ("Avg 55 · Top 10 % 78") come from `BenchmarkSnapshot`; fine, but unexplained next to a score of 3. | Tooltip explaining cohort + k-anonymity. |
| X10 | Low | All | Three different "readiness" numbers for DPDP on adjacent pages (assessment 4 %, obligations register 45 %, audit readiness 4 %, Mission Control 4 %/trust 3). | Name them distinctly: "Control readiness", "Duties in place", "Audit readiness", "Trust score". |

---

## 2. DPDP Act 2023

| # | Sev | Where | Finding | Recommendation |
|---|-----|-------|---------|----------------|
| D1 | **Critical** | Assessment roadmap / Action Center | The DPDP control catalog has **one "control" per Act section, including sections that impose nothing on a Data Fiduciary**: S18 Processing by State, S20 Exemptions, S21 Voluntary Undertaking, S22 Penalties, S23 Offences, S24 Appeals, S25 Appellate Tribunal, S26 Misc, S27 Power to make Rules, S28 Directions, S29 Transitional, S30 Repeal. They inflate the 290-question count, depress readiness and produce tasks like "Implement Repeal (S30)". | Remove or mark N/A-by-default; keep only duty-bearing sections (4–10, 11–14 rights, 16, 33 penalty *awareness* at most as info). |
| D2 | **Critical** | Assessment | **"210 blocked" of 290 questions** on first open — dependency gating (`dependency.ts`, prerequisite score < 50) locks 72 % of the assessment behind UC-GOV-01. A first-time admin hits a wall and reads it as broken (the user reported exactly this). | Make dependencies advisory (badge + "suggested order"), never block answering; or auto-unlock when the prerequisite is *answered*, not scored ≥ 50. |
| D3 | High | Roadmap codes | Codes shown as "(S10) Grievance Redressal", "(S13) Breach Notification", "(S16) DPO" — **look like Act sections but are internal serials** (grievance = s.13, breach = s.8(6), DPO = s.10(2)(a)). A lawyer will flag this immediately. | Drop the "(S##)" suffix or show the real section reference (the obligations register already has correct §). |
| D4 | High | Governance overview | "§8(2) Processor contracts — **In place** — No processors engaged" and "§8(6) Breach notification ready — In place — No overdue breach notifications" (no incidents, no plan). Absence of data is scored as compliance. | Status "Not applicable (declare no processors)" / "Not evidenced" until a response plan, owner and test are recorded. |
| D5 | High | Data Principal Requests | Subtitle says **"statutory SLA"**; the Act/Rules fix no 30-day rights SLA (fiduciary publishes its own; grievances ≤ 90 days per Rules 2025). Defaults 30 d / 7 d are stricter internal targets. | Wording: "your published response window (statutory maximum: 90 days for grievances)". Keep override. |
| D6 | Medium | Consent | Demo data "Test@g.com" rows visible in production demo; "Consent Manager" console name collides with the Act's registered *Consent Manager* entity. | Clean demo data; rename console to "Consent records / ledger" and reserve "Consent Manager" for the registered-entity integration. |
| D7 | Medium | Assessment header | "Effort High · Timeline 180 days · Budget ₹8L–₹20L" are heuristic estimates presented as facts. | Label "Estimate" with a tooltip on method. |
| D8 | Medium | Governance | RoPA empty with "Generate from scope" — generated entries are not marked as drafts. | Draft flag + review step (same pattern as ISO C2). |
| D9 | Low | Notice | Translations offered: 7 languages; Act allows any Eighth-Schedule language (22). | Add the remaining 15 or note the limitation. |
| D10 | Low | Compliance list | Org names "fcgh / cghj" in the demo tenant. | Rename demo org to something presentable. |

**Correct:** §5 notice contents incl. Board complaint route and multi-language publish; consent ledger with grant/withdraw; 72-hour Board breach clock with 24-h warning; SDF §10 duties (DPO, independent auditor, DPIA/audit cadences); retention worklist tied to data stores; cross-border register; public intake/notice/consent embeds.

---

## 3. SEBI CSCRF

| # | Sev | Where | Finding | Recommendation |
|---|-----|-------|---------|----------------|
| S1 | **Critical** | `/sebi/tasks` | Page titled "Tasks from your SEBI CSCRF action plan" **lists all 50 DPDP tasks** (Privacy Notice, Consent…, "Penalties (S22)"). `action-center.ts` never filters plan rows by `assessment.frameworkIds` when `scope === "assessment"`. | Add the framework filter in the plan loop. |
| S2 | **Critical** | `/sebi/obligations`, `/sebi/calendar` | With **no RE profile saved**, pages state "Scoped to your RE category: MII — 17 obligations" because `getSebiCategory().catch(() => "mii")`. A small broker is shown half-yearly third-party CCI, CART, red-teaming as *their* duties, while `/sebi` says "declare your RE type first". | Gate on profile like the hub/assessment pages, or banner "No profile — showing full MII scope for reference". |
| S3 | High | Obligations | **Cyber-audit cadence wrong for MIIs/Qualified REs** — register says annual; `cyber-audit.ts` (Table 21) says at least twice a year for MII/Qualified (and Mid/Small with IBT/Algo). | `cadenceByCategory: { mii: half_yearly, qualified: half_yearly }`, honour IBT/Algo flag. |
| S4 | High | Obligations | **No periodic VAPT obligation** — only event-driven (release / commissioning / revalidation). The calendar never shows the annual VAPT. | Add `vapt_periodic` with category overrides (verify MII frequency in the circular). |
| S5 | High | CCI workbook | Index divides by weight of *measured* parameters only — one 2 % parameter at 100 % gives CCI 100 "Exceptional"; copy says "real filing value". | Unmeasured = 0 for the filing value; block "snapshot into filing" until 23/23 measured; keep normalised figure as "indicative". |
| S6 | High | Obligations | Applicability derived from linked standard codes: MD/CEO declaration **disappears for Self-certification REs** (the category whose whole route is an MD/CEO self-cert), while third-party cyber audit still shows for them despite the "exempt from PR.IP.S14" note. | Explicit `appliesTo` category list per obligation. |
| S7 | High | Calendar | Never-completed obligations all appear **due today** (12 items on capture date) while the register shows "Next due —"; quarterly dates drift by 91/182-day arithmetic (1/30, 5/1, 7/31…) instead of quarter-end + 15 days (15 Jan/Apr/Jul/Oct). | Anchor to statutory quarter/FY ends with calendar-month maths. |
| S8 | Medium | CCI workbook | "COMPUTED CCI · FAIL 0" with 0/23 measured. | "Not computed" until measured. |
| S9 | Medium | Profile | Defaults RE type "Stock Broker" + category "MII" (impossible pair); categorisation thresholds exist in code (`RE_CATEGORIZATION_CRITERIA`) but aren't surfaced. | No default; suggest category from type + AUM/UCC/folios with override. |
| S10 | Medium | Submissions | Completing a VAPT/cyber audit/obligation never queues the corresponding filing (report to Exchange ≤ 1 month etc.). Evidence → submission is a dead end. | Auto-create pending submissions from completions and quarterly cycles. |
| S11 | Medium | Obligations | Two overlapping SOC lines (Annual SOC efficacy report vs half-yearly SOC functional efficacy review) for the same Annexure-N activity. | Merge or distinguish third-party vs internal. |
| S12 | Medium | CCI, hubs | CCI pages not category-gated (Mid-size RE sees a workbook that "applies only to MIIs/Qualified"); sidebar lets users bypass the profile gate. | Category gate + "not applicable to your category" notice. |
| S13 | Low | Calendar | US date format (10/31/2026) vs ISO elsewhere; "Mark done" wraps; scope badges "128/128" called "indicative" in the footnote. | `en-IN` dates; widen column; cite table numbers. |
| S14 | Low | Demo | No SEBI profile/assessment/VAPT/audits in the demo org — every page is an empty state. | Seed a Qualified-RE demo. |

**Correct:** register cites standard codes + TOR clauses; CERT-In 6-h reporting; quarterly threat-intel within 15 days; Annexure-K 23 parameters with weights = 100 and Table-24 bands; Annexure-N SOC efficacy; VAPT/cyber-audit timelines (report ≤ 1 m, closure ≤ 3 m, revalidation ≤ 5 m); reporting authorities; categorisation thresholds and fixed-category entities in code.

---

## 4. ISO/IEC 27001:2022

| # | Sev | Where | Finding | Recommendation |
|---|-----|-------|---------|----------------|
| I1 | **Critical** | SoA | **"Draft 93 missing" writes AI/rule-generated justifications straight into the controlled SoA**; any non-empty justification counts as complete, so one click takes SoA 0 → 100 % and passes the Stage 1 gate. The no-API-key fallback text asserts "documented policy approved… operated as BAU, evidence retained" for controls with status *planned* and no owner — a false attestation in the document the CB reads line by line. | `draft/reviewedBy/At` on SoA rows; unreviewed drafts don't count; fallback must describe *intended* implementation; flag "AI-drafted, unreviewed" in UI and CSV. |
| I2 | High | Certification, Overview, Risks, CAPA | **Vacuous-truth gates**: with 0 risks / 0 SoA rows / 0 findings, Stage 1 = 33 % (✓ exclusions justified, ✓ risk treatment complete), Stage 2 = 38 % (✓ evidence current, ✓ NCs closed, ✓ residual risk accepted); "Risk coverage 100 %" beside 0 risks; CAPA "Closure rate 0 % · All closed". | Gates n/a until prerequisite exists; "—" for zero denominators. |
| I3 | High | Overview vs Certification | Two Stage-1 readiness numbers (0 % vs 33 %) from two models (`readiness.ts` weights vs gate counts). | One definition; label the other "documentation maturity". |
| I4 | High | Certification → Trust Center | Lifecycle stage is a free dropdown; selecting **"Certified" publishes a public "ISO 27001 Certified" badge with no certificate number/body/date/file**. | Require cert body + number + dates (+ file) before `certified`; show them publicly. |
| I5 | High | Management review | Inputs list misses 2022 §9.3.2 c) "changes in needs and expectations of interested parties"; gauge claims "100 % inputs covered". | Add the input, wire to Interested-parties register. |
| I6 | Medium | SoA / Policies | No sequencing: all 93 controls default applicable before any risk; bulk drafting runs with empty scope; applicability never derived from risk treatment (6.1.3 b/c). | Gate bulk drafting on scope + ≥ 1 scored risk; show risk-driven applicability. |
| I7 | Medium | Risks | Acceptance criteria hard-coded (≤4/≤9/≤15); no risk owner at creation (6.1.2 c 2). | Org-configurable matrix/appetite; owner required. |
| I8 | Medium | SoA | `applicable` checkbox and `not_applicable` status are two sources of truth. | Derive one from the other; validate server-side. |
| I9 | Medium | Overview | Annex A donut "0 % in SoA · Not yet scoped" contradicts SoA "93 of 93 applicable". | Label rows "justified / applicable". |
| I10 | Medium | Overview, Certification | Forecast defaults (45/90/120 days, `isDefault: true`) shown as targets. | Badge "illustrative" until data exists. |
| I11 | Medium | Documented info (7.5) | Index misses IS policy (5.2), risk assessment/treatment *process* docs (6.1.2/6.1.3), NC/corrective-action results (10.2), 4.1 issues record. | Extend and link to live registers. |
| I12 | Medium | Policies | Status → "approved" is a dropdown with no approver/date; AI/rule provenance not shown. | `approvedBy/At`, owner required, provenance badge. |
| I13 | Medium | Trust Center | Public page can be enabled at 0 % with badge "Programme established". | Require scope + authored SoA; honest early badge. |
| I14 | Low | Various | FAB overlapped Stage-2 chip (fixed in `1fab523`); SoA titles truncate w/o tooltip; "Clause 6.1 — Risk treatment" eyebrow on the register (should be 6.1.2/6.1.3); interested parties duplicated (free text on Scope vs register); surveillance/recert dates not derived (+12/+24/+36 m) nor pushed to the calendar; auditor independence (9.2.2 c) not checked. | As listed. |

**Correct:** SoA fields (applicability, justification, status, owner); residual-risk acceptance tied to a recorded residual; CAPA merges internal (major/minor/obs/OFI) and external findings; 10.1/10.2 split; surveillance annual / recert 3-year; Stage 1 vs Stage 2 split with deep-linked failing gates; deterministic-first generation for scope statement, audit plan, RTP, MR minutes, cert plan; hub order follows the standard.

---

## 5. Suggested fix order

1. **Regulatory-output bugs (1–2 days):** S1 framework filter · S2 profile gate · I1 SoA draft state · I4 certification evidence · D1 drop non-duty sections · D3 section labels · S3/S4/S6 cadences & applicability.
2. **Trust in numbers (2–3 days):** X1 unanswered state · I2 vacuous gates · X3 journey thresholds · X2 priorities feed · X4 persisted tasks · S5 CCI denominator · S7 calendar anchors · I3 single readiness model.
3. **Journey polish (ongoing):** D2 advisory dependencies · D4 evidence-based "in place" · S10 auto-submissions · I6/I7 sequencing & risk owners · X5–X10, S8–S14, I8–I14.

Production data note: all rows created by this review's automated sweep were removed; the demo org's `IsoManagementReview` "QA Sweep" record found by the ISO review has also been deleted.
