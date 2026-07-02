# Sprint 32 — Consent Notice Versioning & Re-consent

> **Thesis:** under the DPDP Act consent must be **informed** — tied to the
> itemised **notice** that was presented. When a fiduciary materially changes a
> purpose's notice, the consent previously given against the old notice is no
> longer valid for the new processing; the data principal must **re-consent**.
> Sprint 32 adds notice **versioning** to the S27 consent module: each purpose
> carries a notice body + version; grants record the version they were given
> against; publishing a new version makes prior grants **stale ("re-consent
> due")** and surfaces them as gaps. Clears the S27 fast-follow.

**Builds on:** S27 (`ConsentPurposeDef`, `ConsentEntry`, public consent page,
ledger lib, console, program integration). Additive — small schema change + pure
re-consent logic + UI for editing/publishing notices.

---

## What it delivers

| Capability | Detail |
| ---------- | ------ |
| **Notice body + version** | Each consent purpose carries the itemised notice text shown to data principals, plus an integer `noticeVersion`. |
| **Versioned grants** | Every `ConsentEntry` records the `noticeVersion` it was given against. |
| **Publish new version** | An admin edits the notice and clicks "Publish new version" → `noticeVersion++` (audited). Prior grants are now against an older version. |
| **Re-consent due** | A grant on an older version is **stale**: surfaced per-purpose in the console, counted toward consent gaps / Program Health, and the data principal can re-consent on the public page (which always shows the current notice + version). |

---

## Architecture (additive)

Schema:

- `ConsentPurposeDef` gains `noticeBody String? @db.Text` and `noticeVersion Int @default(1)`.
- `ConsentEntry` gains `noticeVersion Int @default(1)` (the version the principal consented against).

`src/lib/consent/reconsent.ts` — **pure**: `staleConsents(currentConsents, purposeVersions)` → subjects whose latest grant is `granted: true` but on a version older than the purpose's current `noticeVersion`. Unit-tested. Extends the S27 ledger logic (which already derives "current" per subject+purpose).

---

## Phases & tasks

### P0 — Foundation

**S32-1 — Schema + re-consent lib + tests.**
Add `noticeBody`/`noticeVersion` to `ConsentPurposeDef` and `noticeVersion` to
`ConsentEntry`; `prisma db push`. `src/lib/consent/reconsent.ts` pure
`staleConsents()` + helper to fold stale counts into the per-purpose overview.
Vitest tests (granted-on-old-version → stale; current/withdrawn → not stale).

### P1 — Console & public page

**S32-2 — Notice editor + publish + versioned capture.**
Console: edit a purpose's notice body + **"Publish new version"** (bumps
`noticeVersion`, audited) + a per-purpose "re-consent due" count. Public
`/consent/[token]`: show the current notice body + version; the submit API
stamps `noticeVersion` on each `ConsentEntry`. Re-granting on the current version
clears stale.

### P2 — Integration & verify

**S32-3 — Program integration + verify.**
Stale (re-consent-due) consents fold into `getConsentGapCount` → Today's
Priorities / Program Health (already wired for consent gaps). `format` · `ci` ·
`build` · `e2e` green. New e2e: publish a new notice version → prior grant shows
"re-consent due"; re-grant on the public page clears it. en/hi parity.

---

## Sequencing

```
S32-1 ─► S32-2 ─► S32-3 (verify)
```

## Open decisions (flag before build)

1. **Change model** — notice `body` + `version` int **on the purpose** (default,
   simple; change history via the audit log) vs a separate `ConsentNotice`
   history table (richer, more schema). Default: on the purpose.
2. **Re-consent trigger** — only an explicit **"Publish new version"** bumps the
   version and invalidates prior grants (default); routine edits don't. Confirm —
   avoids silently invalidating consent on a typo fix.
3. **Stale handling** — stale grants count as gaps + show "re-consent due"; they
   are **not** auto-withdrawn (processing decision stays with the fiduciary).
   Default.

_Status: planning artifact only. No implementation has started — build kicks off
on explicit go-ahead._
