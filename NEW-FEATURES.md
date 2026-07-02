# New Features — Task List (v2)

> ## Status — 2026-06-06
> - **F1 Super-Admin create user (payment bypass)** — ✅ done & verified (entitlement `source='grant'`).
> - **F2 Payment gateway** — ⏳ code ready; **needs your Razorpay keys** to wire + test.
> - **F3 Email verification** — ✅ code done (resend endpoint + `/verify-email` page; signup routes there). Real delivery **needs your Resend key** (dev auto-verifies meanwhile).
> - **F4 DPDP consent management** — ✅ done & verified (4 purposes, ledger, `/account` toggles, signup records consent).
> - **F5 Free course from dpdpa.com** — ✅ done & verified (8-module Section Guide, `isFree` gating + auto-enrol, "Free" badge/CTA, seeded).
>
> Gate after build: lint · typecheck · 31 tests · build all green. DB re-seeded
> (2 courses incl. 1 free, 4 consent purposes). Remaining = **F2 + F3 credentials**
> + optional Hindi for the free course.
>
> ---

> Original proposal below.

> Status: **proposal for review — no code written yet.** Review the plan + the
> "Decisions" and "What I need from you" sections, then I'll implement in the
> order below, keeping the gate green (lint · typecheck · tests · build) at each
> step.

---

## Feature 1 — Super Admin creates a user (payment bypassed)

Let a Super Admin (and optionally an Org Admin, scoped to their org) create a
user directly and grant course access **without going through Razorpay**.

**Schema**
- `EntitlementSource` enum: add `grant` (admin-granted, distinct from `purchase`/`license`).

**API** — `POST /api/admin/users/create` (Super Admin; Org Admin limited to own org)
- Input: name, email, role, orgId?, tempPassword (or auto-generate), `grantCourseIds[]`, `markVerified`.
- Creates the user (bcrypt password, `consentAt = now`, `emailVerified = now` if `markVerified`).
- For each granted course → `Entitlement(source='grant')` + `Enrollment`, **bypassing payment**.
- Writes an `AuditLog` entry.

**UI** — `/admin/users`
- "Create user" button → modal/inline form (name, email, role, org, password, course checkboxes, "mark email verified").
- On success, refresh the table; show the temp password once (copyable).

**Effort:** small–medium. No payment involved.

---

## Feature 2 — Set up the payment gateway (Razorpay)

The payment **code already exists** (`/api/payments/order`, `/verify`, `/webhook`,
`fulfillOrder`, invoices). This task = wiring **real credentials**, configuring the
webhook, and testing end-to-end in **test mode**, then go-live.

**Steps**
1. Put your keys in `.env` (see "What I need" below).
2. Add the webhook in the Razorpay dashboard → `https://<your-domain>/api/payments/webhook`, events `payment.captured` + `order.paid`, secret = `RAZORPAY_WEBHOOK_SECRET`.
3. Run a **test-mode** purchase end-to-end (Razorpay test card) → confirm: order created → payment captured → `Entitlement` granted → invoice PDF + receipt email.
4. Verify the **B2B license** flow (admin buys seats) too.
5. Flip to **live** keys when you're ready.

**Effort:** small (mostly config + a test pass) once you share keys.

---

## Feature 3 — Email verification (make it real)

Today the flow exists but **auto-verifies in dev** (no provider). Make it a real,
required verification with a configured email provider (Resend), plus a resend flow.

**Changes**
- Configure Resend (`RESEND_API_KEY`, `EMAIL_FROM`) → real verification emails send.
- Keep "login blocked until verified" (already enforced in `authorize()`), surface a clear message.
- New: **`/verify-email` "check your inbox" page** + **`POST /api/auth/resend-verification`** (rate-limited) + "Resend email" button.
- Token expiry handling + friendly success/expired/invalid states (verify route already redirects with a status).
- Keep dev auto-verify **only** when no `RESEND_API_KEY` is set, so local dev stays easy.

**Effort:** small–medium. Needs the Resend key to test real delivery.

---

## Feature 4 — DPDP Consent Management for users

A real **consent ledger** so the platform practises what it teaches: users can view,
grant, and withdraw consent per purpose, with timestamps and history.

**Schema**
- `ConsentPurpose { id, key, title, description, required, order }`
- `ConsentRecord { id, userId, purposeKey, granted (bool), source, version, createdAt }`
  — append-only history (each grant/withdraw = a new row); "current state" = latest per purpose.

**Seed purposes (proposed)**
- `essential` (required) — account, courses, certificates
- `marketing` — product & training emails
- `analytics` — anonymised usage analytics
- `employer_report` — share completion/certificate with my organisation (B2B)

**API** — `GET /api/account/consent`, `POST /api/account/consent` (grant/withdraw a purpose). Withdrawing `marketing`/`analytics` stops that processing; `essential` can't be withdrawn (that's account deletion). Audit each change.

**UI** — `/account` → new **"Consent & privacy"** card: a toggle per purpose with
description, current state, and "last updated" timestamp; link to a small history view.
Wire signup's existing consent checkbox to create the `essential` (+ chosen) records.

**Bonus (optional):** a `/account/consent` detail page showing full grant/withdraw history (good DPDP artifact).

**Effort:** medium.

---

## Feature 5 — New FREE course from dpdpa.com (the Act, chapter by chapter)

A second course based on the official Act structure on dpdpa.com
(**9 chapters, 44 sections**), **free for every signed-in user**.

**Proposed course:** "DPDP Act, 2023 — Official Section Guide (Free)"
Modules mirror the Act's chapters:
1. Preliminary (ss. 1–3): title, commencement, definitions, scope
2. Obligations of Data Fiduciaries (ss. 4–10): grounds, notice, consent, legitimate uses, general obligations, children, SDFs
3. Rights & Duties of Data Principals (ss. 11–15): access, correction/erasure, grievance, nomination, duties
4. Special Provisions (ss. 16–17): cross-border transfer, exemptions
5. Data Protection Board of India (ss. 18–26): establishment, powers, procedure
6. Appeals & ADR (ss. 27–32): Appellate Tribunal, appeals, mediation
7. Penalties & Enforcement (ss. 33–34): the Schedule, fund
8. Miscellaneous (ss. 35–44): good faith, rule-making, amendments

**How "free" works (proposed):**
- Add `Course.isFree` boolean.
- Update access gating (`isEntitled` usage in learn/lesson/quiz/scenario) → **free course is accessible to any logged-in user without an entitlement** (no purchase, no per-user rows).
- Pricing/learn/dashboard show a **"Free" badge** and an "Enrol free / Start" CTA instead of Buy.
- Certificates work the same (completion-based).

**Content & i18n:** author EN lessons for all 8 modules (key points + examples + a short quiz each), based on the Act/dpdpa.com structure. Hindi can follow in a later pass (same pipeline as the paid course). **Not legal advice** disclaimer kept.

**Effort:** medium–large (mostly content authoring + the small `isFree` gating change).

---

## Decisions (my recommended defaults — tell me if you want different)
1. **Free-course access:** free = accessible to any logged-in user via `isFree` gating (no auto-grant rows). _(recommended)_
2. **Admin-created users:** admin sets a temp password + "mark email verified"; the user changes it on first login. (Alternative: email them a set-password invite — needs email.)
3. **Org Admins** may also create users, but only in their own org and only role ≤ Admin (Super-Admin-only for cross-org / role elevation).
4. **Consent purposes:** the 4 above; `essential` required.
5. **Free course content:** English now, Hindi in a follow-up.

---

## What I need from you

**For Feature 2 (payments):**
- `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` — **Test mode** keys first (from Razorpay Dashboard → Settings → API Keys). Live keys later.
- `RAZORPAY_WEBHOOK_SECRET` — the secret you set when creating the webhook.
- `NEXT_PUBLIC_RAZORPAY_KEY_ID` — usually same as the Key ID (used by the browser checkout).
- Confirm: currency **INR**? Per-course prices (already ₹4,999 / seat ₹3,999 — keep or change?).
- Your deployed domain (for the webhook URL) — or we test locally with the Razorpay test dashboard.

**For Feature 3 (email):**
- `RESEND_API_KEY` (from resend.com), and a **verified sender** — `EMAIL_FROM` like `DPDP Academy <noreply@yourdomain>` (domain must be verified in Resend). If you don't have a domain yet, Resend's `onboarding@resend.dev` works for testing.
- (Alternative: SMTP host/user/pass if you'd rather use Nodemailer than Resend.)

> Security note: paste the keys here and I'll put them in `.env` (gitignored). Use
> **test** keys until we've verified the full flow.

---

## Proposed implementation order
1. **F5 schema + gating** (`isFree`) — small, unblocks the free course.
2. **F1** (admin create user + `grant` entitlement) — small.
3. **F4** (consent ledger + account UI) — medium.
4. **F3** (real email verification + resend) — needs Resend key.
5. **F2** (wire Razorpay keys + webhook + test pass) — needs Razorpay keys.
6. **F5 content** (author the 8 free-course modules) — largest; can run last/in parallel.

I can start on **F1 + F4 + F5** immediately (no external credentials needed) and slot
in **F2 + F3** once you share the keys. Tell me to proceed (and adjust any decisions).
