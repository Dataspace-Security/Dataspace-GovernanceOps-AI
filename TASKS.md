# DPDP Learning Platform — Task List

> Derived from [WORKFLOW.md](WORKFLOW.md). Check items off as they land.
> Legend: `[ ]` todo · `[~]` in progress · `[x]` done
> Last updated: 2026-06-05

---

## Phase 0 — Prerequisites & Credentials (setup)
- [ ] Create Neon project → get `DATABASE_URL` _(needs human action)_
- [ ] Create Razorpay account → get `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, webhook secret _(needs human action)_
- [ ] Create Google OAuth client → `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` _(needs human action)_
- [ ] Register Azure AD app → `MICROSOFT_CLIENT_ID`, `MICROSOFT_CLIENT_SECRET`, tenant _(needs human action)_
- [ ] Set up email sender (ZeptoMail) → `ZEPTOMAIL_API_KEY` _(needs human action)_
- [x] Decide canonical course list + per-course prices _(8 modules as 1 course; see seed plan)_
> Build can proceed with `.env.example` + placeholders; real keys wired in when available.

---

## Phase 1 — Scaffold & Foundations
- [x] Init Next.js (App Router, TypeScript)
- [x] Add Tailwind CSS + base design tokens (CSS variables)
- [~] Set up Prisma + connect to Neon; initial migration _(schema + client done; `db push`/migration awaits real `DATABASE_URL`)_
- [x] Add `.env.example` with all required keys
- [x] Project structure: `/app`, `/components`, `/lib`, `/content`, `/prisma`, `/messages`
- [x] Theme system: 5 color themes via `data-theme` CSS variables
- [x] Layout system: 4 layout modes (Cards/List/Magazine/Focus) via `data-layout`
- [x] `ThemeProvider` + `LayoutProvider` (context + `localStorage` persistence)
- [x] Floating theme/layout switcher component
- [x] i18n base with next-intl (`/en`, `/hi` routing + message files)
- [x] Global Navbar + Footer shells
- [x] Linting/formatting (ESLint + Prettier), basic CI check

---

## Phase 2 — Authentication & Roles
- [x] Install + configure Auth.js (NextAuth) with Prisma adapter
- [x] Credentials provider (email + password, bcrypt hashing)
- [x] Email verification flow _(ZeptoMail; dev auto-verifies when no key)_
- [x] Google OAuth provider _(wired; enabled when keys present)_
- [x] Microsoft (Azure AD) OAuth provider _(wired; enabled when keys present)_
- [x] Role model: Visitor / Learner / Admin / Super Admin
- [x] Role assignment logic (B2C→Learner, new-org first user→Admin, Super Admin seeded)
- [x] Signup pages: individual (B2C) + company (B2B with Organization creation)
- [x] Login page (all providers)
- [x] Route guards for `/admin/*` + gated learner content _(server-side via `requireRole`/`requireUser` in layouts — verified: `/account` → login redirect)_
- [x] `/account` page: profile, language, theme, password change
- [x] Session handling + sign-out

---

## Phase 3 — Marketing Site
- [x] Landing page: Hero, Why DPDP, Features, How it works, Pricing teaser, FAQ _(testimonials section title present; logos are Phase placeholder)_
- [x] `/pricing` — per-course catalog cards with prices + Buy CTA _(B2C + B2B team card)_
- [x] `/features` page
- [x] `/about` page
- [x] `/contact` — contact / demo request form (emails via ZeptoMail / logs in dev)
- [x] `/privacy` + `/terms` legal pages
- [x] Marketing pages theme-switchable + bilingual _(theme/layout + `/en`,`/hi` routing; Hindi copy translation tracked in Phase 9)_
- [x] Responsive pass for marketing _(responsive grids + mobile nav)_

---

## Phase 4 — Content Models & Learner App
- [x] Prisma models: Course, Module, Lesson, Quiz, Question, Scenario, Term _(Phase 1 schema)_
- [x] Locale handling for content (en/hi) _(locale field on content models; en authored)_
- [x] Seed: write **2 modules** of reference-grade content first (template) _(Modules 1–2 deepest)_
- [x] `/dashboard` — progress overview + continue learning + certificates summary
- [x] `/learn` — my courses (entitled) + catalog
- [x] `/learn/[moduleId]` — lesson viewer (cards, next/prev, mark complete, progress bar)
- [x] `/glossary` — searchable glossary + reference tables
- [x] Render lesson body (Markdown) with key points + examples
- [x] Write remaining **6 modules** of reference-grade content _(all 8 modules authored in src/content/course.ts)_

---

## Phase 5 — Quizzes & Scenarios
- [x] QuizRunner: single + multi-answer questions
- [x] Per-question instant feedback + explanations
- [x] Final score + review of wrong answers + pass/fail vs `passScore`
- [x] Save `QuizAttempt` to DB _(server re-grades authoritatively via `/api/quiz/attempt`)_
- [x] ScenarioPlayer: situation → choices → verdict (compliant/risky/wrong) + feedback
- [x] Save `ScenarioAttempt` to DB _(`/api/scenario/attempt`)_
- [x] `/api/progress` — persist lesson progress + update `Enrollment.progressPct` _(quiz/scenario persisted via their attempt routes)_
- [x] Author quiz questions + scenarios for all modules _(in src/content/course.ts)_

---

## Phase 6 — Payments (Razorpay, per-course)
- [x] Prisma models: Order, Payment, Invoice, CourseLicense, Entitlement _(Phase 1 schema)_
- [x] `/api/payments/order` — create Razorpay order (kind: course | license)
- [x] Razorpay Checkout integration (client) _(`BuyButton` loads checkout.js)_
- [x] `/api/payments/webhook` — verify signature, mark Payment paid _(+ `/verify` checkout callback; both idempotent via `fulfillOrder`)_
- [x] B2C flow: grant `Entitlement(source='purchase')` on success
- [x] B2B flow: create `CourseLicense(seatsTotal=N)` on success
- [x] Content access gating by valid Entitlement + role _(`isEntitled` guards learn/quiz/scenario)_
- [x] Free-preview lessons logic _(`isFreePreview` lessons shown to non-entitled)_
- [x] Invoice PDF generation + email receipt _(`/api/invoices/[orderId]` via pdf-lib)_
- [x] Purchases visible on `/account`

---

## Phase 7 — Certificates
- [x] Completion check (all lessons done + every module quiz passed)
- [x] Certificate PDF generation (serial, name, course, date, verify ID) _(pdf-lib, landscape)_
- [x] Store + `/certificates` list with download + claim button
- [x] Public verification page `/verify/[serial]`
- [x] Optional: email certificate + notify Org Admin/HR _(on issuance)_

---

## Phase 8 — Admin & Super Admin
- [x] `/admin` dashboard _(org-scoped for Admin, platform-wide for Super Admin)_
- [x] `/admin/users` — manage users (org-scoped vs platform-wide) + role changes
- [x] `/admin/orgs` — manage organizations (Super Admin)
- [x] `/admin/licenses` — buy seats, assign/revoke to employees (seatsUsed tracking)
- [x] `/admin/content` — full rich CRUD for courses, modules, lessons, quizzes, scenarios, glossary _(generic whitelisted API)_
- [x] Rich text/Markdown editor for lessons _(textarea + live preview)_
- [x] Publish/unpublish + ordering controls
- [x] `/admin/payments` — orders, invoices, refunds _(Razorpay refund + entitlement revoke)_
- [x] `/admin/analytics` — completion rates, quiz stats, revenue
- [x] `/admin/audit` — audit log view
- [x] AuditLog writes on sensitive actions _(role/license/payment/content via `writeAudit`)_

---

## Phase 9 — Internationalization (Content)
- [~] Translate all UI strings to Hindi _(**all user-facing pages bilingual** — marketing, auth, dashboard, learn, lesson viewer, quiz, scenarios, certificates, verify, account, glossary; only the internal `/admin/*` tooling + legal page bodies remain English)_
- [x] Provide Hindi versions of DPDP content _(**all 8 module lessons + glossary are locale-aware end-to-end** — `Lesson.locale` filtered in viewer/progress/completion with English fallback; Hindi authored in `src/content/course.hi.ts`. Quiz questions + scenarios remain English)_
- [x] Language picker wired to user `locale` _(switcher + `/account`; persisted to profile)_
- [~] QA both locales for layout/overflow _(routing + marketing/auth pages verified live; learner pages need DB+auth to exercise)_

---

## Phase 10 — DPDP Self-Compliance & Polish
- [x] Consent capture at signup (`consentAt`) + privacy notice
- [x] `/api/account/export` — user data export _(JSON download)_
- [x] `/api/account/delete` — user data deletion request _(erasure + audit)_
- [x] Security pass: hashing, HTTPS, least-privilege role checks, rate limiting _(bcrypt, server-side role guards, in-memory rate limiter on signup/contact; HTTPS at deploy)_
- [x] Accessibility pass (keyboard, contrast, ARIA) _(skip link, global focus-visible, prefers-reduced-motion, nav landmarks + aria-current/expanded, aria-pressed quiz options, role=progressbar, labelled search, high-contrast theme)_
- [x] Full responsive pass (mobile/tablet/desktop) _(responsive grids, mobile nav)_
- [x] Seed/demo data for all roles _(`prisma/seed.ts`: super admin, learner, org admin)_
- [x] README + deployment guide _(README.md + DEPLOYMENT.md)_
- [x] Final review against WORKFLOW.md _(all WORKFLOW routes/models implemented)_

---

## Cross-Cutting (ongoing)
- [~] Error handling + loading states across pages _(toasts + per-action loading; not exhaustive on every page)_
- [x] Form validation (zod) on all inputs _(zod on every API route; client required/min rules)_
- [x] Toast/notification system _(react-hot-toast, themed)_
- [~] SEO meta for marketing pages _(per-page `metadata` titles + root template/description; OG images pending)_
- [x] Basic test coverage for payment + auth critical paths _(Vitest: 31 tests — grading, signup/login validation, Razorpay signature verification, rate limiter, role checks; wired into CI)_
