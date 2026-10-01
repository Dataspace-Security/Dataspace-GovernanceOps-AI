# Billing — Cashfree Autopay

## Money rules (enforced server-side)

| Rule | Where |
|---|---|
| Plan prices come from the `Plan` table in **paise**; clients only send a plan key | `api/billing/subscribe` |
| Sales-led tiers (price 0, e.g. Enterprise) can never be self-activated | `subscribe` → 422 |
| No paid plan is ever activated without a payment provider in production | `subscribe` → 503 |
| The org's plan changes **only** after Cashfree confirms the mandate (return URL → `confirm-subscription`, or webhook). The purchased plan/cycle is encoded in the mandate id `sub_<plan>_<mo|yr>_<org8>_<unique>` — never read from mutable DB state | `lib/payments/mandate-id.ts` |
| Repeated confirmations / webhooks never extend the period again | `isAlreadyActiveFor` |
| Upgrading cancels the previous mandate before the new one is created — no double billing | `subscribe` |
| A downgrade cancels Autopay at period end; the lower plan needs its own mandate | `api/billing/change` |
| Resume only restores an already-paid, unexpired period on a real mandate — never a fresh free period | `api/billing/resume` |
| A paid Autopay plan lapses `RENEWAL_GRACE_DAYS` (3) after `currentPeriodEnd` unless a renewal debit is recorded | `lib/billing-status.ts` |
| Renewal debits (`SUBSCRIPTION_PAYMENT_SUCCESS`, non-AUTH) extend the period by one cycle, once per Cashfree payment id | `lib/payments/cashfree-webhook.ts` |
| Invoice backfill only for subscriptions with a real mandate | `api/billing/invoices/generate` |

## What the Billing page shows (org admins only)

* **Current plan card** — plan, status badge (Free / Trial / Active / Payment failed / Downgrade scheduled / Cancellation scheduled / Plan ended), billing cycle, seats, period end, **next charge (amount + date)**, **payment method** (Cashfree Autopay mandate reference) with *Update payment method*.
* **State banners** — trial countdown, mandate awaiting bank approval, renewal failed (grace period, update payment method), scheduled downgrade (*Keep current plan* restarts Autopay), plan ended (choose a plan / set up payment for the scheduled lower plan), cancellation scheduled (*Resume plan*).
* **Plan picker** — monthly / annual toggle; per-card CTA: Current plan · Upgrade plan · Schedule downgrade · Purchase plan (during trial) · Contact sales (Enterprise).
* **Invoices** (number, period, status, PDF) and **Payment history** (every authorisation, debit, renewal, refund).
* Members see "Billing is available to organization administrators".

## Webhooks

* Endpoint: `POST /api/payments/webhook/cashfree` (also `/api/payments/webhook`). Configure it in the Cashfree dashboard for **both** Payment Gateway and Subscription events.
* Signature: `x-webhook-signature` = Base64(HMAC-SHA256(`x-webhook-timestamp` + raw body)) — verified against `CASHFREE_WEBHOOK_SECRET` and `CASHFREE_SECRET_KEY`; ±5 min replay window; legacy `x-cashfree-*`/hex variants accepted.
* Cashfree reports amounts in **rupees**; the app stores **paise** (`rupeesToPaise`).
* Framework add-on receipts: `fwk_<key>_<trial|buy>_<org8>_<unique>` (keys may contain `_`; parsed from the end).

## Environment (production)

`CASHFREE_APP_ID`, `CASHFREE_SECRET_KEY`, `CASHFREE_WEBHOOK_SECRET` (if different), `NEXT_PUBLIC_CASHFREE_MODE=production`, `NEXT_PUBLIC_APP_URL` (https — used as the mandate return URL), `CRON_SECRET` (cron refuses to run without it).

## Tests

`lib/payments/*.test.ts` (signature, mandate id, receipts, order/subscription payloads), `lib/billing-status.test.ts` (grant, trial, renewal lapse), `lib/billing-plan-change.test.ts`.
