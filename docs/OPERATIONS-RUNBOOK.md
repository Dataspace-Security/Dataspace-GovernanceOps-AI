# Operations Runbook — Dataspace GovernanceOps AI

DOC-02 (`docs/review/2026-11-22`). This document is the single source of
operational truth for running, backing up, restoring, rolling back, rotating
secrets, and escalating incidents for the production deployment.

Where a procedure depends on a fact that lives outside this repository
(host panel settings, provider consoles, cron jobs on the host), the step
names the thing to check and leaves a **record** field — fill it in when the
step is executed. A runbook step nobody has ever executed and written down is
not a procedure; it is hope.

## 0. Open questions — answer these first (the P1 behind DOC-02)

The register keeps this finding at P1 until each of the following is
confirmed in the live deployment. **Record the answer and the date next to
each item; the runbook is not complete until these rows are filled.**

| # | Question | Answer | Date |
|---|----------|--------|------|
| Q1 | Is a scheduled Postgres backup configured on the production host (pg_dump/cron or provider-managed)? Where do the dumps land, and how long are they kept? | | |
| Q2 | When was a database restore last tested end to end (dump → fresh DB → app health)? | | |
| Q3 | Is versioning or replication enabled on the evidence store bucket (`S3_BUCKET`, default `dataspacesecurity` on Contabo S3 `eu2`)? | | |
| Q4 | Are the eight `/api/cron/*` jobs actually scheduled (see OPS-04 — until then they only run if something calls them)? | | |
| Q5 | Is the Sentry DSN set (production errors visible)? Is the OpenTelemetry exporter pointed at a collector, or deliberately off? | | |

---

## 1. Systems inventory (what we run, and where)

| Component | Notes |
|-----------|-------|
| App image | Node 22-alpine single Next.js build (`output: standalone`), image built by CI from the release commit; deployed via Coolify webhook from GitHub Actions (`COOLIFY_WEBHOOK_URL` / `COOLIFY_TOKEN`). |
| Database | Postgres (`DATABASE_URL` / `DIRECT_URL`). Migrations apply at container start: `docker-entrypoint.sh` runs `prisma migrate deploy` (forward-only, idempotent). |
| Evidence object store | Contabo S3 (`eu2.contabostorage.com`), bucket `dataspacesecurity` (defaults in `.env.example`). Evidence is served only through the authenticated, tenant-scoped route `/api/compliance/evidence/[id]/file` — never via a public bucket URL. |
| Secrets | `AUTH_SECRET` (Better Auth), `APP_ENCRYPTION_KEY` (AES-256-GCM at-rest encryption of connector OAuth tokens, `src/lib/crypto.ts`), `CASHFREE_*`, `ZEPTOMAIL_API_KEY`, Google/Microsoft OAuth secrets, `SENTRY_DSN`. |
| Monitoring | Sentry (server + edge, 10% trace sampling — see OPS-03), `/api/health` (exempt from the IP limiter — REL-02), CI post-deploy health poll (`PROD_DEPLOY_APP_URL`), browser error-boundary reporting via the `/monitoring` tunnel route. |
| Cron | `/api/cron/*` handlers exist (assessment expiry, consent re-consent, regulatory watch, connector sync, etc.). **Scheduling is OPS-04 (stage 4) — do not assume any job runs on a timer today.** |

## 2. Backups

### 2.1 Policy (target — confirm against Q1/Q3 before relying on it)

| Store | Schedule | Mechanism | Retention | RPO |
|-------|----------|-----------|-----------|-----|
| Postgres | daily (02:00 IST) | logical dump `pg_dump -Fc` (custom format — restorable, compresses) | 14 daily + 8 weekly on the host; one copy off-host | 24 h |
| Evidence S3 | continuous | enable bucket **versioning** (and replication if cost allows); deletes/overwrites become recoverable versions | keep last 30 days of versions | ~0 (object store) |

> The migration history cannot rebuild the schema (DB-01: it is not
> baseline-true). A dump is therefore the recovery mechanism — not
> "recreate the DB from `prisma migrate deploy`".

### 2.2 Create a Postgres backup (procedure)

```bash
# From a host that can reach the production DB, into a directory you also
# copy off-host (Q1):
pg_dump --format=custom --compress=6 --no-owner --no-privileges \
  --file="/backups/dataspace-$(date +%F).dump" "$DATABASE_URL"
ls -lh /backups/   # confirm the file is non-trivial in size
```

- The dump must be taken while the app is running (logical dump is
  consistent; it does not lock the DB).
- Copy each dump off-host (object storage or a second machine). An on-host
  dump that dies with the host is not a backup.
- **Record:** `Last dump: <timestamp> · size <MB> · copied off-host: yes/no · by <name>`

### 2.3 Restore test (run at least quarterly; record in Q2)

```bash
# 1. Fresh empty database on a scratch instance (never the live one):
createdb restore-test

# 2. Restore:
pg_restore --clean --if-exists --no-owner -d restore-test /backups/dataspace-<ts>.dump

# 3. Point a scratch app build at it (DATABASE_URL / DIRECT_URL), start it,
#    and check:
#   - GET /api/health → 200
#   - a seeded/known org renders its dashboard in a browser
#   - row counts sanity: psql -c "select count(*) from \"User\"" / "Organisation"
# 4. Drop the scratch database.
# Record: "Restore test passed <date> · dump <ts> · took <minutes> · by <name>"
```

A restore that has not been tested is a hypothesis.

### 2.4 Evidence-store recovery

- With versioning enabled: a delete/overwrite of an evidence object is
  recovered by restoring the previous version from the S3 console or CLI
  (`aws s3api list-object-versions`, then `restore`/`copy`).
- **Record:** `Versioning confirmed on <bucket> on <date> (Q3)`.

## 3. Deployment & rollback

### 3.1 Normal deploy

1. CI is green on the release commit (format, lint, typecheck, route
   locations, unit tests, build — see OPS-02; the deploy is gated on it).
2. GitHub Actions posts to the Coolify webhook; the new image is pulled and
   the container (re)started. The entrypoint runs `prisma migrate deploy`
   (forward-only; it does not drop anything).
3. CI's "Verify deploy" job polls `GET /api/health` on
   `PROD_DEPLOY_APP_URL` and fails the pipeline if it does not reach 200.

### 3.2 Rollback — application (the common case)

```text
1. Deploy the previous good image (Coolify: previous release; or
   `git revert <bad-commit>` + CI + push).
2. Confirm /api/health = 200 and Sentry error rate returned to baseline.
```

**Schema rule:** roll the *application* back, never the *schema* back.
Migrations are forward-only (`migrate deploy` is idempotent but has no
downward step in this project), and any code older than a migration will
read a schema it does not know. Where a future release needs a schema
change, keep it **additive** (new nullable columns / new tables) so the
previous image still runs against the newer schema. This is the same
pattern already used by recent additive migrations (e.g.
`20261124_evidence_is_simulated`).

### 3.3 Rollback — billing (payments must keep working)

See `docs/RAZORPAY-GOLIVE.md` §5: unset `CASHFREE_APP_ID` /
`CASHFREE_SECRET_KEY` to stop accepting new live payments; existing
subscriptions keep their last-known status until the next webhook. Re-set
them when the app is rolled forward again.

### 3.4 Rollback — environment / secrets

A secret change that breaks the app is rolled back by restoring the previous
value of the env var in the Coolify environment and redeploying. `AUTH_SECRET`
must never be changed casually (invalidates all sessions — see §5).

## 4. Migration & database change policy

- **Only CI applies schema changes** — the container entrypoint's
  `migrate deploy` is the application point; a failing migration must fail
  the deploy, not limp along with a broken schema.
- Migration history is not trusted to build a schema from scratch (DB-01);
  treat `prisma/migrations` as a *change log*, and the daily dump + restore
  test (§2) as the recovery path. Do not "fix" a broken production DB by
  dropping and re-applying the migration chain.
- **Advisory locks:** `migrate deploy` takes a lock; run migrations before
  heavy traffic where possible (the deploy window does this).
- **No manual production DDL** outside this process. One-off data fixes go
  through a reviewed script or a migration, never a hand-typed `UPDATE`.
- Rollback of a *data* migration: there is no generic one. Data migrations
  must be written to be reversible or guarded, and tested for reversibility
  in staging first.

## 5. Secret rotation

| Secret | Rotation | Procedure |
|--------|----------|-----------|
| `AUTH_SECRET` | only after an incident / compromise, or at most yearly | **All sessions are invalidated.** Generate `openssl rand -base64 32`, deploy to all replicas at once (rolling restart is fine — no local state), and expect users to re-authenticate. |
| `APP_ENCRYPTION_KEY` | only on compromise | **The old key must stay available.** Stored connector OAuth tokens are encrypted with it (`enc:v1:` blobs in `src/lib/crypto.ts`). Rotate by: (1) keep the old value, (2) decrypt the affected rows with the old key, (3) re-encrypt with the new key in a data migration, (4) then retire the old key. Rotating and discarding the old key destroys stored connector credentials — do not do it. |
| `CASHFREE_*` / webhook secret | on compromise or annually | Rotate in the Cashfree dashboard, then update the env vars and confirm a test webhook delivers `200` (checklist in `docs/RAZORPAY-GOLIVE.md`). |
| `ZEPTOMAIL_API_KEY` | on compromise | Regenerate in the ZeptoMail console; update the env var; send a test email. |
| Google / Microsoft OAuth client secrets | on compromise | Rotate in the provider console; the new secret is picked up on next deploy. |
| DB / S3 credentials | on compromise | Rotate at the provider, update `DATABASE_URL` / `S3_*` env vars, redeploy. Verify `/api/health` and an evidence-file fetch. |

**Record** each rotation: `secret <name> rotated <date> · by <name> · old key kept? (for APP_ENCRYPTION_KEY)`.

## 6. Monitoring, alerting & escalation

- **Errors:** Sentry (server + edge + error boundaries). Set the DSN (Q5);
  alerts page on a sharp rise in the `production` project.
- **Uptime:** point an external monitor (provider health-check or
  UptimeRobot/Pingdom) at `GET /api/health` — it is exempt from the IP
  limiter (REL-02), so an external probe is the right target. Alert on 2
  consecutive failures.
- **Errors:** Sentry release/transaction alerts for a 5xx spike after a
  deploy; treat "5xx rate > 1% for 5 min" as a page-worthy condition.
- **Deploy health:** CI already fails the pipeline if `/api/health` does not
  reach 200 after deploy (§3.1) — that is the first line; the external
  monitor is the second.

**Escalation:** on-call owner (set the name) → product owner →
`SECURITY_EMAIL` (audit@dataspacesecurity.com) for a security incident
(exposed secret, evidence-store access). Security incidents follow the
breach/DPDP obligations in `docs/SPRINT-26-BREACH-INCIDENT.md`.

## 7. Incident response

1. **Detect** — alert (Sentry / uptime / user report) or the post-deploy
   health poll failing.
2. **Triage (first 10 min)** — is it app, DB, object store, or a secret?
   Check `/api/health`, Sentry error rate, DB connection pool, and whether
   a deploy just happened.
3. **Decide: rollback or fix-forward** — application regressions → §3.2
   rollback; DB/object-store failures → §2 recovery; a bad secret → §4/§5.
   Prefer the smallest reversible step.
4. **Communicate** — post a dated incident channel note: impact, hypothesis,
   actions, timeline. Update as it evolves.
5. **Resolve & verify** — after the fix, confirm `/api/health` = 200,
   Sentry rate is back to baseline, and (for data incidents) that no
   customer evidence was lost or exposed.
6. **Post-mortem (within 3 business days)** — timeline, root cause, what
   worked, what didn't, and the follow-ups that turn into tracked issues.
   Write it in `docs/incidents/<date>-<slug>.md` (create the folder on the
   first incident).

## 8. Standing checklist (each quarter + after each major incident)

- [ ] Q1–Q5 answered and dated (§0)
- [ ] Postgres restore test executed and recorded (§2.3)
- [ ] S3 versioning confirmed (§2.4)
- [ ] `APP_ENCRYPTION_KEY` / `AUTH_SECRET` rotation due or done (§5)
- [ ] Cron jobs scheduled and idempotent (revisit when OPS-04 lands —
      until then, do *not* assume the timed jobs in §1 run)
- [ ] Sentry DSN + external uptime check alive and paged to the right owner
- [ ] One recent incident post-mortem read by the team
