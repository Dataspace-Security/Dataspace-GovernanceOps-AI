# Sprint 38 — Scheduled & Emailed Audit Packs

> **Thesis:** the Audit Pack (S33–S37) is one click away — but compliance is a
> cadence, not an event. Sprint 38 makes the pack **come to you**: a per-org
> schedule (weekly/monthly) emails the regulator-ready PDF to the DPO/board, and
> a **"Send now"** action delivers it on demand. Built on the existing
> `sendEmail` helper (ZeptoMail, dev-logs without a key) and the `CRON_SECRET` cron
> pattern.

**Builds on:** `getAuditPack` + `buildAuditPackPdf` (S33–S37), `src/lib/mail.ts`
(`sendEmail`, `emailEnabled`), and `/api/cron/connector-sync` (CRON_SECRET bearer).

---

## What it delivers

| Capability | Surface |
| ---------- | ------- |
| Per-org schedule (weekly/monthly, recipients, framework, enable) | Audit Readiness settings + `/api/audit-pack-schedule` |
| **Send now** — email the current pack to recipients immediately | Audit Readiness button + `/api/audit-pack-schedule/send` |
| Scheduled delivery — cron emails the pack to due schedules | `/api/cron/audit-pack` (CRON_SECRET) |
| PDF delivered as an email attachment | `sendEmail` extended with attachments |
| Pure due-logic (cadence + lastRunAt) | `lib/compliance/audit-pack-schedule.ts` + tests |

---

## Architecture

**Model** (`prisma db push`, no migration):

- `AuditPackSchedule { id, orgId @unique, cadence ("weekly"|"monthly"),
  recipients String[], framework String?, enabled Boolean, lastRunAt DateTime?,
  createdAt }`

**Pure logic** `lib/compliance/audit-pack-schedule.ts` (unit-tested):

- `cadenceDays(cadence) → 7 | 30`
- `isScheduleDue(schedule, now) → boolean` (enabled + recipients + (never run OR
  `now − lastRunAt ≥ cadenceDays`))
- `nextRunLabel(schedule, now) → string` (for the settings UI).

**Email** — extend `sendEmail` with an optional `attachments` arg (ZeptoMail
`attachments: [{ filename, content }]`); no key → dev-logs as today. Add
`auditPackEmail(orgName, summary)` HTML template.

**Routes:**

- `GET/POST /api/audit-pack-schedule` — read/save the org's schedule (Admin,
  governance-gated, audited).
- `POST /api/audit-pack-schedule/send` — generate + email the pack now to the
  saved recipients (Admin); returns `{ sent, dev }`.
- `POST /api/cron/audit-pack` — CRON_SECRET-guarded; for every **due** schedule,
  generate the pack PDF, email it to recipients, stamp `lastRunAt`, audit.

**UI** — a schedule card on Audit Readiness (admin): cadence select, recipients
(comma-separated), framework, enable toggle, "Save", and "Send now". Shows the
next-run label and an "email not configured (dev-logs)" hint when `!emailEnabled`.

---

## Phases & tasks

### P0 — Model + pure logic

**S38-1 — Schedule model + due-logic + tests.** `AuditPackSchedule` (`db push`);
`cadenceDays`/`isScheduleDue`/`nextRunLabel` pure + vitest.

### P1 — Email + send

**S38-2 — Email attachment + schedule API + "Send now".** Extend `sendEmail`
with attachments + `auditPackEmail` template; `/api/audit-pack-schedule`
(read/save) and `/api/audit-pack-schedule/send` (immediate). Admin schedule card
on Audit Readiness.

**S38-3 — Cron delivery.** `/api/cron/audit-pack` (CRON_SECRET) → due schedules
→ generate + email + stamp `lastRunAt` + audit. Cron doc entry.

### P2 — Verify

**S38-4 — Verify.** `format` · `ci` · `build` · `e2e` green. New e2e: save a
schedule, "Send now" returns ok (dev-log path in CI), cron route 401s without
the secret and runs with it. Unit tests for due-logic. en/hi. Live-check.

---

## Sequencing

```
S38-1 ─► S38-2 ─► S38-3 ─► S38-4 (verify)
```

## Open decisions (flag before build)

1. **One schedule per org** (default) vs many. Default: one (`orgId @unique`) —
   matches the single-cadence reality; multiple is a later extension.
2. **Delivery format** — **PDF attachment** of the full pack (recipients are
   internal DPO/board, so the activity trail is included). Default: attachment.
   (A public-link email is an alternative but less self-contained.)
3. **Cadence granularity** — weekly (7d) / monthly (30d) via a simple
   day-threshold on `lastRunAt` (not calendar-aligned). Default: threshold.
4. **No key in this env** — `emailEnabled` is false here, so "Send now" and the
   cron **dev-log** the email rather than send. Tests assert the dev path; real
   delivery activates the moment `ZEPTOMAIL_API_KEY` is set (S5 env-ready discipline).

_Status: **shipped** with all four defaults (one schedule per org · PDF
attachment of the full pack · day-threshold cadence · dev-logs without a key)._

- **Model:** `AuditPackSchedule` (`orgId @unique`, cadence, recipients, framework, enabled, lastRunAt) via `db push`. Pure `cadenceDays`/`isScheduleDue`/`nextRunLabel` (5 tests).
- **Email:** `sendEmail` extended with attachments + `auditPackEmail` template; shared `emailAuditPack(orgId, recipients, framework)` mailer (builds the PDF, attaches it).
- **Routes:** `GET/POST /api/audit-pack-schedule` (read/save), `POST /api/audit-pack-schedule/send` (Send now), `POST /api/cron/audit-pack` (CRON_SECRET → due schedules → email + stamp lastRunAt + audit).
- **UI:** admin "Scheduled email delivery" card on Audit Readiness (cadence · recipients · framework · enable · Save · Send now · next-run label · dev hint).
- **Doc:** `docs/AUDIT-PACK-SCHEDULE.md`.
- **Verified:** prettier · eslint · tsc · **239 unit tests** · build (3 new routes) · **41 e2e (2 new)** green; live: cron 401 without secret, en/hi parity, Send-now dev-logs the email + attachment.
