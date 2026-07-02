# Sprint 35 — Public Audit Pack Landing & Share Management

> **Thesis:** Sprint 34 gave the Audit Pack a tokenised public link — but it
> streams a raw PDF, and an org can only have one link at a time (a single
> enable/disable toggle). Sprint 35 makes sharing **presentable and managed**:
>
> 1. a **branded landing page** at `/audit-pack/[token]` (org header, a posture
>    preview, an expiry notice and a prominent _Download PDF_ button) — what a
>    regulator actually opens, instead of a browser PDF dump; and
> 2. an admin **share manager** — multiple named, framework-scoped, expiring
>    links each with **revoke** and **regenerate (rotate token)**, shown in a
>    live list with status.

**Builds on:** the `AuditPackShare` model + `isShareActive` + public
`/api/audit-pack/[token]` route (S34), and the public Trust Center share page
pattern at `/[locale]/share/[token]` (S24).

---

## What it delivers

| Capability | Surface |
| ---------- | ------- |
| Branded, no-login landing with posture preview + download CTA + expiry notice | `/[locale]/audit-pack/[token]` (page) |
| Friendly "link expired / not found" state | same page |
| Multiple named, framework-scoped, expiring share links per org | `AuditPackShare` (model change) |
| Create / revoke / regenerate-token, with a live status list | Audit Readiness (admin) + `/api/audit-pack-share` |
| Last-accessed tracking ("never opened" / "opened 2d ago") | stamped on landing-page view |

---

## Architecture

**Model change (`AuditPackShare`).** Today it's one-per-org (`orgId @unique`).
Evolve to many-per-org:

- drop `@unique` on `orgId`; add `label String`, `lastAccessedAt DateTime?`.
- keep `token @unique`, `enabled`, `framework`, `expiresAt`, `createdAt`.
- `prisma db push` (no migration, per convention). The existing single row stays
  valid — it just gains a default label.

**Pure logic.** Add `shareStatusLabel(share, now) → "active" | "expired" |
"disabled"` next to `isShareActive`; unit-tested.

**Landing page** `/[locale]/audit-pack/[token]/page.tsx` — server component, no
auth (mirrors `/share/[token]`). Looks up the share; inactive → a calm
expired/not-found card (not a 404 dump). Active → org header, scope (framework +
generated date), headline stats from `getAuditPack(orgId, {framework,
includeActivity:false})` + `summarizeAuditPack` (Trust Score, audit-ready avg,
open items), an **expiry notice**, and a **Download PDF** button → the existing
`/api/audit-pack/[token]`. Stamps `lastAccessedAt`.

**Share manager.** `/api/audit-pack-share` gains list/create/rotate/revoke
(Admin, audited). The Audit Readiness admin control becomes a small manager:
each share as a row (label · framework · status chip · expiry · copy public
link), plus a create form and per-row **revoke** + **regenerate**.

---

## Phases & tasks

### P0 — Model + pure logic

**S35-1 — Multi-share model + status helper.** Evolve `AuditPackShare`
(many-per-org, `label`, `lastAccessedAt`); `db push`; add pure
`shareStatusLabel` + tests.

### P1 — Branded landing page

**S35-2 — Public landing page.** `/[locale]/audit-pack/[token]` with the posture
preview, expiry notice, download CTA, and the expired/not-found state. Stamp
`lastAccessedAt` on view.

**S35-3 — Human-facing link.** Point the admin "copy link" + the share record's
shown URL at the landing page (`/audit-pack/<token>`); keep the API route as the
download target the page's button hits.

### P2 — Share management

**S35-4 — Share manager (API + UI).** `/api/audit-pack-share`
list/create/rotate/revoke (Admin, audited); Audit Readiness admin manager with
create form + per-row revoke/regenerate + status list.

### P3 — Verify

**S35-5 — Verify.** `format` · `ci` · `build` · `e2e` green. New e2e: landing
renders for a valid token (download button present); expired/unknown shows the
friendly state; admin creates a second share, regenerates one (old token dies),
revokes one. en/hi parity. Live-check.

---

## Sequencing

```
S35-1 ─► S35-2 ─► S35-3 ─┐
   └────► S35-4 ──────────┴─► S35-5 (verify)
```

## Open decisions (flag before build)

1. **One vs many shares** — default: **many named shares per org** (matches a
   "shares list" with revoke/regenerate; lets you hand different auditors
   different scopes). Alternative: keep single-per-org and only add
   rotate-token + the landing page. Default: **many.**
2. **Landing preview depth** — default: **headline only** (Trust Score, audit-
   ready %, open items, framework scores) — never the activity trail or raw
   registers (those stay in the authenticated/download paths). Confirm.
3. **Revoke semantics** — default: **delete the share row** (link dies
   permanently). "Disable" (toggle off, keep the row) remains available too.
4. **Regenerate** — rotates to a new token, **immediately invalidating the old
   link**; expiry resets to the default 30 days unless overridden.

_Status: **shipped** with all four defaults (many named shares · headline-only
preview · revoke = delete · regenerate rotates token + resets 30-day expiry)._

- **Model:** `AuditPackShare` now many-per-org (`label`, `lastAccessedAt`; `orgId` indexed, not unique); `db push`. Pure `shareStatusLabel` (+ `isShareActive`) tested.
- **Landing:** `/[locale]/audit-pack/[token]` — public, no-auth posture preview (Trust Score gauge, audit-ready %, open items, framework bars), expiry notice, Download PDF button → `/api/audit-pack/[token]`, calm expired/not-found state, stamps `lastAccessedAt`.
- **Manager:** `/api/audit-pack-share` GET/POST/PATCH(enable·disable·rotate)/DELETE (Admin, audited); Audit Readiness admin manager — create form + per-row status chip, copy (landing URL), regenerate, enable/disable, revoke.
- **Verified:** prettier · eslint · tsc · **222 unit tests** · build (136 routes incl. the landing page) · **35 e2e (3 new + 3 updated)** green; live: landing 200 in en/hi, auth pages 307, rotate kills the old token.
