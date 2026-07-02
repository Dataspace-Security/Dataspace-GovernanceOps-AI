# Razorpay Go-Live Runbook

How to take **Dataspace GovernanceOps AI** billing from test mode to production.
The admin **Payments** page (`/admin/payments`, Super Admin) shows the current
mode badge (LIVE / TEST / DISABLED) and a live go-live checklist derived from
`goLiveChecklist()` in `src/lib/razorpay.ts`.

## 1. Environment

Set these in the production environment (never commit real secrets — `.env*` is
git-ignored):

| Var | Value |
| --- | --- |
| `RAZORPAY_KEY_ID` | `rzp_live_…` (Dashboard → Settings → API Keys) |
| `RAZORPAY_KEY_SECRET` | paired live secret |
| `RAZORPAY_WEBHOOK_SECRET` | Dashboard → Settings → Webhooks → secret |
| `NEXT_PUBLIC_RAZORPAY_KEY_ID` | same as `RAZORPAY_KEY_ID` (used client-side by checkout) |

`razorpayMode()` reports **live** only when the key id starts with `rzp_live_`.
With no keys, payments are **disabled** and the app falls back to the dev
`activateSubscription()` path.

## 2. Webhooks

Configure **two** webhook endpoints in the Razorpay dashboard, both using
`RAZORPAY_WEBHOOK_SECRET`:

| Endpoint | Events |
| --- | --- |
| `https://<host>/api/payments/webhook` | `payment.captured`, `order.paid` (course orders → `fulfillOrder`) |
| `https://<host>/api/billing/webhook` | `subscription.activated`, `subscription.charged`, `subscription.authenticated`, `subscription.pending`, `subscription.halted`, `subscription.cancelled`, `subscription.completed` |

Both handlers verify the `x-razorpay-signature` HMAC (`verifyWebhookSignature`)
and **reject** unsigned/invalid events with 400. They are **idempotent**: the
billing handler only writes when the mapped status actually changes, so retries
and duplicate deliveries are safe.

## 3. Subscription lifecycle → plan gating

Event → status mapping lives in `src/lib/billing-status.ts`
(`statusFromEvent`). Plan entitlement is derived in `getOrgPlan()` via
`grantsPaidPlan(status)`:

- `active` / `trialing` → the paid plan's features are granted.
- `past_due` / `canceled` (halted, cancelled, completed) → the org **automatically
  re-gates to Free** on the next request — no manual intervention. `hasPlanFeature`
  then blocks AI / governance / approvals / monitoring / board etc. as configured
  in `FEATURE_MIN_PLAN`.

This logic is unit-tested in `src/lib/billing-status.test.ts`.

## 4. Pre-launch checklist

- [ ] Live keys + webhook secret set; `/admin/payments` shows **LIVE** with an empty checklist.
- [ ] Both webhook endpoints registered and a Razorpay **test event** delivers 200.
- [ ] A real ₹1 transaction captures, fulfils, and produces an invoice; then refund it.
- [ ] Cancel a subscription in the dashboard → confirm the org loses paid features on next load.
- [ ] CI green (unit + Playwright e2e) on the release commit.
- [ ] PCI: card data never touches our servers (Razorpay-hosted checkout only).

## 5. Rollback (billing)

Revert `RAZORPAY_KEY_ID`/secret to `rzp_test_…` (or unset) to immediately stop
accepting live payments; existing subscriptions keep their last-known status until
the next webhook.
