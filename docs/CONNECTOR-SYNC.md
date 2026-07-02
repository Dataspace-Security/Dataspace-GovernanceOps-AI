# Connector Sync (Sprint 24)

Automated evidence collection. Each connected integration (`Connector` row) is
synced on a schedule: the worker synthesises/collects evidence drafts, maps them
to the org's latest assessment controls, writes `Evidence` rows tagged with the
provider, and records a `SyncRun`.

## Modes

- **Mock mode** (`Connector.status = "mock"`) — no external calls. Uses each
  provider's declarative `mockEvidence`. This is the default until OAuth
  credentials are configured, and is what runs in CI/e2e.
- **Connected mode** (`status = "connected"`) — real provider API calls via the
  provider adapter's `fetchEvidence` (wired per-provider once creds land).

## Trigger

`POST /api/cron/connector-sync`, guarded by `CRON_SECRET`:

```bash
curl -X POST -H "Authorization: Bearer $CRON_SECRET" \
  https://<host>/api/cron/connector-sync
```

Options for scheduling:

- **Vercel Cron** — add to `vercel.json` (e.g. daily), pointing at the route.
- **External scheduler** — any cron hitting the endpoint with the bearer token.

Manual / per-connector sync is also available from **Admin → Integrations**
("Sync now" / "Import").

## Required env credentials (per provider, for connected mode)

| Provider    | Env vars (when wiring real OAuth)                |
| ----------- | ------------------------------------------------ |
| Microsoft 365 / Azure | `MS_CLIENT_ID`, `MS_CLIENT_SECRET`, `MS_TENANT_ID` |
| Google Workspace      | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`         |
| Jira                  | `JIRA_CLIENT_ID`, `JIRA_CLIENT_SECRET` (or API token) |
| AWS                   | IAM read-only role / access keys                  |
| ServiceNow            | instance URL + OAuth client                       |
| SharePoint            | (covered by Microsoft 365 app registration)       |

Until these are set, the corresponding provider stays in mock mode and is
labelled "Not connected" in the Integrations UI.

**Live OAuth connect (env-ready):** when a provider's client id + secret are set
in env, the Integrations page shows **"Connect (OAuth)"** which redirects through
`/api/integrations/oauth/start` → the provider consent screen →
`/api/integrations/oauth/callback`, where the code is exchanged and tokens are
stored **encrypted** (`setConnectorTokens`). State is HMAC-signed and bound to
the admin's org (CSRF + tenant safety). With no creds the provider stays in mock
mode ("Connect" → mock). Configure these and add the redirect URI
`{APP_URL}/api/integrations/oauth/callback` to each provider's OAuth app:

| Provider(s) | Env vars |
| ----------- | -------- |
| Microsoft 365 / Azure / SharePoint | `MS_CLIENT_ID`, `MS_CLIENT_SECRET`, `MS_TENANT_ID` |
| Google Workspace | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` |
| Jira | `JIRA_CLIENT_ID`, `JIRA_CLIENT_SECRET` |
| ServiceNow | `SERVICENOW_CLIENT_ID`, `SERVICENOW_CLIENT_SECRET`, `SERVICENOW_INSTANCE` |
| AWS (keys, not OAuth) | `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` |

> Note: the OAuth **connect/token-exchange** flow is live; per-provider
> `fetchEvidence` real API calls remain a documented follow-on (sync still uses
> mock evidence until each provider's fetch is implemented).

**Token encryption (hardening):** connector OAuth tokens are encrypted at rest
with AES-256-GCM (`src/lib/crypto.ts`, keyed by `APP_ENCRYPTION_KEY`). The real
OAuth flows MUST persist tokens via `setConnectorTokens` / read via
`readConnectorTokens` (`src/lib/connectors/tokens.ts`) — never write the columns
directly. With no `APP_ENCRYPTION_KEY` (local dev) values pass through
unencrypted.

**Auto-advance (hardening):** when a sync writes evidence onto a
not-yet-started control, the control advances `not_implemented → partial` and
the assessment score is recomputed — so connector automation actually moves
readiness, not just attaches files.
