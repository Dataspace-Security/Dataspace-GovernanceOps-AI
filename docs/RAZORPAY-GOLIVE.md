# Cashfree Go-Live Runbook

How to take **Dataspace GovernanceOps AI** billing from dev mode to production
with Cashfree. The billing UI uses `src/lib/payments/cashfree-checkout.ts` and
the server creates Cashfree-backed subscription orders in
`src/app/api/billing/subscribe/route.ts`.

## 1. Environment

Set these in production (never commit real secrets — `.env*` is git-ignored):

| Var | Value |
| --- | --- |
| `CASHFREE_APP_ID` | Cashfree App ID / client id |
| `CASHFREE_SECRET_KEY` | Cashfree secret key |
| `NEXT_PUBLIC_APP_URL` | Public app origin, used for return/webhook URLs |
| `CASHFREE_BASE_URL` | Optional override, e.g. sandbox endpoint |
| `CASHFREE_WEBHOOK_URL` | Optional explicit webhook URL override |
| `CASHFREE_SUBSCRIPTION_API_VERSION` | Optional subscription API version, defaults to `2025-01-01` |
| `CASHFREE_AUTHORIZATION_AMOUNT` | Optional mandate authorization amount in INR, defaults to `1` |
| `PAYMENT_PROVIDER` | `cashfree` |

With no Cashfree keys, the app falls back to the dev `activateSubscription()`
path and activates plans immediately without taking payment.

## 2. Webhooks

Configure Cashfree to call:

| Endpoint | Purpose |
| --- | --- |
| `https://<host>/api/payments/webhook/cashfree` | Signature-verified Cashfree order and native subscription lifecycle webhook |

The handler verifies the Cashfree HMAC signature and rejects unsigned or
invalid payloads with `400`. It is idempotent, so retries and duplicate
deliveries are safe.

## 3. Subscription lifecycle → plan gating

Plan entitlement is derived in `getOrgPlan()` via `grantsPaidPlan(status)`:

- `active` / `trialing` → paid plan features are granted.
- `past_due` / `canceled` → the org re-gates to Free on the next request.

This logic is unit-tested in `src/lib/billing-status.test.ts`.

## 4. Pre-launch checklist

- [ ] Cashfree keys set; `/admin/payments` shows payment provider as enabled.
- [ ] `NEXT_PUBLIC_APP_URL` points to the public production origin.
- [ ] Cashfree webhook registered and a test event delivers `200`.
- [ ] A live subscription authorization activates the org after server-side status confirmation.
- [ ] A recurring payment webhook creates one invoice per Cashfree payment.
- [ ] Cancel / resume calls Cashfree manage-subscription and updates the access gate correctly.
- [ ] CI green (unit + Playwright e2e) on the release commit.

## 5. Rollback (billing)

Unset `CASHFREE_APP_ID` / `CASHFREE_SECRET_KEY` to stop accepting live
payments. Existing subscriptions keep their last-known status until the next
webhook or billing refresh.
