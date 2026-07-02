# Apple-Clean UI — Design System & Build Spec

> **Status: APPROVED — this is the direction to build.**
> Supersedes the earlier explorations (`PREMIUM-UI-REDESIGN.md` / Lex, `PREMIUM-UI-REDESIGN-SENTINEL-AURORA.md`, `MATERIAL-YOU-REDESIGN.md`). Those remain for reference only.
>
> **Visual source of truth = the approved static mockups** in `public/` (open while the dev server runs):
> - `apple-rail-preview.html` — **Executive Dashboard** (chosen layout: right-rail workspace)
> - `apple-assessment2-preview.html` — **Assessment Workspace** (control table + detail rail)
> - `apple-ai-preview.html` — **AI Copilot** (chat + rail)
> - `apple-reports-preview.html` — **Insights & Reports** (card grid + generate rail)
> - `apple-editorial-preview.html` — alternate dashboard (tinted hero + dark AI card) — reference for the "tinted feature" + "dark contrast" treatments
>
> These mockups are demo-only HTML; production rebuilds them with React/Tailwind tokens and is deleted at the end (see Phase 7).

---

## 1. Design language

Clean, corporate, Apple-grade restraint: white/airy surfaces, hairline structure, **smaller refined Inter type**, a single blue accent, whisper-soft shadows, and a **3-column "workspace + right rail"** layout. Calm and professional, information-dense without clutter. Subtle, tasteful motion.

**Big change vs today:** the workspace shell moves from a **navy sidebar to a light sidebar**, and the type scale shrinks. Everything else (IA, routes, data) stays.

---

## 2. Tokens (exact — copy into `src/app/globals.css` `@theme`)

```
/* Surfaces */
--bg:#ffffff; --bg-2:#f5f5f7; --bg-3:#fbfbfd;
/* Text */
--text:#1d1d1f; --text-secondary:#6e6e73; --text-tertiary:#86868b;
/* Accent (single) */
--primary:#0071e3; --primary-hover:#0077ed; --primary-tint:#e8f1fd;
/* Hairlines */
--border:#d2d2d7; --border-2:#e8e8ed;
/* Semantic (status) — text / tint pairs */
--success:#1a9e54; --success-bg:#e8f6ee;
--warning:#9a6700; --warning-bg:#fbf1da;
--danger:#c5303a;  --danger-bg:#fbeaeb;
--neutral:#86868b; --neutral-bg:#f0f0f2;
--violet:#6a4ad6;  --violet-bg:#efe9fc;   /* secondary accent, used sparingly */
/* Shape */
--radius-card:14px; --radius-sm:10px; --radius-pill:9999px;
/* Elevation (flat) */
--shadow-card:0 1px 2px rgba(0,0,0,.04);
--shadow-hover:0 12px 28px rgba(0,0,0,.08);
/* Sidebar — LIGHT */
--sidebar:#fbfbfd; --sidebar-border:#d2d2d7; --sidebar-active:#ececf0;
```

Keep the existing **contrast** theme intact (a11y). `dark`/`corporate`/`calm` themes can be retuned later; light is the default.

## 3. Typography (Inter, tuned)

- Family: `Inter` via `next/font/google` → `--font-sans` (keep Geist Mono → `--font-mono` for codes/IDs/timestamps).
- Global: `font-size:11.5px; letter-spacing:-.014em; font-feature-settings:"cv05" 1,"ss01" 1; font-variant-numeric:tabular-nums` on data.
- Scale (size / weight / tracking):
  - Page title `18 / 700 / -.03em` · Hero headline `17 / 600 / -.03em`
  - Section/card title `12 / 600 / -.015em` · Body `11.5–12 / 400–500`
  - Big metric (gauge) `31–33 / 600 / -.035em` · KPI number `21–24 / 600 / -.035em`
  - Eyebrow/label `10–10.5 / 600 / uppercase` · Mono chips `9.5–10.5`

## 4. Core components (from the mockups)

Cards (14px, 1px `--border-2`, `--shadow-card`), pill buttons (filled `--primary` / ghost outline / text-link blue), search pill, **StatusChip** (tinted bg + 6px dot + text), framework monogram tile, **data table** (header row + 52px rows, hover `--bg-3`, grid-aligned columns), **stat ribbon** (ring + divider-separated KPI cells), **right rail** cards, sparkline (inline SVG), **gauge ring** (animated `conic-gradient`), KPI tile with mini-sparkline, segmented control, journey stepper, list rows (severity dot · title · tag · owner · due · chevron), timeline (connected dots), AI bubbles + citation chips, report cards (tinted thumbnail + format badges).

## 5. Motion (subtle, professional)

`@property --deg` gauge sweep (0→target, ~1.2s emphasized ease) · count-up numbers (ease-out, ~1.1s) · staggered card reveal (fade+rise, 60–80ms apart) · bar/heat-cell grow-in · hover lift on cards/buttons · pulsing "Live" dot. **All gated behind `prefers-reduced-motion: reduce`** (collapse to final state).

## 6. Layouts per surface

- **Dashboard** (`/dashboard`): right-rail workspace — **stat ribbon** (readiness ring + 4 KPI cells) → **framework readiness data table** (Framework · Readiness · Trend · Gaps · Status) → **risk heat map**, with a **right rail**: AI copilot card · Priority actions · Recent activity timeline. (`apple-rail-preview`)
- **Assessment** (`/compliance/[id]`): control **data table** (Code · Control · Owner · Progress · Status) + **detail rail** (requirement, mapped frameworks, evidence, AI suggestion, Save & next). (`apple-assessment2-preview`)
- **AI Copilot** (`/ai`): centered **conversation** (bubbles, bulleted answers, citation chips, action buttons) + pinned composer + suggested prompts; right rail: conversation history + "In context". (`apple-ai-preview`)
- **Insights & Reports** (`/reports`, `/insights`): type-filter chips + **report card grid** (tinted thumbnail, format badges) + right rail: AI "Generate report" + recent exports. (`apple-reports-preview`)
- **Other surfaces** reuse the same shell + patterns (table / rail / cards): Governance, Action Center, Board Portal, Consultant, Admin, Academy, Marketing & Auth.

## 7. Accessibility & i18n

WCAG AA contrast (status = color **+** dot **+** text), 2px `--primary` focus-visible ring at 2px offset on all interactives, semantic landmarks/`<table>`/`role` on charts, 44px touch targets, the **contrast theme preserved**. `prefers-reduced-motion` honored. en/hi via next-intl (Devanagari fallback for `hi`); mono codes/IDs/IST timestamps constant across locales.

## 8. Phased roadmap (each ships green)

- **P0 Foundations** — tokens + Inter + animation utilities + restyled `ui.tsx` atoms + new shared primitives. Zero layout change; every screen inherits the new look.
- **P1 Shell** — light WorkspaceShell (sidebar + top bar) + right-rail layout wrapper.
- **P2 Dashboard** — rail layout wired to real data.
- **P3 Assessment** — control table + detail rail.
- **P4 AI Copilot** — chat layout + rail.
- **P5 Reports/Insights** — card grid + generate rail.
- **P6 Remaining surfaces** — Governance, Action Center, Board, Consultant, Admin, Academy, Marketing/Auth.
- **P7 Polish & verify** — a11y + en/hi + perf pass; full green (format·lint·typecheck·vitest·build) + e2e + live-check; **remove the `public/*-preview.html` demo files**.
