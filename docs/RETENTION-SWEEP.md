# Retention sweep cron (RET-4)

`POST /api/cron/retention-sweep` — recomputes the due-for-erasure worklist for
every org that has retention policies (DPDP §8(7)) and writes an audit-log entry
when anything is overdue or due soon.

## Fail-safe

This cron **never deletes personal data.** Erasure is always a human decision,
recorded via `POST /api/retention/action` (`erase` / `extend` / `hold` /
`release`). The sweep only recomputes and flags — the same computation already
powers the Retention worklist (`/governance/retention`), the Action Center
priorities, and the executive program-health rollup.

## Auth

Guarded by `CRON_SECRET` (Bearer). Set it in `.env.local` and the deploy
environment. The header is case-sensitive (`Authorization: Bearer <secret>`).

```bash
curl -X POST -H "Authorization: Bearer $CRON_SECRET" \
  https://<host>/api/cron/retention-sweep
```

## Schedule

Nightly is recommended (e.g. `0 1 * * *`, 01:00 UTC). Idempotent — running it
twice in a row produces the same flags; it only appends a `retention.sweep`
audit entry per affected org.

## Response

```json
{
  "ok": true,
  "swept": 3,
  "results": [{ "orgId": "...", "overdue": 2, "dueSoon": 1 }]
}
```
