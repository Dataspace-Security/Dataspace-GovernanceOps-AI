# Development Docker Guide (`docker-compose.dev.yml`)

This development Docker setup provides a hot-reloading Next.js 16 environment paired with an isolated PostgreSQL 18 container.

> [!NOTE]
> The production setup (`Dockerfile`, `docker-compose.yml`, `docker-compose.production.yml`) remains completely untouched.

---

## 🚀 Quick Start

### 1. Start Development Environment
Run Docker Compose with the development config:

```bash
docker compose -f docker-compose.dev.yml up --build
```

The app will start at `http://localhost:3000` with **hot-module replacement (HMR)** enabled. Edits to files in `src/`, `prisma/`, or `messages/` will reload instantly.

---

### 2. Push Database Schema (Prisma)
To synchronize your Prisma schema with the dev PostgreSQL container:

```bash
docker compose -f docker-compose.dev.yml exec app-dev npx prisma db push
```

---

### 3. Seed Database (Optional)
To populate sample data for testing:

```bash
docker compose -f docker-compose.dev.yml exec app-dev npm run db:seed
```

---

### 4. Stop Environment & Reset Data

- **Stop containers**:
  ```bash
  docker compose -f docker-compose.dev.yml down
  ```

- **Reset database volume**:
  ```bash
  docker compose -f docker-compose.dev.yml down -v
  ```

---

## 🛠️ Configuration Details

| Resource | Value | Notes |
|---|---|---|
| **App Service** | `app-dev` | Mounts `.:/app` for live code reloading |
| **App Port** | `3000` | Customizable via `APP_PORT_DEV` |
| **Database** | `db-dev` (PostgreSQL 18) | Isolated dev database |
| **Database Port** | `5434` | Avoids port conflicts with local PostgreSQL (5432/5433) |
| **Database Name** | `dataspace_dev` | Isolated from production database |
