# Scheduled Audit Packs (Sprint 38)

Email the DPDP Audit Pack to an org's DPO/board on a cadence, plus an on-demand
"Send now". Built on `getAuditPack` + `buildAuditPackPdf` and the `sendEmail`
helper (ZeptoMail; dev-logs when no key).

## Configure (Admin → Audit Readiness)

The **Scheduled email delivery** card sets, per org:

- **Cadence** — `monthly` (30-day) or `weekly` (7-day), a day-threshold on
  `lastRunAt` (not calendar-aligned).
- **Recipients** — comma-separated email list.
- **Framework** — scope the pack, or all frameworks.
- **Enabled** — toggles scheduled delivery.

**Send now** delivers the current pack immediately to the recipients.

## Trigger (scheduled)

`POST /api/cron/audit-pack`, guarded by `CRON_SECRET`:

```bash
curl -X POST -H "Authorization: Bearer $CRON_SECRET" \
  https://<host>/api/cron/audit-pack
```

For every enabled, **due** schedule (`isScheduleDue`), the route generates the
pack PDF, emails it as an attachment to the recipients, stamps `lastRunAt`, and
writes an audit entry (`audit-pack.email-scheduled`). Schedule it daily via
Vercel Cron or any external scheduler — the per-schedule cadence decides whether
each org actually receives a pack on a given run.

## Email delivery

- `ZEPTOMAIL_API_KEY` set → real send via ZeptoMail (`EMAIL_FROM` sets the sender).
- No key (local/CI) → the email is **dev-logged** to the server console and the
  send returns `{ dev: true }`. The UI shows "Email not configured — sends are
  dev-logged."

Recipients are internal (DPO/board), so the emailed pack is the **full** PDF,
including the activity trail (unlike the public share landing, which is
counts-only).
