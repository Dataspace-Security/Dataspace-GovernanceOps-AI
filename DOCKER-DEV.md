# Development Guide

## Setup (no Docker for the app — PostgreSQL in Docker)

### 1. Start PostgreSQL (Docker)

```bash
docker compose up db -d
```

The DB runs on `localhost:5433` with:
- User: `app`
- Password: `password`
- Database: `dataspace`

### 2. Install dependencies

```bash
npm ci
```

### 3. Set up environment

```bash
cp .env.example .env
# Edit .env and set:
#   DATABASE_URL=postgresql://app:password@localhost:5433/dataspace?schema=public&connection_limit=10
#   AUTH_SECRET= (generate: openssl rand -base64 32)
#   APP_ENCRYPTION_KEY= (generate: openssl rand -base64 32)
#   CRON_SECRET= (generate: openssl rand -hex 32)
```

### 4. Push schema & seed

```bash
npm run db:generate
npm run db:push        # or npm run db:migrate for dev migrations
npm run db:seed        # optional: load demo data
```

### 5. Start the dev server

```bash
npm run dev            # http://localhost:3000
```

### 6. Stop PostgreSQL (when done)

```bash
docker compose down
```

## CI/CD

| Environment | Branch  | Trigger    | Deploy via |
|-------------|---------|------------|------------|
| Staging     | `staging` | push/PR    | Coolify webhook |
| Production  | `main`    | push       | Coolify webhook |

GitHub Actions runs checks (format, lint, typecheck, test, build) on every push.
On success, a Coolify webhook triggers the deployment.

Coolify webhook secrets must be set in GitHub repo Settings → Secrets:
- `COOLIFY_STAGING_WEBHOOK`
- `COOLIFY_PROD_WEBHOOK`