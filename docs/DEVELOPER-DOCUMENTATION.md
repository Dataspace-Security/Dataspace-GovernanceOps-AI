# Developer Documentation — Dataspace GovernanceOps AI

> **Audience:** Engineers, QA, DevOps, and technical stakeholders onboarding to the repository.
> **Conventions:** Steps are ordered; commands are runnable as written from the repo root.

---

## 1. Repository Overview

| Property | Value |
|---|---|
| **Product** | Dataspace GovernanceOps AI |
| **Type** | Multi-framework GRC SaaS platform |
| **Primary framework** | Next.js 16 (App Router) |
| **Language** | TypeScript |
| **Runtime** | Node.js >= 24 |
| **Database** | PostgreSQL (Prisma ORM) |
| **Cache** | DragonflyDB (Redis-compatible) |
| **Auth** | NextAuth v5 (Auth.js) |
| **ORM** | Prisma 6.12 |
| **Testing** | Vitest (unit), Playwright (E2E) |
| **Package manager** | npm |
| **Lint/format** | ESLint, Prettier |
| **CI** | GitHub Actions |

---

## 2. Prerequisites

Before any setup, confirm the following tools are installed and meet minimum versions.

| Tool | Minimum version | Check command |
|---|---|---|
| Node.js | >= 24, < 25 | `node -v` |
| npm | >= 10 | `npm -v` |
| Git | >= 2.30 | `git --version` |
| PostgreSQL | >= 15 | `psql --version` |
| Docker & Docker Compose | Latest | `docker --version` |

> **Node version note:** The `package.json` `engines` field enforces `>=24 <25`. Using a different Node version will cause `npm install` or `npm run dev` to fail.

---

## 3. First-Time Setup (New Clones)

### 3.1 Clone the repository

```bash
git clone https://github.com/<org>/dataspace-governanceops-ai.git
cd dataspace-governanceops-ai
```

### 3.2 Install dependencies

```bash
npm install
```

This installs production dependencies, dev dependencies (Vitest, Playwright, ESLint, Prisma), and Husky git hooks.

### 3.3 Configure environment variables

Create a `.env` file at the project root. See `docs/ENVIRONMENT-VARIABLES.md` (or `.env.example` if present) for the full reference.

```bash
# Minimum required variables for local development:
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/governanceops_dev"
NEXTAUTH_URL="http://localhost:3000"
NEXTAUTH_SECRET="<generate-with-openssl-rand-base64-32>"
```

### 3.4 Start the database

If using Docker Compose (recommended for local):

```bash
docker compose up -d postgres dragonfly
```

If running PostgreSQL locally, ensure the `governanceops_dev` database exists:

```bash
createdb governanceops_dev
```

### 3.5 Run Prisma migrations

```bash
npm run db:generate   # Generate Prisma Client
npm run db:migrate    # Apply pending migrations
```

### 3.6 Seed the database (optional but recommended)

```bash
npm run db:seed
```

This loads demo data: organizations, users, frameworks, controls, and sample assessments.

### 3.7 Start the development server

```bash
npm run dev
```

The application is now available at `http://localhost:3000`.

---

## 4. Running the Application

### 4.1 Start the dev server

```bash
npm run dev
```

| Output | Meaning |
|---|---|
| `✓ Ready in Xs` | Server is running |
| `- Local: http://localhost:3000` | Access from this machine |
| `- Network: http://<IP>:3000` | Access from other devices on the network |

### 4.2 Run on a custom port

```bash
npm run dev -- -p 3001
```

### 4.3 Stop the dev server

Press `Ctrl + C` in the terminal.

---

## 5. Project Structure

```
dataspace-governanceops-ai/
├── src/
│   ├── app/                          # Next.js App Router (pages + layouts)
│   │   └── [locale]/                 # Internationalized routes (next-intl)
│   │       ├── (auth)/               # Auth route group (signin, signup, invite)
│   │       ├── (platform)/           # Protected platform routes
│   │       ├── api/                  # API route handlers
│   │       └── docs/                 # Public documentation portal
│   ├── components/                   # Shared React components
│   │   ├── ui/                       # Primitive UI components (buttons, inputs, etc.)
│   │   ├── auth/                     # Authentication UI
│   │   ├── governance/               # Governance module UI
│   │   └── ...                       # Feature-specific components
│   ├── lib/                          # Core utilities and services
│   │   ├── auth.ts                   # NextAuth configuration
│   │   ├── db.ts                     # Prisma client singleton
│   │   ├── redis.ts                  # Dragonfly/Redis client
│   │   └── utils.ts                  # Shared utility functions
│   ├── actions/                      # Server Actions (mutations)
│   ├── hooks/                        # Custom React hooks
│   ├── middleware.ts                 # Next.js middleware (auth guards, i18n)
│   └── types/                        # TypeScript type definitions
├── prisma/
│   ├── schema.prisma                 # Database schema definition
│   └── migrations/                   # Migration history
├── docs/                             # Product and technical documentation
├── tests/                            # Test utilities and fixtures
├── e2e/                              # Playwright end-to-end tests
├── public/                           # Static assets
├── .env                              # Environment variables (not committed)
├── .env.example                      # Environment variable template
├── next.config.ts                    # Next.js configuration
├── tailwind.config.ts                # Tailwind CSS configuration
├── tsconfig.json                     # TypeScript configuration
└── package.json                      # Dependencies and scripts
```

---

## 6. Available Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Start development server (Next.js) |
| `npm run build` | Production build |
| `npm run start` | Start production server |
| `npm run lint` | Run ESLint |
| `npm run lint:fix` | Run ESLint with auto-fix |
| `npm run typecheck` | TypeScript type checking (`tsc --noEmit`) |
| `npm run test` | Run unit tests (Vitest) |
| `npm run test:watch` | Run unit tests in watch mode |
| `npm run e2e` | Run Playwright E2E tests |
| `npm run e2e:ui` | Run Playwright E2E tests with UI |
| `npm run format` | Format all files with Prettier |
| `npm run format:check` | Check formatting without writing |
| `npm run db:generate` | Generate Prisma Client |
| `npm run db:migrate` | Run Prisma migrations (development) |
| `npm run db:push` | Push schema to DB without migrations |
| `npm run db:seed` | Seed database with demo data |
| `npm run db:studio` | Open Prisma Studio (DB browser) |
| `npm run db:deploy` | Apply migrations (production/staging) |
| `npm run security:audit` | Audit dependencies for high+ vulnerabilities |
| `npm run prebuild` | Lint + typecheck before build |
| `npm run build:check` | Full pre-deploy validation |
| `npm run ci` | CI pipeline validation |
| `npm run prepare` | Install Husky git hooks |

---

## 7. Database (Prisma)

### 7.1 Schema location

`prisma/schema.prisma`

### 7.2 Generate Prisma Client after schema changes

```bash
npm run db:generate
```

### 7.3 Create a new migration

```bash
npm run db:migrate -- --name descriptive_migration_name
```

### 7.4 Apply migrations to development database

```bash
npm run db:migrate
```

### 7.5 Apply migrations to production/staging (no prompts)

```bash
npm run db:deploy
```

### 7.6 Open Prisma Studio (visual database browser)

```bash
npm run db:studio
```

### 7.7 Seed the database

```bash
npm run db:seed
```

> **Never** run `db:push` in production. Use `db:deploy` for production migrations.

---

## 8. Testing

### 8.1 Unit tests (Vitest)

```bash
# Run once
npm run test

# Watch mode (development)
npm run test:watch

# Run a specific test file
npx vitest run path/to/test.spec.ts
```

### 8.2 End-to-end tests (Playwright)

```bash
# Run all E2E tests
npm run e2e

# Run with interactive UI
npm run e2e:ui

# Run a specific test file
npx playwright test e2e/auth.spec.ts
```

### 8.3 Test coverage

Vitest is configured for 80% minimum coverage. Coverage reports are generated in `coverage/`.

---

## 9. Internationalization (i18n)

The application uses **next-intl** for localization.

### 9.1 Supported locales

| Locale | Language |
|---|---|
| `en` | English (default) |
| `hi` | Hindi |

### 9.2 How it works

- Routes are nested under `src/app/[locale]/`
- Translations live in `messages/` (JSON files per locale)
- Server components receive locale via `getRequestConfig`
- Client components use `useLocale()`, `useTranslations()`

### 9.3 Adding a new translation key

1. Edit `messages/en.json` and `messages/hi.json`
2. Reference in components with `useTranslations()` or the `<Trans>` component

---

## 10. Authentication & Authorization

### 10.1 Auth system

NextAuth v5 (Auth.js) with the Prisma adapter. Session strategy: **JWT**.

### 10.2 Roles

| Role | Description |
|---|---|
| `SUPER_ADMIN` | Platform owner — manages frameworks, controls, integrations |
| `CONSULTANT` | Delivers client engagements and reports |
| `ORG_ADMIN` | Organization administrator — users, billing, scope |
| `MEMBER` | Assigned work — controls, evidence, tasks |

### 10.3 Protected routes

Middleware (`src/middleware.ts`) enforces:
- Authentication status
- Organization membership
- Role-based access to management pages

### 10.4 API auth

API routes check `getServerSession()` and enforce organization-scoped access. Mutations are audit-logged.

---

## 11. Coding Standards

### 11.1 Language

- TypeScript (strict mode)
- React Server Components by default; Client Components only when needed (`"use client"`)

### 11.2 Naming conventions

| Item | Convention | Example |
|---|---|---|
| Components | PascalCase | `UserProfile.tsx` |
| Utilities | camelCase | `formatDate.ts` |
| API routes | kebab-case directories | `api/auth/signin/route.ts` |
| Database tables | PascalCase | `User`, `Assessment`, `Control` |
| Prisma models | PascalCase | `model User { }` |
| Environment variables | UPPER_SNAKE_CASE | `DATABASE_URL` |

### 11.3 Commands before committing

```bash
npm run lint:fix       # Fix lint issues
npm run format         # Format with Prettier
npm run typecheck      # Verify types
npm run test           # Run unit tests
npm run build:check    # Full pre-deploy validation
```

### 11.4 Error handling

- Use typed errors (`AppError` or equivalent)
- Never silently swallow errors
- Server-side: log with context, return sanitized messages
- Client-side: show user-friendly messages

---

## 12. Environment Variables

### 12.1 Core (required)

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `NEXTAUTH_URL` | Canonical app URL (e.g., `http://localhost:3000`) |
| `NEXTAUTH_SECRET` | Session signing secret (min 32 chars) |

### 12.2 External services (optional)

| Variable | Purpose |
|---|---|
| `OPENAI_API_KEY` | AI Copilot features |
| `CASHFREE_API_KEY` | Razorpay alternative payment gateway |
| `CASHFREE_SECRET` | Payment webhook verification |
| `RESEND_API_KEY` | Transactional email delivery |

### 12.3 Platform configuration

| Variable | Purpose |
|---|---|
| `NODE_ENV` | `development`, `production`, or `test` |
| `NEXT_PUBLIC_APP_URL` | Client-side app URL |
| `UPLOAD_DIR` | Local file upload directory (defaults to `/tmp/uploads`) |

---

## 13. API Routes

All API routes are in `src/app/[locale]/api/` and follow the App Router convention (`route.ts` with named exports: `GET`, `POST`, `PUT`, `DELETE`).

### 13.1 Standards

- All mutations require authentication
- Organization scoping is enforced on every request
- Input validation via **Zod** schemas
- Mutations are audit-logged
- Standard error codes: `401`, `403`, `404`, `422`, `429`, `503`

### 13.2 API documentation

The maintained route inventory is in `docs/API-SPEC.md`. Update it when adding or changing any route.

---

## 14. Deployment

### 14.1 Pre-deployment checklist

```bash
npm run lint              # No errors
npm run typecheck         # No type errors
npm run test              # All tests pass
npm run build             # Build succeeds
```

### 14.2 CI/CD

The project uses **GitHub Actions**. See `.github/workflows/` for pipeline definitions.

### 14.3 Database migrations in CI

```bash
# CI uses only migrate deploy — never db:push
npm run db:deploy
```

### 14.4 Deployment targets

| Environment | URL | Branch |
|---|---|---|
| Production | `https://app.dataspace-security.com` | `main` |
| Staging | `https://staging.dataspace-security.com` | `develop` |

---

## 15. Troubleshooting

### 15.1 Port 3000 already in use

```bash
# Option A: Kill the process on port 3000
npx kill-port 3000

# Option B: Use a different port
npm run dev -- -p 3001
```

### 15.2 Database connection errors

- Confirm PostgreSQL is running: `docker compose ps` or `pg_isready`
- Verify `DATABASE_URL` in `.env`
- Check that the database exists: `psql -l`

### 15.3 Prisma Client out of sync

```bash
npm run db:generate
```

### 15.4 Stale build cache

```bash
# Remove .next and restart
rm -rf .next
npm run dev
```

### 15.5 Module not found

```bash
rm -rf node_modules package-lock.json
npm install
```

### 15.6 Type errors after `git pull`

```bash
npm run db:generate   # Prisma Client may need regeneration
npm run typecheck     # Identify the specific errors
```

---

## 16. Contributing

1. Create a feature branch from `main`:
   ```bash
   git checkout -b feature/descriptive-name
   ```
2. Make changes following the coding standards above.
3. Run `npm run build:check` before committing.
4. Commit with conventional format:
   ```
   <type>: <description>

   <optional body>
   ```
   Types: `feat`, `fix`, `refactor`, `docs`, `test`, `chore`, `perf`, `ci`
5. Push and open a pull request against `main`.

---

## 17. Key Internal Documentation

| Document | Purpose |
|---|---|
| `docs/PRD.md` | Product Requirements Document |
| `docs/PRODUCT-DOCUMENTATION.md` | Customer-facing documentation map |
| `docs/API-SPEC.md` | API route inventory |
| `docs/SECURITY-ARCHITECTURE.md` | Security architecture overview |
| `docs/DATABASE-SCHEMA.md` | Database schema reference |
| `docs/ER-DIAGRAM.md` | Entity-relationship diagram |
| `docs/IMPLEMENTATION-BACKLOG.md` | Sprint backlog and task tracking |

---

*Document version: 1.0 · Last updated: 2026-09-07*
