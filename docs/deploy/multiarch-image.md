# Multi-arch image for Temps (amd64 + arm64)

Status: **proposal**. The image workflow exists; nothing below has been
executed against Temps.

## Why

Temps builds governance-ops from git with the `nextjs` preset on the amd64
control plane, so the result is amd64-only and can only run on temps-worker
(node 6). The target placement is temps-worker (6, amd64) → oracle-main (10,
arm64) → oracle-vm2-dss (11, arm64), with contabo-ds (9) as the fallback, which
needs an image that has both platforms.

## What the workflow does

`.github/workflows/image.yml`

- Builds `linux/amd64` on `ubuntu-24.04` and `linux/arm64` natively on
  `ubuntu-24.04-arm` (no QEMU anywhere). Override the arm64 runner label with
  the `ARM64_RUNNER` repo variable.
- Smoke-tests each image **on its own architecture** before pushing: starts a
  throwaway Postgres, runs the container (entrypoint runs
  `prisma migrate deploy` on the empty DB), requires `GET /api/health` = 200 with
  the DB healthy, `GET /en` = 200, and the production URL inlined in
  `/sitemap.xml`. A failed migration only raises a warning, because the
  migration history currently can't build an empty database:
  `20261031_consultant_license_seats_used` alters `"ConsultantLicense"`, but no
  migration creates that table (production got it from `prisma db push`). A
  fresh environment or a DB restore that relies on migrations would hit this.
  The production DB is not affected.
- Pushes each platform by digest, then publishes one multi-arch tag and
  checks that both `linux/amd64` and `linux/arm64` are in the index.
- Image: `ghcr.io/dataspace-security/dataspace-governanceops-ai`
  - `main` → `main-<sha>`, `latest`, `sha-<sha>`
  - `ci/**` branches → `<branch-slug>`, `sha-<sha>` (for testing)
  - PRs that touch the Docker/Prisma/deps files → build + smoke test only,
    nothing pushed.

### Build-time public variables

Next.js inlines `NEXT_PUBLIC_*` into **server and client** bundles at
`next build`. Runtime env vars cannot change them afterwards. This matters here:
`NEXT_PUBLIC_APP_URL` is Better Auth's `baseURL` and `trustedOrigins`, the base
for e-mail links, the sitemap, and the fallback for `AUTH_URL`/`CORS_ORIGIN`
(both of which are `${NEXT_PUBLIC_APP_URL}` in Temps). An image built without it
would use `http://localhost:3000`, which breaks sign-in.

The Dockerfile now takes them as build args (`ARG`); the workflow passes them
from repo **variables** (not secrets — they ship to every browser):

| Repo variable | Default in workflow | Notes |
|---|---|---|
| `NEXT_PUBLIC_APP_URL` | `https://governanceops.dataspacesecurity.com` | Same as Temps production today |
| `NEXT_PUBLIC_CASHFREE_APP_ID` | empty | Set to the value in Temps (a live, non-`TEST` app id). Used by the client checkout to pick sandbox vs production; when empty it falls back to `NODE_ENV` = production, so the result is the same today |
| `NEXT_PUBLIC_CASHFREE_MODE` | empty | Optional explicit `sandbox`/`production` |

After the switch, changing one of these in Temps has no effect. Change the repo
variable and rebuild instead. Empty build args are dropped, so a Temps git build
from the same Dockerfile behaves as before.

## Is it stateless? Can it run one copy on each of the 3 India nodes?

**Yes, with the caveats below.** Nothing needs a shared local disk or a
single-instance scheduler.

| Concern | Finding | Multi-replica impact |
|---|---|---|
| Uploaded files (evidence, policies, VAPT, reports) | `src/lib/compliance/storage.ts`: S3 when `S3_BUCKET`, `S3_ENDPOINT`, `S3_ACCESS_KEY_ID` and `S3_SECRET_ACCESS_KEY` are all set, else local `.uploads/`. **All four are set in Temps production** (Contabo object storage). | None today. If any S3 var is ever removed, uploads silently fall back to each container's own disk and break across replicas, and are lost on redeploy. Follow-up: fail fast in production when S3 is not configured |
| Sessions | Better Auth, DB-backed, `cookieCache` disabled | None |
| CSRF | Double-submit (cookie == header); `stableTokens` map only re-issues tokens, validation is stateless | None |
| OAuth connector state | HMAC-signed with `APP_ENCRYPTION_KEY` | None (same key on all replicas) |
| Login lockout | Stored on the `User` row | None |
| Rate limiting | `src/lib/rateLimit.ts`: in-memory maps (proxy: 100 req/min/IP; ~29 `rateLimit()` call sites such as login and OTP). Better Auth's own limiter also defaults to memory | Limits become per replica, so up to 3× when traffic is spread. Acceptable degradation. Follow-up: back it with the HA Dragonfly/Redis |
| Caches | `notice-translate` translation cache; `.next/cache` (images) | Per replica, just a cache |
| Scheduled jobs | No in-process schedulers. `/api/cron/*` are HTTP endpoints guarded by `CRON_SECRET`. Client `setInterval` in `use-trial.ts` runs in the browser | None: each external trigger hits one replica. Note: **Temps has 0 cron jobs for this project**, so these crons do not run today |
| Startup migrations | `docker-entrypoint.sh` runs `prisma migrate deploy` on every container start; failures are logged, not fatal | Concurrent starts are serialised by Prisma's Postgres advisory lock, **provided `DATABASE_URL` is a direct or session-mode connection** (not PgBouncer transaction mode). Check what `DATABASE_URL` points to on postgres-main before scaling to 3 |
| Build identity | One image for all nodes, so the build ID and Server Action keys are identical on every replica | Better than per-node builds |

## Proposal: switch the Temps project from git/nextjs to the image

Project `governance-ops` (id 7), environment `production` (id 7). It currently
auto-deploys from branch `main`.

### 0. Prerequisites

1. Merge the workflow to `main` and confirm the run is green: both smoke tests
   pass and the merge job lists both platforms.
2. **GHCR pull access.** The repo is private, so the package
   `ghcr.io/dataspace-security/dataspace-governanceops-ai` is private too. The
   GHCR credentials Temps already has were set up for `Ishswami-Tech`
   (HealthCareBackend). Check that they can read a `Dataspace-Security`
   package; if not, add a `read:packages` token for an account in that org.
   The control-plane host's Docker daemon also needs `docker login ghcr.io` with
   such a token, for the arm64 pre-pull below. Don't make the package public:
   it contains the built application.
3. Set the repo variables in the table above (at least confirm
   `NEXT_PUBLIC_APP_URL`).

### 1. Stop git builds from overwriting the image

As long as the project is git-connected with auto-deploy on `main`, the next
merge rebuilds an **amd64-only** image from git and replaces the multi-arch
deployment. Turn off git auto-deploy for the project, or disconnect the
repository, at **project** level. Do **not** use the environment Settings page
"Save changes" button: it unpublishes all tunnels.

### 2. Deploy an image (this is the known Temps gap)

Temps decides which nodes may run an image from the platforms present in the
**control plane's local image store**, and its own pull fetches only the host
platform (amd64). Without the arm64 variant held locally, oracle-main and
oracle-vm2-dss are excluded and a 3-replica deploy cannot be scheduled. So, as
in the HealthCareBackend CI (`Ishswami-Tech/HealthCareBackend`,
`.github/workflows/ci.yml`, "Deploy via Temps API"), pull arm64 on the control
plane first, then deploy from the control plane through the loopback API
context:

```bash
IMAGE=ghcr.io/dataspace-security/dataspace-governanceops-ai:main-<sha>
# on the control plane host
docker pull -q --platform linux/arm64 "$IMAGE"
npx -y @temps-sdk/cli --target-context temps-local deploy:image \
  --image "$IMAGE" -p governance-ops -e production \
  --health-check-path /api/health -y --timeout 600
```

### 3. Automate it (later, after one manual deploy has worked)

Add a `deploy` job to `image.yml` after `merge`, gated by a repo variable such
as `ENABLE_TEMPS_DEPLOY == 'true'` and running only on `main`. It would SSH to
the control plane (secrets `SSH_PRIVATE_KEY`, `SERVER_USER`, `SERVER_HOST`, as
in HCB) and run the two commands above with retries on the arm64 pull. If the
arm64 pull fails the job must fail: a deploy without it can't be placed on the
arm64 nodes.

Also retire the `deploy`/`verify-deploy` jobs in `.github/workflows/ci.yml`:
they still call a Coolify webhook on every push to `main`.

### 4. Placement (main session)

Only after step 2 succeeds: Temps `target_nodes` `[6, 10, 11]`, replicas 3,
with the temps-ds-fallback watcher for contabo-ds (9).

Database reachability from every node: since 2026-11-24, production connects
to `postgres-primary:5432` (database `governanceops`), as HealthCareBackend
does. `postgres-primary` is a network alias of the `hcb-pg-forwarder` haproxy,
which runs on every node and routes to the current postgres-main primary.
Because haproxy forwards TCP, Postgres sessions and Prisma's migration advisory
lock work, which settles the advisory-lock point above. Confirm the alias
resolves and connects from a container on oracle-main (10) and oracle-vm2-dss
(11) before placing replicas there. Never remove the alias.

Lessons from the 2026-11-24 outage:

- Don't use `postgres-postgres-main`. Temps treats it as the linked
  `postgres-main` service and rewrites it at deploy time to
  `postgres-main.temps.local:5432`. That name points at the local cluster
  member on a port it doesn't listen on, so the app can't connect.
- If a forwarder is down, the app has no database. After a reboot of
  temps-worker on 2026-11-23, `hcb-pg-forwarder` stayed stopped for 14 hours.
  `hcb-mesh-recover` now restarts `hcb-*-forwarder` containers at boot.

### Rollback

Redeploy the previous `main-<sha>` tag with step 2 (pre-pull arm64 first), or
re-enable the git source and pin placement back to temps-worker (6).

### Verification after cut-over

- `deploy:image` reports success; the deployment's image is the `ghcr.io/...`
  tag.
- One healthy replica per node: `uname -m` reports `aarch64` on 10 and 11 and
  `x86_64` on 6.
- `https://governanceops.dataspacesecurity.com/api/health` = 200; sign-in works
  (this exercises the inlined `NEXT_PUBLIC_APP_URL`); an evidence upload and
  download work through different replicas (S3).
