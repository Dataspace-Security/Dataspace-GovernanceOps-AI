# Regulatory Watch — Ingestion Pipeline

How regulator updates get from "a circular was published" to an org-facing
impacted-controls alert.

## Flow

1. **Draft** — a Super Admin pastes/fetches an update on `/admin/regwatch` →
   **Draft from source (AI)**. `POST /api/admin/regwatch/ingest` calls
   `draftFromText()` (`src/lib/regwatch-ingest.ts`): the AI layer writes a 1–2
   sentence summary and tags impacted controls **validated against the real
   control catalogue**. When AI is off/unavailable it falls back to the pure
   `matchControlsByKeywords()` matcher. The result is saved as a
   `RegulatoryUpdate` with `status: "draft"`.
2. **Review** — drafts appear in the admin list with a `draft` badge. The Super
   Admin edits tags (via the manual update flow) and sets status.
3. **Publish** — change status `draft → new`. Only then does it reach orgs:
   `getOrgBoardSummary`/`getRegWatchForOrg` and notifications **exclude drafts**
   (`status != "draft"`).

Everything is audited (`admin.regwatch.ingest`, `admin.regwatch.status`).

## Scheduled fetch (optional automation)

The draft endpoint is the integration point for a scheduler. Two options:

- **GitHub Actions cron** — a scheduled workflow that fetches configured RSS/source
  URLs and POSTs each item to `/api/admin/regwatch/ingest` with a service token.
- **Vercel Cron / external scheduler** — same idea, hitting the ingest endpoint.

Example (daily):

```yaml
on:
  schedule:
    - cron: "0 3 * * *" # 03:00 UTC daily
```

The fetch/parse step (RSS → `{title, source, text}`) is intentionally left to the
scheduler so the app stays free of brittle scrapers; the AI tagging + review +
publish flow is the durable, tested core. Drafts always require human review
before publication — the pipeline never auto-publishes.

## Safety

- AI is **additive**: ingestion works with AI off (keyword fallback) — the
  manual "New update" path is always available.
- The AI is constrained to the real control catalogue; invented codes are dropped.
- Drafts are invisible to customers until a human publishes them.
