# DPDP Governance IA (GOV-IA sprint)

Slims the DPDP **Governance** hub from 12 tabs to the **5 mandatory operational
duties**, relocates the rest (nothing deleted), and makes "mandatory" explicit
with a readiness banner. Grounded in the DPDP Act 2023 obligations of a Data
Fiduciary.

## Primary Governance bar — Lean 5 (universal duties)

| Tab | Route | DPDP basis |
|---|---|---|
| Data Requests | `/governance/dpr` | §11–14 principal rights & grievance (Grievance §13 + Nomination §14 fold in here) |
| Consent | `/governance/consent` | §6 consent; carries the §5 itemised notice (`ConsentPurposeDef.noticeBody` + re-consent) |
| Processors | `/governance/processors` | §8(2) processor only under valid contract |
| **Breach** *(was "Incidents")* | `/governance/incidents` | §8(6) personal-data breach notification |
| Retention | `/governance/retention` | §8(7) erase when purpose served / consent withdrawn |

Security safeguards (§8 reasonable security) stay in the **Controls** hub — not Governance.

## Records hub (new) — records of processing & inventory

DPIA `/governance/dpia` (§10) · Data Stores / RoPA `/governance/data-stores` ·
Personnel `/governance/personnel` (§8 training/access) · Regions
`/governance/regions` (§16).

## Audit & Trust hub (existing + 3 assurance surfaces)

Audit Readiness · Trust Center · Insights · **Evidence** `/governance/evidence`
· **Monitoring** `/governance/monitoring` · **Regulatory** `/governance/regulatory`.

## Mandatory-obligations readiness banner (GOV-8)

A compact ✓/✗ strip on the `/governance` landing — one line per **universal**
duty, each linking to where it's managed. Data-driven where the data exists;
duties whose feature isn't built yet render **"Not configured"** and deep-link to
where they will live:

| Duty | §  | Signal |
|---|---|---|
| Itemised notice published | §5 | a consent purpose has a notice body |
| Consent recorded | §6 | ≥1 consent purpose defined |
| Processor DPAs in place | §8(2) | no DPA gaps (n/a if no processors) |
| Breach notifications current | §8(6) | no overdue breach notices |
| Retention policy set | §8(7) | ≥1 retention policy |
| Data-request intake live | §11–14 | DPR console available |
| **DPO / contact designated** | §8 | *Not configured → DPO sprint #529-531* |
| **Grievance officer set** | §13 | *Not configured → GRV sprint #548* |
| **Nomination offered** | §14 | *Not configured → NOM sprint #549* |

## Conditional duties — shown only when the org profile triggers them (GOV-9)

| Duty | §  | Trigger (`CompanyProfile`) |
|---|---|---|
| Children's data (verifiable parental consent, no tracking) | §9 | `processesChildren` |
| Significant Data Fiduciary duties (India DPO, independent audit, periodic DPIA) | §10 | `likelySDF` |
| Cross-border transfers | §16 | `crossBorder` |

Underlying features for the unbuilt duties ship in their own pending sprints
(DPO #529-531, GRV #548, NOM #549, NOT #540-543, CHL #525-528, SDF #532-535,
XBT #536-539). GOV-IA only reserves their homes and surfaces readiness.

## Routing & matching

- `/governance` becomes a **slim landing** (readiness banner + the 5 primary
  consoles as cards) — replaces the previous redirect to `/governance/dpr`.
  Routes are otherwise unchanged, so no redirects are needed for relocated pages.
- Hub/tab resolution switches to **longest-prefix matching** (`hubForPath`) so a
  broad landing href like `/governance` no longer swallows sibling sub-hub paths
  (`/governance/evidence` → Audit & Trust, `/governance/dpia` → Records).
- ISO & SEBI workspaces are untouched.
