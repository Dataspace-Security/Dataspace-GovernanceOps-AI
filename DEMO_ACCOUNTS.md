# Demo Accounts — GovernanceOps AI

Production URL: https://governanceops.dataspacesecurity.com

All accounts use the same password: **`Password123!`**

---

## Super Admin

**Email:** superadmin@dpdp.test
**Name:** Super Admin
**Role:** SUPER_ADMIN
**Organization:** DSS Platform

**Features & access:**
- Frameworks — view all 3 (DPDP Act 2023, SEBI CSCRF, ISO/IEC 27001:2022)
- Consultant — full workspace (clients, capacity, readiness, trust scores)
- Group — cross-org management
- Billing — platform billing
- Admin — full admin panel:
  - Users (manage all users across orgs)
  - External auditors
  - Organisations
  - Licenses
  - Content
  - Control library
  - Regulatory Watch
  - Payments
  - Analytics
  - Audit log

**Full platform access across all organisations.**

---

## Admin

**Email:** admin@acme.test
**Name:** Ravi Admin
**Role:** ADMIN
**Organization:** Acme Corp

**Features & access:**
- Frameworks — view owned (DPDP Act 2023, ISO/IEC 27001:2022) + SEBI CSCRF available to buy/trial
- Group — org group management
- Billing — org billing
- Admin — org-level admin panel:
  - Dashboard
  - Users
  - External auditors
  - Organisations
  - Licenses
  - Content
  - Control library
  - Regulatory Watch
  - Payments
  - Analytics
  - Audit log

**Full org-level admin. Cannot access Consultant workspace or platform-level settings.**

---

## Consultant

**Email:** consultant@dataspace.test
**Name:** Priya Consultant
**Role:** CONSULTANT
**Organization:** DSS Platform

**Features & access:**
- Frameworks — view only
- Consultant — full workspace:
  - Add client
  - Capacity management (0 / 10)
  - Clients at risk
  - Items needing attention
  - Average readiness
  - Average trust score

**Cannot access Admin, Billing, or Group pages.**

---

## Member

**Email:** member@test.com
**Name:** Member User
**Role:** MEMBER
**Organization:** Acme Corp

**Features & access:**
- Frameworks — view owned frameworks only (DPDP Act 2023, ISO/IEC 27001:2022)
  - SEBI CSCRF shows "Ask an admin" to purchase

**Minimal access. Cannot access Admin, Billing, Consultant, or Group.**

---

## External Auditor

**Email:** auditor@test.com
**Name:** Auditor User
**Role:** EXTERNAL_AUDITOR
**Organization:** Acme Corp

**Features & access:**
- Audit portal — read-only access to controls and gaps for assigned frameworks

**No sidebar navigation beyond Audit portal. Framework engagements must be granted by org admin.**

---

## Visitor

**Email:** visitor@test.com
**Name:** Visitor User
**Role:** VISITOR
**Organization:** Acme Corp

**Features & access:**
- Frameworks — view only

**Most restricted role. No admin, billing, consultant, or audit access.**

---

## Role access matrix

| Feature | Super Admin | Admin | Consultant | Member | Auditor | Visitor |
|---------|:----------:|:----:|:----------:|:------:|:-------:|:-------:|
| Frameworks (owned) | All | Owned | View | Owned | — | View |
| Frameworks (buy/trial) | Yes | Yes | — | Ask admin | — | — |
| Consultant workspace | Full | — | Full | — | — | — |
| Group management | Yes | Yes | — | — | — | — |
| Billing | Yes | Yes | — | — | — | — |
| Admin panel | Full | Org-level | — | — | — | — |
| Audit portal | — | — | — | — | Read-only | — |
| Manage users | Yes | Yes | — | — | — | — |
| Manage auditors | Yes | Yes | — | — | — | — |
| Manage licenses | Yes | Yes | — | — | — | — |
| Manage content | Yes | Yes | — | — | — | — |
| Control library | Yes | Yes | — | — | — | — |
| Regulatory Watch | Yes | Yes | — | — | — | — |
| Payments | Yes | Yes | — | — | — | — |
| Analytics | Yes | Yes | — | — | — | — |
| Audit log | Yes | Yes | — | — | — | — |
