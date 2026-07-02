# DPDP Academy — Learning Platform

A full-stack **Next.js** platform that teaches India's **Digital Personal Data
Protection Act, 2023** through reference-grade lessons, quizzes, role-play
scenarios, a glossary and certificates. It includes a marketing site,
per-course payments via **Razorpay**, email/password + Google/Microsoft SSO,
role-based access (Learner / Admin / Super Admin), English + Hindi, and
switchable themes/layouts.

See [WORKFLOW.md](WORKFLOW.md) for the architecture spec and [TASKS.md](TASKS.md)
for the delivery checklist.

## Tech stack

| Layer     | Choice                                            |
| --------- | ------------------------------------------------- |
| Framework | Next.js 16 (App Router) + TypeScript              |
| Styling   | Tailwind CSS v4 + CSS-variable design tokens      |
| Database  | PostgreSQL (Neon) via Prisma                      |
| Auth      | Auth.js (NextAuth) — Credentials + Google + Azure |
| Payments  | Razorpay (per-course, one-time)                   |
| i18n      | next-intl (`/en`, `/hi`)                          |

## Getting started

```bash
npm install
cp .env.example .env        # fill in real values when available
npx prisma generate
npx prisma db push          # needs a real DATABASE_URL (Neon)
npm run dev                 # http://localhost:3000 → redirects to /en
```

## Project structure

```
src/
  app/[locale]/   Localised routes (marketing, learner app, admin)
  app/api/        Server route handlers
  components/     UI + providers (theme/layout/appearance)
  i18n/           next-intl routing, navigation, request config
  lib/            prisma client, helpers
messages/         en.json / hi.json UI strings
prisma/           schema.prisma (+ seed)
content/          reference-grade DPDP content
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

> **Disclaimer:** This platform delivers awareness training based on the DPDP
> Act, 2023 and the 2025 Draft Rules. It is **not legal advice**.
