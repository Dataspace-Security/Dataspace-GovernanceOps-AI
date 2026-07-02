# Sprint 27 — Consent Management Operations

> **Thesis:** the DPDP Act is built on **consent** — it must be free, specific,
> informed, unambiguous, and **as easy to withdraw as to give** (§6). A Data
> Fiduciary must serve an itemised **notice** per purpose, keep an auditable
> record of consents and withdrawals, and honour withdrawal by ceasing
> processing. The platform has assess → automate → operate-rights → operate-
> breaches; Sprint 27 adds **operate-consent**: the fiduciary's own
> consent notices, a public grant/withdraw page, an append-only consent ledger,
> and per-purpose analytics + export.

**Builds on:** the existing consent-ledger _concept_ (`ConsentPurpose`/
`ConsentRecord` are the platform's own user-consent; this sprint adds **org-
scoped** consent for the fiduciary's _data principals_), the S25/S26 console +
public-token + ledger + export patterns, and links the DSR `consent_withdrawal`
request type (S25) into the same ledger.

---

## What it delivers

| Capability | Detail |
| ---------- | ------ |
| **Consent purposes** | The fiduciary defines its processing purposes (name, description, required?, active) — its consent catalogue. |
| **Public consent page** | A per-org tokenised page `/consent/[token]` where a data principal grants/withdraws consent per purpose — withdrawal is one click, "as easy as giving". |
| **Consent ledger** | Append-only record of every grant/withdraw (subject ref, purpose, source, timestamp); current state = latest per subject+purpose. |
| **Collection API** | `POST /api/consent/[token]` so the fiduciary's own apps/site can record consents with the purpose + source. |
| **Analytics & export** | Per-purpose grant/withdrawal rates, ledger view, CSV export for audits. |

---

## Architecture (additive, mirrors S25/S26)

New Prisma models:

| Model | Purpose |
| ----- | ------- |
| `ConsentPurposeDef { id, orgId, name, description, required, active, createdAt }` | the fiduciary's consent purposes |
| `ConsentEntry { id, orgId, purposeId, subjectRef, granted, source, createdAt }` | append-only consent ledger (subjectRef = email/opaque id) |
| `ConsentShare { orgId, token, enabled }` | tokenised public consent page (mirrors `DsrShare`/`TrustShare`) |

`src/lib/consent/ledger.ts` — pure: `currentConsents(entries)` → latest grant/withdraw per (subjectRef, purposeId); `grantStats(entries, purposeId)` → `{ granted, withdrawn, rate }`. Unit-tested. (Append-only: never mutate; "current" is always derived.)

---

## Phases & tasks

### P0 — Foundation

**S27-1 — Consent models + pure ledger lib + tests.**
`ConsentPurposeDef` / `ConsentEntry` / `ConsentShare` models; `prisma db push`.
`src/lib/consent/ledger.ts` pure `currentConsents` + `grantStats` (derive current
state from the append-only log). Vitest tests. No UI.

### P1 — Console & public capture

**S27-2 — Consent console** (`/governance/consent`, governance-gated).
Manage purposes (create / activate / deactivate), per-purpose grant vs withdrawal
stats, recent ledger entries, CSV export. Linked from Governance + a Mission
Control tile (required-consent gaps).

**S27-3 — Public consent + withdrawal page** (`/consent/[token]`).
Unauthenticated: shows the org's active purposes with grant/withdraw toggles for
a given subject (identified by email); each action appends a `ConsentEntry`.
Withdrawal is a single toggle — "as easy as giving". 404 on bad/disabled token.

### P2 — Integration & audit

**S27-4 — Collection API + DSR link + share toggle.**
`POST /api/consent/[token]` for programmatic capture (subjectRef, purposeId,
granted, source). A `consent_withdrawal` DSR (S25) resolving "records" a
withdrawal entry, tying the two ledgers together. Admin enable/copy the public
consent link from the console (`ConsentShare`). Required-consent gaps feed
`getProgramHealth` / Today's Priorities.

### P3 — Verify

**S27-5 — Verify.** `format` · `ci` · `build` · `e2e` green. New e2e: create a
purpose → enable the public link → grant then withdraw via the public page →
ledger reflects current state in the console; bad token 404s. en/hi parity.

---

## Sequencing

```
S27-1 ─► S27-2 ─► S27-3 ─► S27-4 ─► S27-5 (verify)
```

Minimal valuable slice: **S27-1, S27-2, S27-3, S27-5** — purposes + public
grant/withdraw + ledger, provable end-to-end. Collection API + DSR link (S27-4)
layer on.

## Open decisions (flag before build)

1. **Subject identity** — identify data principals by **email** on the public
   page (default, simplest) vs an opaque token per subject. Default: email.
2. **Model reuse** — add **new org-scoped** consent models (default — these are
   the fiduciary's data principals, distinct from the platform's own
   `ConsentRecord` for app users) vs extend the existing ones. Default: new.
3. **Notice versioning / re-consent** — keep purposes simple this sprint; notice
   version + forced re-consent on change is a fast-follow. Confirm out-of-scope.

_Status: planning artifact only. No implementation has started — build kicks off
on explicit go-ahead._
