# Sprint 24 — Automation & Integrations

> **Thesis:** the next leap in value is **manual compliance → automated
> compliance** — exactly where Vanta / Drata / Sprinto win. Connectors
> auto-collect evidence and flip control status from live system config instead
> of manual upload; ticketing pushes remediation out and syncs status back.
> Do **not** add a 5th framework this sprint.

**Builds on Sprint 23:** the Controls Center, Control Health, Evidence Hub and
Trust Score now have a _live data feed_ instead of only manual input. Each
connector writes `Evidence` rows + can advance `AssessmentItem.status`, so
Mission Control / Audit Readiness / Trust Score all improve automatically.

**Reality check (decision needed):** real OAuth to Microsoft 365 / Google /
AWS / Azure / ServiceNow needs **per-provider client IDs + secrets** that only
you can provision. So this sprint ships:

1. A **connector framework** (provider interface, OAuth plumbing, sync worker) —
   fully testable with no external creds.
2. A **Manual/CSV import connector** + a **mock connector** that work offline
   (so the UX, tests and demo are green without secrets).
3. Each Tier-1+ provider as a **provider adapter** behind that interface — wired
   to real OAuth when you drop the credentials into env; until then it runs in
   mock mode and is clearly labelled "Not connected".

---

## Architecture (small, additive)

New Prisma models:

| Model | Purpose |
| ----- | ------- |
| `Connector { id, orgId, provider, status, config(Json), accessToken?, refreshToken?, expiresAt?, lastSyncedAt? }` | one row per connected integration per org |
| `SyncRun { id, connectorId, startedAt, finishedAt?, status, itemsCreated, error? }` | audit trail of each sync |
| `TrustShare { id, orgId, token, enabled, sections(String[]) }` | carried over from S23 — public Trust Center share |

`Evidence` gains a `source` field (`manual` \| `<provider>`) so auto-collected
evidence is distinguishable in the Evidence Hub. Tokens are encrypted at rest
(reuse/extend existing secret handling).

`src/lib/connectors/` — a provider registry. Each provider implements:

```
type Connector = {
  key: string;                       // "m365" | "google" | "jira" | ...
  label: string;
  tier: 1 | 2 | 3;
  authUrl(orgId): string;            // OAuth consent URL (or null = no-auth)
  exchangeCode(code): Promise<Tokens>;
  fetchEvidence(cfg): Promise<EvidenceDraft[]>;   // → Evidence rows
  pushTasks?(tasks): Promise<void>;  // ticketing (Jira/ServiceNow)
};
```

A scheduled **sync worker** (same pattern as `regwatch-ingest` cron) runs each
active connector's `fetchEvidence`, writes evidence, records a `SyncRun`.

---

## Phases & tasks

### P0 — Connector framework

**S24-1 — Connector model + provider registry + tests.**
`Connector`/`SyncRun` models + `prisma db push`. `src/lib/connectors/registry.ts`
provider interface + registry. A pure `mapEvidenceToControls()` + status
transition rules, unit-tested. Mock + Manual/CSV providers (no creds).

**S24-2 — Integrations settings page** (`/admin/integrations`).
List providers grouped by tier with Connect / Disconnect / status / last-synced.
"Connect" launches OAuth (or CSV upload for Manual). Gated to Admin + plan tier.
Shows mock/"Not connected" state cleanly when creds absent.

### P1 — Tier 1 (most common buyer stack)

**S24-3 — Microsoft 365 connector.** OAuth + evidence pull (identity/MFA, audit
log, file policies) → Evidence rows mapped to access/security controls.

**S24-4 — Google Workspace connector.** OAuth + evidence pull (admin settings,
2SV, sharing policies).

**S24-5 — Jira connector (ticketing).** Push remediation tasks out, sync status
back into `RemediationTask`. Two-way.

### P2 — Tier 2 (cloud config)

**S24-6 — AWS connector.** Read-only config evidence (IAM, encryption, logging)
→ auto-flip infra control status.

**S24-7 — Microsoft Azure connector.** Equivalent for Azure config.

### P3 — Tier 3 (enterprise)

**S24-8 — ServiceNow connector.** ITSM ticketing (like Jira).

**S24-9 — SharePoint connector.** Document evidence.

### P4 — Carryover, worker & verify

**S24-10 — Trust Center public share** (`/trust/[shareToken]` + `TrustShare`).
Deferred from S23-8. Tokenised, unauthenticated, read-only; org picks which
sections to expose. Toggle + copy-link in the internal Trust Center.

**S24-11 — Scheduled sync worker + cron doc.** Endpoint/cron that runs active
connectors, writes evidence + `SyncRun`, audited. Per-connector OAuth refresh.
Runbook documenting required env credentials per provider.

**S24-12 — Verify.** `format` · `ci` · `build` · `e2e` all green. New e2e:
integrations page lists providers; Manual/CSV import creates evidence; mock
connector sync writes evidence + a SyncRun; public Trust Center token page loads
unauthenticated. en/hi parity.

---

## Sequencing

```
S24-1 ─► S24-2 ─┬─► S24-3 (M365) ─┐
                ├─► S24-4 (Google) ┤
                ├─► S24-5 (Jira)   ┼─► S24-11 (sync worker) ─► S24-12 (verify)
                ├─► S24-6/7 (AWS/Azure)
                └─► S24-8/9 (ServiceNow/SharePoint)
S24-10 (Trust public share) ──────┘
```

Minimal valuable slice: **S24-1, S24-2, S24-5 (Jira), S24-11, S24-12** — a real
two-way integration + the framework + worker, provable end-to-end. Tier-1
evidence connectors (M365/Google) follow once their OAuth apps are registered.

## Open decisions (flag before build)

1. **Credentials** — do you have (or will you provision) OAuth apps for M365 /
   Google / Jira / AWS / Azure? If not, we ship the framework + Manual/CSV +
   mock now and wire real OAuth per-provider when creds land.
2. **Where integrations live** — `/admin/integrations` (admin-only) vs a
   top-level `Integrations` nav item. Default: under Admin.
3. **Token storage** — confirm an encryption-at-rest approach for connector
   tokens (env-key AES vs a managed secret store).

_Status: planning artifact only. No implementation has started — build kicks off
on explicit go-ahead._
