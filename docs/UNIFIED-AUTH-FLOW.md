# Unified Sign-in / Sign-up Flow

One entry point (`/login`) replaces the separate login, signup and verify-email
pages. It handles sign-in (password or one-time code), Google sign-in, new
account creation, admin-invitation acceptance and first-login onboarding.

## Screen 1 — `login`

```
┌──────────────────────────────────────────┐
│  [ G  Continue with Google ]             │
│  ─────────────── OR ───────────────      │
│  [ 🔑 Password ]  [ ✉ Email OTP ]  tabs  │
│  Email      [ you@company.com     ]      │
│  Password   [ ••••••••            ]  ←  password tab only
│  [ Log In ]            Forgot password?  │
│  [ Send OTP ]                        ←  OTP tab only
│  New user? We'll create an account.      │
└──────────────────────────────────────────┘
```

Submitting calls `POST /api/auth/lookup {email}`; the answer decides the branch:

| lookup status | meaning | next |
|---|---|---|
| `password` | credential account exists | password tab → `signIn.email` · OTP tab → Better Auth `emailOtp.sendVerificationOtp(type: sign-in)` → `otp` step → `signIn.emailOtp` |
| `new` | no account | **always**: email code creates the account → `onboarding`. Password tab additionally saves the typed password right after verification (`POST /api/auth/set-password`) |
| `invited` | account created by an admin invite, never set a credential | `details` (invited) → `POST /api/auth/invite/otp` → `otp` → `POST /api/auth/invite/accept` → sign in |
| `oauth` | Google-only account | inline error: use the Google button |

## Later steps

| step | what happens |
|---|---|
| `details` (invited) | name, password, consent, terms — org comes from the invite |
| `otp` | 6-digit code; resend with 30 s cooldown. Code purpose (verify / sign-in / invite) drives the copy |
| `onboarding` | every new account, whichever method (Google / OTP / password): name, org, mobile, **explicit consent + terms** → `POST /api/auth/onboarding` → becomes ADMIN of the new org. Also shown (org name prefilled) to an existing ADMIN whose organisation has no billing mobile yet — this replaced the old in-app `OnboardingGate` modal |
| `blocked` | signed in but no workspace can be entered (STORE_MANAGER without a store) |
| `done` | success toast, then full-page navigation to the landing path |

After any successful sign-in / verification / onboarding the client calls
`GET /api/auth/landing` and acts on the decision (see below).

## Rules in one line

* **New user** (any method) → verify email → onboarding form → own organisation.
* **Existing user** → sign in (password / OTP / Google) → straight to their workspace.
* **Invited user** (created by an org admin, `POST /api/orgs/members/invite`) → the
  invitation email links to `/login?email=…` → "Activate your account": name,
  password, consent → email code → joins the admin's org with the invited role.

## Hierarchy-aware landing (`src/lib/auth-landing-rules.ts`)

```
platform  SUPER_ADMIN                                → /frameworks (area: platform)
group     ADMIN of a brand org whose plan grants
          managed entities (managedEntities > 0)     → /group
org       ADMIN / MEMBER                             → /frameworks
store     STORE_MANAGER + storeLocationId            → /store   (none assigned → blocked)
          CONSULTANT (org-less, per engagement)      → /consultant
          EXTERNAL_AUDITOR (org-less, per scope)     → /auditor
```

Preconditions, in order: `emailVerified` must be true (otherwise `verify` → OTP
step); org-scoped roles without an org get `onboarding`. `resolveLanding()`
reads role / org / store / verification fresh from the DB on every call, and
the server `login/page.tsx` uses the same rules so a signed-in visitor never
sees the form.

## Forgot password (`/forgot-password`)

OTP-based, via the same `emailOTP` plugin (`type: "forget-password"`): email →
code → new password. A completed reset clears any lockout and is audited as
`auth.password_reset`. Unknown emails get the same "code sent" response.

## Governance controls in the flow

| control | where |
|---|---|
| Account lockout: 5 failed password sign-ins → 15 min lock (`failedLoginCount`, `lockedUntil`) | `src/lib/auth-events.ts`, Better Auth `hooks.before/after` in `src/auth.ts` |
| Audit trail: `auth.login` (password / oauth / session), `auth.login_failed`, `auth.account_locked`, `auth.signup`, `auth.email_verified`, `auth.onboarding_completed`, `auth.invite_accepted` — with IP + user agent | `AuditLog` via `writeAudit` |
| Email ownership proven before any workspace access (OTP) | landing rule `verify` |
| Explicit DPDP consent + terms, timestamped, for every account-creation path including Google onboarding and invite acceptance | `consentAt`, `termsAcceptedAt`, `recordInitialConsent` |
| Invite acceptance requires mailbox proof (OTP) before a credential is created | `/api/auth/invite/*` |
| Rate limits: lookup 10/min, invite OTP 3/min, invite accept 5/min, existing limits on signup / verify / resend | `rateLimit()` per IP |
| Breached-password check (HIBP k-anonymity) on signup and invite acceptance | `isPasswordBreached` |

## Files

| area | files |
|---|---|
| page | `src/app/[locale]/login/page.tsx`; `/signup` and `/verify-email` redirect here; `/forgot-password` shares `AuthShell` |
| client | `src/components/auth/AuthFlow.tsx` (orchestrator), `useAuthFlow.ts` (reducer), `api.ts` (typed fetch helpers, never throw), `AuthShell.tsx` (two-column frame), `steps/LoginStep.tsx`, `steps/DetailsStep.tsx`, `steps/OtpStep.tsx`, `steps/OAuthButtons.tsx`, `steps/EmailChip.tsx`, `Field.tsx` |
| server | `src/app/api/auth/{lookup,landing,set-password,invite/otp,invite/accept}/route.ts`, `src/lib/{auth-events,auth-landing,auth-landing-rules,otp}.ts`, Better Auth config in `src/auth.ts` (`user.additionalFields`, `verification` mapping, hooks) |
| tests | `auth-landing-rules.test.ts`, `useAuthFlow.test.ts`, `lookup/route.test.ts` |

## Error handling rules

* Every request has a loading state that disables the form and relabels the button.
* 422 `issues.fieldErrors` → under the matching input; other errors → toast.
* 429 → "Too many attempts"; locked account → server message with minutes left; network failure → "Can't reach the server".
* Better Auth client results are checked for `result.error` (it does not throw).
* `?verified=` / `?error=` query flags from email links and the OAuth callback become toasts and are stripped from the URL.

## Legacy accounts and Better Auth's revocation rule

Better Auth 1.7 deletes a user's *pre-verification* credentials the first time an
**unverified** account proves its email through an OTP sign-in
(`revokeUnprovenAccountAccess`, anti account-takeover). Accounts created before
verification was enforced would lose their password that way, so migration
`20260930_grandfather_verified_credentials` marks every account that already
holds a password credential as verified. The flow additionally refuses the OTP
tab for any remaining unverified password account and asks for the password
first (our own verification code is then used, which does not revoke anything).

## Dev notes

* Without a mail provider every code is printed as `[AUTH:OTP] <email> … code: ######`.
* Microsoft sign-in is wired server-side but the button is intentionally not shown.
