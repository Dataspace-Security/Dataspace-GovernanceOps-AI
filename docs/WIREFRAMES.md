# UI/UX Wireframes — Dataspace GovernanceOps AI

> Low-fidelity ASCII wireframes for the key screens (MVP-first). Design system:
> existing tokens (violet `#5624d0`, Inter, cards/`rounded-card`, lucide icons).
> Top nav (logged in): **Dashboard · Compliance · Governance · AI Copilot ·
> Reports · Training · Billing · [Admin]**.

---

## 1. Marketing landing (`/`)
```
┌───────────────────────────────────────────────────────────────┐
│ ◇ Dataspace GovernanceOps AI      Features Pricing Login [Sign up]│
├───────────────────────────────────────────────────────────────┤
│   Assess. Remediate. Train. Stay compliant.                    │
│   AI-powered multi-framework GRC — DPDP, ISO, RBI, SEBI.        │
│   [ Start free ]   [ Book a demo ]                              │
│                                                                │
│   [DPDP] [ISO 27701] [RBI] [SEBI] [Accessibility] ← frameworks │
│   ── One assessment. Every framework. ──                       │
│   ┌─ Assess ─┐ ┌─ AI Copilot ─┐ ┌─ Govern ─┐ ┌─ Report ─┐      │
│   FAQ · Footer                                                  │
└───────────────────────────────────────────────────────────────┘
```

## 2. Pricing (`/pricing`)
```
┌───────────────────────────────────────────────────────────────┐
│  Simple SaaS pricing            [ Monthly | Annual (2 mo free) ]│
│  ┌ Free ──────┐ ┌ Starter ───┐ ┌ Professional ┐ ┌ Enterprise ┐ │
│  │ ₹0         │ │ ₹X/mo      │ │ ₹Y/mo  ★pop  │ │ Custom     │ │
│  │ Academy ✓  │ │ Unlimited  │ │ + AI Copilot │ │ + Approval │ │
│  │ 1 assess.  │ │ assess.    │ │ + Governance │ │ + SSO/brand│ │
│  │ [Start]    │ │ [Choose]   │ │ [Choose]     │ │ [Contact]  │ │
│  └────────────┘ └────────────┘ └──────────────┘ └────────────┘ │
│  Consultant / Partner → multi-client white-label  [Talk to us] │
│  Framework add-ons: ISO · RBI · SEBI · CERT-In · PCI           │
└───────────────────────────────────────────────────────────────┘
```

## 3. AI Compliance Interview (`/compliance/new` — default)  ★USP
```
┌───────────────────────────────────────────────────────────────┐
│  New Assessment            [ ⚡ AI Interview | ✎ Use form ]      │
├───────────────────────────────────────────────────────────────┤
│  Framework(s): [✓ DPDP] [ ISO 27701] [ RBI] [ SEBI]            │
│ ┌───────────────────────────────────────────────────────────┐ │
│ │ 🤖  What type of company are you?                          │ │
│ │ 🧑  Stock broking                                          │ │
│ │ 🤖  Do you collect PAN or Aadhaar?                         │ │
│ │ 🧑  Yes, both                                              │ │
│ │ 🤖  Noted → KYC vendor controls + sensitive-data controls │ │
│ │     added. Do you use a third-party KYC provider?         │ │
│ │ 🧑  [ type a reply… ]                            [ Send ▸ ]│ │
│ └───────────────────────────────────────────────────────────┘ │
│  Progress: Profile ▓▓▓░ · Scope ▓▓░░ · Data flow ▓░░░          │
│  (building: profile · scope · RoPA · vendors live on the right)│
└───────────────────────────────────────────────────────────────┘
```

## 4. Profiling wizard (form fallback)
```
Step ●──●──○  (1 Company · 2 Departments · 3 Data)
┌───────────────────────────────────────────────────────────────┐
│ Company: [__________]  Industry: [▼ Stock Broking]            │
│ Employees: [▼ 250–1000]  Revenue: [▼ …]  Website: [____]      │
│ Regulated by:  [✓RBI] [✓SEBI] [ IRDAI] [ Telecom] [ Health]  │
│ Customers: (•)B2C ( )B2B ( )Both                              │
│ Data subjects: [✓Employees][✓Customers][ Vendors][ Partners] │
│                                   [ Back ]   [ Next ▸ ]        │
└───────────────────────────────────────────────────────────────┘
```

## 5. Checklist + Evidence (`/compliance/[id]/checklist`)
```
┌───────────────────────────────────────────────────────────────┐
│ Acme Broking · DPDP 64% ISO 58% · 🟡 Rule-based  [⚡Enhance AI] │
│ Tabs: Checklist | Classification | Gap | Action Plan | Risk |  │
│       Data Flow | RoPA | Vendors | Systems | Maturity | Reports│
├───────────────────────────────────────────────────────────────┤
│ ▿ Governance (7)                                   ▓▓▓▓░ 70%   │
│   [✓] Privacy Policy Published      DPDP s.5  ISO 6.2  HIGH    │
│       Status:(•)Impl ( )Partial ( )No ( )N/A                  │
│       Evidence: 📎 privacy-policy-v2.pdf  ● Verified  [+ link] │
│   [!] Consent Framework   ⛔ blocked by "Privacy Policy"  HIGH │
│   [ ] Grievance Officer            DPDP s.13          MED      │
│ ▸ Consent (12)   ▸ Rights (11)   ▸ Security (17) …             │
└───────────────────────────────────────────────────────────────┘
```

## 6. Executive Dashboard (`/dashboard`, CXO)
```
┌───────────────────────────────────────────────────────────────┐
│  DPDP Readiness                 Readiness Estimator            │
│      ┌─────────┐                Effort:   Medium               │
│      │   72%   │  ▲ +8% MoM     Timeline: 120 days             │
│      └─────────┘                Budget:   ₹3L–₹5L              │
│  Maturity: L2 → target L4                                      │
│  By framework: DPDP 72% · ISO 64% · RBI 58% · SEBI 61%        │
│  Top Risks                         Benchmark                   │
│   • No Consent Mgmt   HIGH          You 72%  vs  Industry 61%  │
│   • No Retention Pol. HIGH          [▓▓▓▓▓▓▓░] above average   │
│   • No Vendor Review  MED                                      │
│  Open gaps: 18  · Remediation: 42% closed                     │
└───────────────────────────────────────────────────────────────┘
```

## 7. Risk Heat Map (`/compliance/[id]/risk`)
```
   Likelihood
     High │  ·    ▢2   ▣5      ▣ = red (critical)
     Med  │  ▢1   ▣4   ▢3      ▢ = amber
     Low  │  ▣3   ▢1   ·       · = green
          └────────────────►
            Low   Med   High   Impact
   Click a cell → list of controls in that risk band
```

## 8. Management Action Plan (`/compliance/[id]/action-plan`)
```
┌───────────────────────────────────────────────────────────────┐
│ Management Action Plan         [ Accept all → create tasks ]   │
│ Priority │ Activity            │ Owner       │ Due     │ ✓     │
│ Critical │ Privacy Policy      │ Legal       │ 30 days │ [▢]   │
│ High     │ Consent Framework   │ IT          │ 45 days │ [▢]   │
│ Medium   │ Vendor Review       │ Procurement │ 60 days │ [▢]   │
│ → Accepting an item creates a tracked Remediation Task        │
└───────────────────────────────────────────────────────────────┘
```

## 9. Remediation Tracker (`/compliance/[id]/remediation`)
```
 Open 11 · In progress 4 · Closed 12      ▓▓▓▓▓░░ 42%
┌───────────────────────────────────────────────────────────────┐
│ Control          Owner     Due      Status        Evidence    │
│ Consent Mgmt     IT/Ravi   30 Jun   [▼ In prog]   📎 upload    │
│ Retention Pol.   Legal     15 Jul   [▼ Open]      —            │
│ Vendor DPA       Proc.     20 Jul   [▼ Closed]    📎 dpa.pdf   │
└───────────────────────────────────────────────────────────────┘
```

## 10. RoPA (`/compliance/[id]/ropa`)
```
 Record of Processing Activities          [ Export Excel ] [ PDF ]
 Dept │ Data         │ Purpose     │ Legal basis│ Retention│ Owner
 HR   │ Emp records  │ Payroll     │ s.7(i)     │ 7 yrs    │ HR Head
 Sales│ Cust contact │ Service     │ Consent s.6│ Active+2y│ CRM Mgr
```

## 11. System Inventory (`/compliance/[id]/systems`)
```
 Asset & System Inventory                          [ + Add system ]
 System │ Owner   │ Data Type      │ Criticality │ Vendor
 CRM    │ Sales   │ Customer Data  │ High        │ Salesforce
 HRMS   │ HR      │ Employee Data  │ High        │ Darwinbox
 ERP    │ Finance │ Financial Data │ Critical    │ SAP
```

## 12. Consultant Workspace (`/compliance` as CONSULTANT)
```
┌───────────────────────────────────────────────────────────────┐
│  My Clients (12)                        [ + New client ]        │
│  Client          Readiness  Open gaps  Last assessed  Actions  │
│  Acme Broking    72% 🟢      18         2 days ago    [Open]    │
│  Zenith NBFC     54% 🟡      31         1 wk ago      [Open]    │
│  Orbit Capital   38% 🔴      47         today         [Open]    │
│  → Open client → run assessment → gap report → assign tasks    │
│    → track closure → white-label report                        │
└───────────────────────────────────────────────────────────────┘
```

## 13. Billing (`/billing`)
```
 Plan: Professional (annual)   Renews 12 Jun 2027   Seats 7/10
 [ Upgrade ] [ Downgrade ] [ Manage payment ]   Add-ons: [+ISO][+RBI]
 Invoices: 2026-06 ₹… [PDF] · 2025-06 ₹… [PDF]
```

## 14. Approvals (`/approvals`, Enterprise)
```
 Approval queue (maker-checker)
 Item                    Type        Stage              Action
 Acme DPDP Assessment    assessment  Compliance Review  [Approve][Reject]
 Retention Policy v3     policy      Manager Review     [Approve][Reject]
 Risk acceptance #44     risk        Compliance Review  [Approve][Reject]
```

## 15. Admin — Control Library (`/admin/controls`)
```
 Universal Control Library    Framework:[▼ All]  [ + New control ]
 Code  Title            Category   Maps to              Risk  Edit
 UC-01 Privacy Notice   Consent    DPDP·ISO·RBI·SEBI    HIGH  ✎
 UC-12 Vendor Assess.   Vendor     DPDP·ISO             HIGH  ✎
 → Edit control → manage FrameworkMappings (crosswalk) + questions
```

> Mobile: tabs collapse to a horizontal scroller; tables → stacked cards;
> dashboard widgets stack single-column. Dark/light theme via existing tokens.
