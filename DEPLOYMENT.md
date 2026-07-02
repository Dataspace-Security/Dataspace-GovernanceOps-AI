# Deployment Guide — DPDP Academy

The app is a single Next.js (App Router) project designed for **Vercel + Neon
Postgres**, but runs anywhere Node 20+ and a Postgres database are available.

## 1. Provision services

| Service          | Purpose                | Env vars produced                                                   |
| ---------------- | ---------------------- | ------------------------------------------------------------------- |
| Neon             | Postgres database      | `DATABASE_URL`                                                       |
| Razorpay         | Payments               | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `NEXT_PUBLIC_RAZORPAY_KEY_ID` |
| Google Cloud     | Google OAuth           | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`                          |
| Azure AD         | Microsoft OAuth        | `MICROSOFT_CLIENT_ID`, `MICROSOFT_CLIENT_SECRET`, `MICROSOFT_TENANT_ID` |
| Resend           | Transactional email    | `RESEND_API_KEY`, `EMAIL_FROM`                                      |
| —                | Auth.js secret         | `AUTH_SECRET` (`openssl rand -base64 32`)                           |

All keys are listed in [`.env.example`](.env.example). The app builds and runs
without the optional ones — OAuth buttons and payments simply stay disabled, and
email/verification fall back to console logging (dev auto-verifies signups).

## 2. Configure OAuth redirect URIs

- **Google**: `https://YOUR_DOMAIN/api/auth/callback/google`
- **Microsoft**: `https://YOUR_DOMAIN/api/auth/callback/microsoft-entra-id`

## 3. Razorpay webhook

In the Razorpay dashboard add a webhook:

- URL: `https://YOUR_DOMAIN/api/payments/webhook`
- Events: `payment.captured`, `order.paid`
- Secret: same value as `RAZORPAY_WEBHOOK_SECRET`

The checkout callback (`/api/payments/verify`) already fulfils orders on
success; the webhook is an idempotent backup.

## 4. Database

```bash
npm run db:push      # create tables from prisma/schema.prisma
npm run db:seed      # load the course, glossary and demo users
```

`db:seed` is idempotent (it replaces the flagship course each run).

### Demo logins (password: `Password123!`)

| Role        | Email                  |
| ----------- | ---------------------- |
| Super Admin | `superadmin@dpdp.test` |
| Learner     | `learner@dpdp.test`    |
| Org Admin   | `admin@acme.test`      |

## 5. Deploy on Vercel

1. Import the repo into Vercel.
2. Add all env vars from `.env.example` (Production + Preview).
3. Set the build command to the default (`next build`); Vercel runs
   `prisma generate` automatically via the `postinstall`/build, or add
   `prisma generate && next build` if needed.
4. Run `npm run db:push` and `npm run db:seed` once against the production DB
   (locally with the prod `DATABASE_URL`, or via a one-off job).

## 6. Post-deploy checklist

- [ ] `/` redirects to `/en`; `/hi` renders Hindi.
- [ ] Sign up → verify email → log in.
- [ ] Buy a course (Razorpay test mode) → access unlocks → invoice downloads.
- [ ] Complete a module + pass the quiz → claim certificate → `/verify/[serial]`.
- [ ] Admin can manage users, content, licenses, payments.
- [ ] `/api/account/export` and account deletion work.

> Security note: the in-memory rate limiter in `src/lib/rateLimit.ts` is
> per-instance. For multi-instance/serverless deployments, back it with Redis
> (e.g. Upstash).
