# Docker Deployment Guide

## Prerequisites

- Docker Engine 24+ and Docker Compose v2+
- Node.js 20+ (for local builds)
- A PostgreSQL 18+ database (or use the included `db` service)
- All required env vars set (see `.env.docker`)

## Quick Start

1. **Set up your environment file:**

   ```bash
   cp .env.docker .env
   # Edit .env and fill in all required values:
   #   - AUTH_SECRET: openssl rand -base64 32
   #   - APP_ENCRYPTION_KEY: openssl rand -base64 32
   #   - CRON_SECRET: openssl rand -hex 32
   #   - DATABASE_URL, POSTGRES_PASSWORD, etc.
   ```

2. **Build and start (development):**

   ```bash
   docker compose up --build
   ```

3. **Run migrations:**

   ```bash
   docker compose exec app npx prisma migrate deploy
   ```

4. **Seed the database (optional):**

   ```bash
   docker compose exec app npx prisma db seed
   ```

5. **View logs:**

   ```bash
   docker compose logs -f app
   ```

## Environments

### Staging

```bash
docker compose --profile staging up --build
```

- Runs on port **3001**
- Shares the same `db` service as default
- Uses `NEXT_PUBLIC_APP_URL_STAGING` if set

### Production

```bash
docker compose --profile production up --build
```

- Runs **2 replicas** on port **3000**
- Includes a daily backup cron job
- Resource limits: 1.5 CPU / 1GB RAM per replica

## PostgreSQL

The included `db` service runs PostgreSQL 18 with:
- Automatic health checks (waits for DB readiness before starting the app)
- Persistent volume (`pgdata`) for data survival across restarts
- Configurable via `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`

### Using an external PostgreSQL

If you already have a managed PostgreSQL instance (e.g., AWS RDS, GCP Cloud SQL):

1. Set `DATABASE_URL` and `DIRECT_URL` to your external DB
2. Remove the `db` service from `docker-compose.yml`
3. Update the app's `depends_on` to skip the `db` dependency

## Volumes

| Volume | Purpose | Persistence |
|--------|---------|-------------|
| `pgdata` | PostgreSQL data | Survives `down` (use `docker compose down -v` to reset) |
| `uploads` | Local file evidence storage | Survives `down` |
| `backups` | Production DB backups (7-day retention) | Production only |

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `DATABASE_URL` | Yes | PostgreSQL connection string (internal) |
| `DIRECT_URL` | Yes | PostgreSQL connection string (direct, for migrations) |
| `AUTH_SECRET` | Yes | next-auth encryption key (generate with `openssl rand -base64 32`) |
| `AUTH_URL` | Yes | Base URL for auth callbacks |
| `APP_ENCRYPTION_KEY` | Yes | AES-256-GCM key for connector tokens |
| `NEXT_PUBLIC_APP_URL` | Yes | Public-facing app URL |
| `CORS_ORIGIN` | Yes | Allowed CORS origins (comma-separated) |
| `CRON_SECRET` | Recommended | Bearer token for `/api/cron/*` endpoints |
| `OPENAI_API_KEY` | For AI features | OpenAI API key |
| `ANTHROPIC_API_KEY` | For AI features | Anthropic API key |
| `RAZORPAY_KEY_ID` | For billing | Razorpay public key |
| `RAZORPAY_KEY_SECRET` | For billing | Razorpay secret key |
| `RAZORPAY_WEBHOOK_SECRET` | For billing | Razorpay webhook secret |
| `ZEPTOMAIL_API_KEY` | For emails | ZeptoMail API key |
| `EMAIL_FROM` | For emails | Sender email address |

## Troubleshooting

### Build fails with `prisma generate` error

Make sure `prisma/schema.prisma` is valid:

```bash
npx prisma validate
```

### Migration errors

Run migrations manually with the full database URL:

```bash
docker compose exec app npx prisma migrate deploy -- --schema=./prisma/schema.prisma
```

### Connection refused on port 3000

Make sure `APP_PORT` is set in `.env` and not conflicting with another service.

### Container restarts repeatedly

Check logs for the cause:

```bash
docker compose logs app
```

Common causes:
- Database not ready yet (the health check should handle this)
- Missing required env vars
- Port already in use
