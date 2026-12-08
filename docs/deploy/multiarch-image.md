# Multi-arch image for Temps (amd64 + arm64)

Status: **live since 2026-12-08.** Temps project `governance-ops` (id 7)
deploys this image, one replica each on temps-worker (6, amd64), oracle-main
(10, arm64) and oracle-vm2-dss (11, arm64). The first image deployment was
#805 (`main-59cc27f8…`). Pushes to `main` deploy automatically once the repo
settings in "Automatic deploy" below are in place.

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

## How the Temps project was switched from git/nextjs to the image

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
deployment. Done on 2026-12-08 through the API:

- `PATCH /api/projects/7/source` `{"source_type":"manual"}`. On its own this
  did **not** stop git builds: the GitHub push webhook still started one.
- `PUT /api/projects/7/environments/7/settings` `{"automatic_deploy": false}`
  stopped them. Tunnels stayed published.

Do **not** use the environment Settings page "Save changes" button: it
unpublishes all tunnels.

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

### 3. Automatic deploy

The `deploy` job in `image.yml` runs after `merge`, on `main` only, when the
repo variable `ENABLE_TEMPS_DEPLOY` is `true`. It SSHes to the control plane
as `deploy` with a key whose `authorized_keys` entry forces
`~/govops/deploy.sh` (`deploy/temps/deploy.sh` here), sends the exact
`ghcr.io/…:main-<sha>` reference as the command and the job's `GITHUB_TOKEN`
on stdin. The script:

1. refuses anything that is not a `main-<40 hex>` tag of this image;
2. takes a lock, so two deploys never overlap;
3. pulls arm64 and amd64 with a throwaway Docker config (the control plane's
   own ghcr.io login is untouched) and fails if arm64 is missing;
4. runs `deploy:image` with `/api/health` as the health check;
5. removes older images of this repository from the control plane's store,
   keeping the newest 3 (each is ~6 GB with both platforms).

The job then checks `${NEXT_PUBLIC_APP_URL}/api/health` from outside.
Workflow runs on `main` queue rather than cancel each other, so a running
deploy is never cut off; a newer push replaces a queued run.

One-time setup (the key and script are installed by hand, so CI cannot change
what the key may do):

```bash
# on the control plane, as deploy
install -d -m 700 ~/govops
install -m 700 deploy.sh ~/govops/deploy.sh          # copy of deploy/temps/deploy.sh
ssh-keygen -t ed25519 -N '' -C govops-deploy -f ~/govops/deploy_key
echo "restrict,command=\"$HOME/govops/deploy.sh\" $(cat ~/govops/deploy_key.pub)" >> ~/.ssh/authorized_keys
```

Then in the repository: secret `TEMPS_DEPLOY_SSH_KEY` = the private key (delete
it from the control plane afterwards), secret `TEMPS_HOST` = the control
plane address, optional secret `TEMPS_HOST_KEY` = its `known_hosts` line, and
variable `ENABLE_TEMPS_DEPLOY` = `true`. After changing `deploy/temps/deploy.sh`,
copy it to `~/govops/deploy.sh` again.

Manual deploy (no CI): pull with a token that has `read:packages`, then deploy
on the control plane:

```bash
gh auth token | ssh contabo-healthcare '~/govops/deploy.sh ghcr.io/dataspace-security/dataspace-governanceops-ai:main-<sha>'
```

The Coolify `deploy`/`verify-deploy` jobs were removed from `ci.yml`.

### 4. Placement

Temps `target_nodes` `[6, 10, 11]`, replicas 3 (set 2026-12-08). The
`temps-ds-fallback` watcher on the control plane moves the app to contabo-ds
(9) only while all three are down (its entry is `7|7|governance-ops|6,10,11|…`).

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

Roll back to an earlier deployment in Temps (the control plane keeps the newest
3 images, so no registry token is needed), or run `~/govops/deploy.sh` with an
older `main-<sha>` tag. Last resort: re-enable the git source and pin placement
back to temps-worker (6); the last git deployment was #794.

### Verification after cut-over

- `deploy:image` reports success; the deployment's image is the `ghcr.io/...`
  tag.
- One healthy replica per node: `uname -m` reports `aarch64` on 10 and 11 and
  `x86_64` on 6.
- `https://governanceops.dataspacesecurity.com/api/health` = 200; sign-in works
  (this exercises the inlined `NEXT_PUBLIC_APP_URL`); an evidence upload and
  download work through different replicas (S3).
