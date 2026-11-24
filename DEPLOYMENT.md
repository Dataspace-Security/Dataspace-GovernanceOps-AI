# Deployment Guide — Dataspace GovernanceOps AI

The app is a single Next.js (App Router) project deployed through GitHub
Actions and Coolify webhooks, but runs anywhere Node 24+ and a Postgres
database are available.

## 1. Provision services

| Service          | Purpose                | Env vars produced                                                   |
| ---------------- | ---------------------- | ------------------------------------------------------------------- |
| Postgres         | Database               | `DATABASE_URL`                                                       |
| Cashfree         | Payments (subscriptions)| `CASHFREE_APP_ID`, `CASHFREE_SECRET_KEY`, `CASHFREE_WEBHOOK_SECRET`, `NEXT_PUBLIC_CASHFREE_APP_ID` |
| Google Cloud     | Google OAuth           | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`                          |
| ZeptoMail        | Transactional email    | `ZEPTOMAIL_API_KEY`, `EMAIL_FROM`                                    |
| —                | Better Auth secret     | `AUTH_SECRET` (`openssl rand -base64 32`)                           |

All keys are listed in [`.env.example`](.env.example). The app builds and runs
without the optional ones — OAuth buttons and payments simply stay disabled, and
email/verification fall back to console logging (dev auto-verifies signups).

## 2. Configure OAuth redirect URIs

Google and Microsoft sign-in are enabled via Better Auth from the client
credentials above; configure the provider redirect URIs to point at your
deployment's auth callback so the OAuth flow completes.

## 3. Cashfree webhook

In the Cashfree dashboard add a webhook pointing at:

- URL: `https://YOUR_DOMAIN/api/payments/webhook/cashfree`
- Events: the subscription and payment events your billing flow needs

- Secret: same value as `CASHFREE_WEBHOOK_SECRET`

The checkout callback already activates the subscription on success; the
webhook is an idempotent backup (the handler is guarded against replays).

## 4. Database

```bash
npm run db:migrate    # apply Prisma migrations
npm run db:seed:prod  # load the control library (no demo users)
```

`db:seed:prod` runs `prisma/seed-prod.ts`, which seeds the control library
(DPDP, SEBI, ISO) and nothing else. It is idempotent.

> **Do not run `npm run db:seed` (the full seed with demo users) against a
> production database.** `prisma/seed.ts` refuses to run against any
> non-local `DATABASE_URL` or a production `NODE_ENV` unless
> `ALLOW_NON_LOCAL_SEED=true` is set (SEC-01, `docs/review/2026-11-22`).
> Demo accounts are for local development only.

## 5. Deploy with GitHub Actions + Coolify

1. Push to `staging` to deploy to the staging Coolify target.
2. Push to `prod` to deploy to production.
3. Add all env vars from `.env.example` to the Coolify environments.
4. Keep the GitHub Actions secrets `COOLIFY_WEBHOOK_URL` and `COOLIFY_TOKEN` configured in the appropriate GitHub environment.
5. Run `npm run db:migrate` and `npm run db:seed:prod` once against the
   production DB (locally with the prod `DATABASE_URL`, or via a one-off job).
   Never run the full demo-user seed (`db:seed`) against production — it is
   guarded to refuse non-local targets (SEC-01).
6. Configure the Coolify deploy webhook URL in `COOLIFY_WEBHOOK_URL` and an API token with deploy permission in `COOLIFY_TOKEN`.
7. Set `STAGING_DEPLOY_APP_URL` for the `staging` environment and
   `PROD_DEPLOY_APP_URL` for the `production` environment so CI can poll
   `GET /api/health` after deploy and fail fast if the app does not come up
   healthy. A trailing `/` is fine; CI trims it before calling the health
   endpoint.

## 6. Post-deploy checklist

- [ ] `/` redirects to `/en`; `/hi` renders Hindi.
- [ ] Sign up → verify email → log in.
- [ ] Subscribe (Cashfree test mode) → plan unlocks → invoice downloads.
- [ ] Run an assessment → readiness score updates → export an audit-ready report.
- [ ] Admin can manage users, orgs, licenses and payments.
- [ ] `/api/account/export` and account deletion work.
- [ ] GitHub Actions post-deploy health check returns `200` on `/api/health`.

> Security note: the in-memory rate limiter in `src/lib/rateLimit.ts` is
> per-instance. For multi-instance/serverless deployments, back it with Redis
> (e.g. Upstash).
