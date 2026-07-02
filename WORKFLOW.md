# DPDP Learning Platform — Workflow & Architecture Spec

> Status: **Approved decisions locked in** (v3). Awaiting go-ahead to convert into an implementation plan and start building.
> Last updated: 2026-06-05

A web platform that teaches the **Digital Personal Data Protection Act, 2023 (India)** through
reference-grade lessons, quizzes, scenarios, and a glossary. It includes a public marketing site,
**per-course payments via Razorpay**, user login (email/password + Google/Microsoft SSO),
role-based access (Learner / Admin / Super Admin), certificates, English + Hindi support, and
switchable themes/layouts. Single Next.js full-stack app backed by PostgreSQL.

---

## 0. Locked Decisions
| Decision | Choice |
|----------|--------|
| Market | **Both B2B and B2C** |
| Payment provider | **Razorpay** (India) |
| Pricing model | **Per-course, one-time purchase** (no subscriptions) |
| Languages at launch | **English + Hindi** |
| Auth | **Email + password**, plus **Google & Microsoft SSO** (company logins) |
| Database host | **Neon (serverless PostgreSQL)** |
| Admin content editing | **Full rich CRUD UI from the start** |

> **Thematic note:** Because the app itself collects personal data (names, emails, payment info),
> it should *practice what it teaches* — DPDP-compliant consent, data minimization, and a privacy
> policy. This is built into the spec (§12).

---

## 1. Tech Stack
| Layer | Choice | Why |
|-------|--------|-----|
| Framework | **Next.js (App Router) full-stack** | UI + API routes in one app |
| Language | TypeScript | Type-safe content & DB models |
| Styling | Tailwind CSS + CSS variables | Powers theme/layout switching |
| Database | **PostgreSQL on Neon** | Relational data; serverless, Prisma-friendly |
| ORM | **Prisma** | Type-safe DB access + migrations |
| Auth | **Auth.js (NextAuth)** — Credentials + Google + Microsoft (Azure AD) | Login + SSO + roles |
| Payments | **Razorpay** | India-first, per-course orders + webhooks |
| i18n | **next-intl** | English + Hindi, locale routing |
| Email | Resend / Nodemailer | Verification, receipts, certificate delivery |
| PDF | pdf-lib / react-pdf | Certificate + invoice generation |
| Hosting | Vercel + Neon Postgres | Easy deploy |

---

## 2. User Roles & Permissions
| Role | Can do |
|------|--------|
| **Visitor** (not logged in) | View marketing pages, pricing, sign up, preview free content |
| **Learner** | Take purchased courses, quizzes, scenarios; earn certificates; manage own account |
| **Admin** (company/org admin) | Buy course licenses (seats), assign to employees, view team progress & reports, manage org users |
| **Super Admin** (platform owner) | Manage all users/orgs, full content CRUD, manage courses/prices/payments, platform analytics, audit logs |

**B2B + B2C model:**
- **B2C** — an individual signs up, buys a course for themselves → personal entitlement.
- **B2B** — a company (Organization) signs up, an **Admin** buys N **course licenses (seats)**,
  then assigns seats to employees → each employee gets an entitlement sourced from the license.

---

## 3. Information Architecture (Routes)

### Public / Marketing
```
/                     → Landing/marketing page (hero, features, CTA, pricing teaser, FAQ)
/pricing              → Course catalog with prices → checkout
/features             → Feature detail
/about                → About + DPDP credibility
/contact              → Contact / demo request form
/login                → Login (email/password + Google/Microsoft)
/signup               → Register (B2C individual or B2B company)
/privacy /terms       → Legal pages
/verify/[serial]      → Public certificate verification
```

### Learner App (auth required)
```
/dashboard            → Progress overview, continue learning, certificates
/learn                → My courses (entitled) + catalog
/learn/[moduleId]     → Lesson viewer (reference-grade content)
/quiz/[quizId]        → Take quiz → score → review
/scenarios/[id]       → Role-play scenario
/glossary             → Searchable glossary + reference tables
/certificates         → Earned certificates (view/download PDF)
/account              → Profile, language, theme, purchases, consent/data rights
```

### Admin (org-scoped) / Super Admin (platform-wide)
```
/admin                → Admin dashboard
/admin/users          → Manage users (org-scoped for Admin, all for Super Admin)
/admin/orgs           → Manage organizations (Super Admin)
/admin/licenses       → Buy course seats, assign/revoke to employees (Admin)
/admin/content        → Full CRUD: courses, modules, lessons, quizzes, scenarios, glossary (Super Admin)
/admin/payments       → Orders, invoices, refunds (Super Admin)
/admin/analytics      → Completion rates, quiz stats, revenue
/admin/audit          → Audit log
```

### API (server)
```
/api/auth/*            → Auth.js handlers (credentials + OAuth)
/api/payments/order    → Create Razorpay order (course or license batch)
/api/payments/webhook  → Verify signature, mark paid, grant entitlement/license
/api/progress          → Save lesson/quiz/scenario progress
/api/certificates      → Generate/issue certificate (PDF)
/api/content/*         → Content CRUD (admin only)
/api/account/export    → DPDP data export (user's own data)
/api/account/delete    → DPDP data deletion request
```

---

## 4. Database Schema (Prisma models — high level)
```
Organization     { id, name, billingEmail, createdAt }
User             { id, name, email, passwordHash?, role, orgId?, locale,
                   themePref, layoutPref, emailVerified, consentAt, createdAt }
Account/Session  { ... }                      # Auth.js (OAuth links + sessions)

Course           { id, title, slug, summary, level, price, currency, order, isPublished }
Module           { id, courseId, title, summary, icon, order }
Lesson           { id, moduleId, title, bodyMarkdown, keyPoints[], example?, order }
Quiz             { id, moduleId, title, passScore }
Question         { id, quizId, text, type, options(JSON), correct(JSON), explanation }
Scenario         { id, courseId?, title, situation, choices(JSON) }
Term             { id, term, definition, relatedTerms[] }
# All content tables carry a locale or have linked translations (en/hi) — see §10.

# Entitlements & B2B licensing
CourseLicense    { id, orgId, courseId, seatsTotal, seatsUsed, orderId, createdAt }
Entitlement      { id, userId, courseId, source('purchase'|'license'),
                   licenseId?, grantedAt, expiresAt? }

# Progress
Enrollment       { id, userId, courseId, status, progressPct, startedAt, completedAt }
LessonProgress   { id, userId, lessonId, completedAt }
QuizAttempt      { id, userId, quizId, score, passed, answers(JSON), takenAt }
ScenarioAttempt  { id, userId, scenarioId, choice, verdict, takenAt }
Certificate      { id, userId, courseId, serial, issuedAt, pdfUrl }

# Payments (per-course, one-time)
Order            { id, buyerUserId?, orgId?, kind('course'|'license'),
                   courseId, qty, amount, currency, status, razorpayOrderId }
Payment          { id, orderId, razorpayPaymentId, status, method, paidAt }
Invoice          { id, orderId, number, pdfUrl, issuedAt }

AuditLog         { id, actorId, action, target, meta(JSON), createdAt }
```

---

## 5. Marketing Page (detail)
Single-page landing, theme-switchable and bilingual:
1. **Hero** — headline, subtext, "Start free / Browse courses" CTA.
2. **Why DPDP** — compliance is mandatory; penalties up to ₹250 cr.
3. **Features** — modules, quizzes, scenarios, certificates, team reports.
4. **How it works** — Sign up → Learn → Get certified.
5. **Pricing teaser** → `/pricing` (per-course cards).
6. **Social proof** — testimonials/logos (placeholder).
7. **FAQ**.
8. **Footer** — links, legal, contact.

---

## 6. Payments — Per-Course (Razorpay)
**B2C (individual buys one course):**
1. Learner clicks Buy on a course → `/api/payments/order` creates a Razorpay order (`kind='course'`).
2. Razorpay Checkout collects payment.
3. **Webhook** verifies signature → marks `Payment` paid → creates `Entitlement(source='purchase')` → unlocks course.
4. Generate `Invoice` (PDF) + email receipt.

**B2B (admin buys seats):**
1. Admin selects course + quantity → order (`kind='license'`, qty=N).
2. On payment success → create `CourseLicense(seatsTotal=N)`.
3. Admin assigns seats → creates `Entitlement(source='license', licenseId=...)` per employee; `seatsUsed++`.
4. Revoking a seat frees it for reassignment.

**Access control:** course content gated by a valid `Entitlement` + role. Selected lessons free as preview.

---

## 7. Certificates
- On course completion (all modules done + passing final quiz), generate a **PDF certificate**:
  unique serial, learner name, course, date, verification ID.
- Stored + downloadable from `/certificates`; public verify at `/verify/[serial]`.
- Optional: email to learner + notify Org Admin / HR report.

---

## 8. Theme / Layout Switching
Two independent axes, persisted per user (`themePref`, `layoutPref`) + `localStorage`:
- **Color themes:** Light · Dark · High-contrast · Corporate Blue · Calm Green.
- **Layout modes:** Cards · List · Magazine · Focus.
Implemented via CSS variables on `<html data-theme data-layout>` + a layout context.
Available across marketing + app.

---

## 9. Authentication & SSO
- **Auth.js (NextAuth)** with three providers:
  - **Credentials** (email + password, hashed; email verification).
  - **Google OAuth**.
  - **Microsoft (Azure AD) OAuth** — for company logins.
- Role assigned on creation (B2C → Learner; first user of a new Org → Admin; platform owner → Super Admin).
- Role-based route guards (middleware) for `/admin/*` and gated learner content.

---

## 10. Multi-Language (i18n)
- `next-intl` with locale routing (`/en`, `/hi`).
- **English + Hindi** at launch; structure supports more.
- Both UI strings and DPDP content are translatable (content stored/linked per-locale).
- Language picker in nav + saved to user profile (`locale`).

---

## 11. Content Plan (reference-grade — all modules in scope)
All modules written in **detailed, reference-grade text** (definitions, statutory references,
examples), with quizzes, scenarios, and glossary entries:
1. Introduction & Scope of DPDP, 2023
2. Key Roles & Definitions (Data Principal, Fiduciary, Processor, SDF, Consent Manager)
3. Consent, Notice & Legitimate Uses
4. Rights of Data Principals
5. Obligations of Data Fiduciaries
6. Children's & Special-Category Data
7. Breaches, Data Protection Board & Penalties
8. DPDP in Daily Operations (role-based do's & don'ts)

> **Disclaimer baked in:** awareness training, *not legal advice*; references the Act + 2025 Draft
> Rules and notes the rules were being finalized/rolled out in phases.

---

## 12. The App's Own DPDP Compliance
- **Consent** at signup (timestamped `consentAt`) + clear privacy notice.
- **Data minimization** — collect only name, email, payment essentials.
- **Rights support** — account page can **export** and **delete** the user's own data.
- **Security** — hashed passwords, HTTPS, least-privilege roles, audit log.
- **Breach readiness** — audit logging + admin alerts.

---

## 13. Build Phases (delivery milestones)
1. **Scaffold** — Next.js, Tailwind, Prisma + Neon, theme/layout system, i18n base.
2. **Auth & roles** — signup/login, credentials + Google/Microsoft SSO, role gating, account page.
3. **Marketing site** — landing, pricing, features, legal pages.
4. **Content models + Learner app** — courses/modules/lessons viewer, glossary (2 modules real content first, then all 8).
5. **Quizzes & scenarios** — runners, scoring, progress saving.
6. **Payments** — Razorpay per-course + license orders, webhooks, entitlements, invoices.
7. **Certificates** — PDF generation + verify page.
8. **Admin & Super Admin** — full content CRUD UI, user/org/license management, analytics, audit.
9. **i18n content** — Hindi translations.
10. **Polish** — responsive, accessibility, security review, seed data.

---

## 14. Out of Scope (explicitly, for now)
- Native mobile apps (web is responsive).
- Subscriptions / recurring billing (model is per-course one-time).
- Languages beyond English + Hindi (structure ready, content later).
- SCORM/xAPI export, third-party LMS integration.
- Live instructor / video conferencing.
