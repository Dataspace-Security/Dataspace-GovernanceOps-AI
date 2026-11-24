# Dataspace GovernanceOps AI

A cloud-based **governance, risk and compliance (GRC) workspace** for Indian
enterprises. Organisations run structured assessments for the **DPDP Act,
2023**, the **SEBI Cyber Security and Cyber Resilience Framework** and
**ISO/IEC 27001:2022** from one shared control library, and collect
evidence, manage consent ledgers and data-principal requests, track
governance registers, and produce audit-ready reports — with an AI
compliance consultant alongside.

Includes a marketing site, subscription billing via **Cashfree**,
email/password + Google/Microsoft SSO (Better Auth), role-based workspaces
(Member / Admin / Consultant / Super Admin / External Auditor), English +
Hindi, and switchable themes/layouts.

## Tech stack

| Layer     | Choice                                            |
| --------- | ------------------------------------------------- |
| Framework | Next.js 16 (App Router) + TypeScript              |
| Styling   | Tailwind CSS v4 + CSS-variable design tokens      |
| Database  | PostgreSQL via Prisma                             |
| Auth      | Better Auth — Credentials + Google + Microsoft    |
| Payments  | Cashfree (subscription billing)                   |
| i18n      | next-intl (`/en`, `/hi`)                          |

## Getting started

```bash
npm install
cp .env.example .env        # fill in real values when available
npx prisma generate
npx prisma db push          # needs a real DATABASE_URL (Postgres)
npm run dev                 # http://localhost:3000 → redirects to /en
```

## Project structure

```
src/
  app/[locale]/   Localised routes (marketing, workspaces, admin)
  app/api/        Server route handlers
  app/embed/      Public embeddable widgets (consent, DPR, notices)
  components/     UI + providers (theme/layout/appearance)
  i18n/           next-intl routing, navigation, request config
  lib/            prisma client, helpers
messages/         en.json / hi.json UI strings
prisma/           schema.prisma (+ seed)
```

## Appearance system

Two independent axes persisted in `localStorage` (and per-user later):

- **Themes** (`data-theme`): light · dark · contrast · corporate · calm
- **Layouts** (`data-layout`): cards · list · magazine · focus

Both are applied before hydration by a no-flash inline script and toggled via
the floating switcher.

## Scripts

```bash
npm run dev          # dev server
npm run build        # production build
npm run lint         # eslint
npm run typecheck    # tsc --noEmit
npm run format       # prettier --write
npm run ci           # format:check + lint + typecheck
npm run db:push      # push schema to DB
npm run db:studio    # prisma studio
```

> **Disclaimer:** This platform supports compliance work and provides
> structured guidance for the frameworks above. Its outputs (readiness
> scores, gap lists, policy drafts) are not legal advice.
