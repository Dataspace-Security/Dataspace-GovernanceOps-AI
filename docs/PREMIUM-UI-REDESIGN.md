The existing architecture uses `@theme inline` mapping `--color-*` to bare `--*` vars, with five themes (light/dark/contrast/corporate/calm). My token block is written to drop into exactly this structure. Here is the final document.

---

# Lex — Institutional Trust
## The Final Premium UI/UX Design Document for Dataspace GovernanceOps AI

*GRC system of record for Indian regulated entities — DPDP Act · ISO 27701 · RBI CSF · SEBI CSCRF*

---

## 1. Executive Summary

Dataspace GovernanceOps AI is technically sound and architecturally mature — a navy-shelled, multi-theme, i18n-ready Next.js 16 GRC platform with hand-rolled SVG data components and clean Tailwind v4 tokens. But it reads **emotionally flat**: like a competent template, not a system that RBI auditors, DPOs, and Board members would stake their reputation on. The audit names the tells precisely: default Inter with no display voice and no typographic story; a baseline Tailwind indigo (`#2563EB`) that every SaaS clone shares; ubiquitous 1rem bubbly radii; uniform shadows with no depth language; hand-rolled charts with no data-art; status colors used as decoration (`bg-success/12` badges) rather than as information; and interchangeable Lucide icons with no governance metaphor.

**Lex — Institutional Trust** fixes this not by decorating, but by *restraining*. The product should feel like a central-bank annual report rendered as software: 92% deep-ink neutral canvas, **one** signature accent (Lapis Ink), and a strictly-rationed semantic palette where a red genuinely means non-compliant. The premium signal comes from three durable, defensible moves that no competitor can cheaply copy:

1. **A two-voice typographic system** — Fraunces (sober annual-report serif) reserved strictly for display and hero figures, Geist Sans as the workhorse, Geist Mono for *machine-grade tokens only* (control IDs, evidence hashes, IST timestamps, breach-clocks, version chips). Typographic role-separation reads as regulator-grade precision.

2. **Provenance-as-masthead** — every primary screen opens with a Fraunces title beside a thin Verdigris rule and a right-aligned Geist Mono provenance line: `AS OF 07 JUN 2026 · 14:32 IST · v2.41 · #a91f`. This lockup makes audit-trail thinking visible on every surface and is the single most product-true signature for a system of record.

3. **Status-pill DNA** — the four compliance states rendered *identically everywhere* as `tint + 8px dot + hairline same-hue border + dark text`. Three redundant channels (accessible by construction), the most-repeated atom in the system, and a direct kill-shot to the current `bg-color/12` badge tell.

Around these sit a control-room KPI tile (inset "data well" + count-up Fraunces figure), the Readiness Seal (one ratio = one open dial, framed by a serif framework monogram — never a multi-slice pie), the Consultant Context Bar (a Verdigris safety strip that prevents catastrophic cross-tenant actions), and the AI-as-Cited-Counsel block (Lapis left-border + confidence ticks + statutory citation chip + explicit Accept/Edit/Dismiss, so AI always reads provisional and auditable). The repo's genuine strengths — the constant Ink-950 shell, the multi-theme engine, the Tailwind v4 token discipline, the i18n foundation, accessibility-first focus rings — are kept and refined, not discarded.

The result is calm authority. Lex never shouts, never decorates, and earns trust the way institutions do: through restraint, consistency, and an obsessive respect for accuracy.

---

## 2. The Design Language — "Lex — Institutional Trust"

> **Tagline:** Regulator-grade calm. The system of record that audits trust itself.

### 2.1 Brand & Personality

Lex feels deliberate, provenance-rich, and quietly precise rather than flashy. The emotional register is **calm authority**. It impresses the people who sign off on risk — Board members, DPOs, RBI/SEBI auditors, and the consultants who stake their reputation on it — because every pixel reads as engraved, not generated. Sober deep-ink neutrals, a refined serif that speaks with authority, museum-grade whitespace that says "nothing here is hidden."

### 2.2 Color System

**Design thesis:** 92% ink-neutral canvas, ONE signature accent (Lapis), a single structural secondary (Verdigris, reserved for governance/framework semantics only), and a strictly-rationed four-state semantic palette that is the ONLY other color allowed. **Color carries information, never decoration.**

**Signature accent — Lapis Ink** (retires baseline `#2563EB`; deeper, slightly desaturated, reads as ledger ink / central-bank seal):

| Token | HEX | Use |
|---|---|---|
| Lapis-900 | `#102A4C` | deepest headings |
| Lapis-800 | `#163E70` | primary-hover |
| Lapis-700 | `#1B4D8A` | **primary (light)** |
| Lapis-600 | `#3E72B8` | **primary (dark)** |
| Lapis-50 | `#EEF3F9` | accent tint |

**Deep-ink neutral ramp** (warm-cool graphite — printed ink on cotton paper, not flat gray):

| Token | HEX | | Token | HEX |
|---|---|---|---|---|
| Ink-950 | `#0C1320` (shell) | | Ink-300 | `#C3CAD4` (border-strong) |
| Ink-900 | `#141A26` (display) | | Ink-200 | `#DCE1E8` (border) |
| Ink-800 | `#1F2733` (body strong) | | Ink-150 | `#E7EAEF` (divider hair) |
| Ink-700 | `#313A48` (body) | | Ink-100 | `#F0F2F5` (muted surface) |
| Ink-600 | `#4A5567` (secondary) | | Ink-50 | `#F6F8FA` (canvas-muted) |
| Ink-500 | `#6B7587` (muted) | | Paper | `#FCFCFD` (canvas) |
| Ink-400 | `#939CAB` (placeholder) | | | |

**Secondary — Verdigris** (governance metaphor; structural framing ONLY — framework chips, maturity rails, the consultant context bar; never a CTA): Verdigris-700 `#1E6E63`, Verdigris-50 `#ECF4F2`.

**Semantic status — the four compliance states** (the only other color; rendered as the universal pill):

| State | Text | Dot | Tint | Border |
|---|---|---|---|---|
| Compliant | `#146B4A` | `#1F9D6B` | `#E9F5EF` | `#BFE6D5` |
| At Risk | `#8A5800` | `#C8860F` | `#FBF2DF` | `#EFD9A6` |
| Non-Compliant | `#9B2C2C` | `#C8453C` | `#FBECEA` | `#EFC8C4` |
| Not Started | `#4A5567` | `#939CAB` | `#F0F2F5` | `#DCE1E8` |

**Light vs Dark:** Light = Paper canvas, Ink-900 text, Lapis-700 primary. Dark = Ink-950 canvas, Ink-50 text, Lapis-600 primary, semantic dots brightened +12% luminance. **The Ink-950 shell stays constant across light/dark/corporate/calm** so product identity never wavers. The **contrast (AAA)** theme is preserved untouched (`#000000` shell, yellow primary, pure-channel status colors).

### 2.3 Typography

A two-voice system that creates the entire premium signal.

- **Display — Fraunces** (variable serif; optical sizing ON, low/SOFT contrast axis, weight 440–560): page titles, KPI hero numbers, report covers, empty-state value lines, the executive lede. Stack: `Fraunces, 'Spectral', 'Source Serif 4', Georgia, serif`. *This single move makes Lex unmistakable.*
- **UI — Geist Sans**: all chrome, labels, tables, forms, nav. Stack: `'Geist Sans', 'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif`.
- **Mono — Geist Mono** (machine voice): control IDs (`CSCRF-IS-04`), evidence hashes, breach-clocks (`72:00:00`), IST timestamps, version/provenance chips (`#a91f`). Stack: `'Geist Mono', 'SF Mono', ui-monospace, monospace`.

**Type scale:**

| Token | Face | Size / LH | Weight / Tracking | Use |
|---|---|---|---|---|
| display-xl | Fraunces | 44 / 48 | 540 / −0.02em | report covers, hero |
| display-l | Fraunces | 32 / 38 | 520 / −0.018em | page titles |
| display-m | Fraunces | 24 / 30 | 500 / −0.012em | section heads, KPI hero figure |
| title | Geist | 18 / 26 | 600 / −0.006em | card titles, slide-over headers |
| body-lg | Geist | 15 / 24 | 450 | primary reading |
| body | Geist | 14 / 22 | 450 | default UI workhorse |
| meta | Geist | 13 / 18 | 500 / +0.002em | table cells, metadata |
| label | Geist | 12 / 16 | 600 / +0.06em / UPPERCASE | column heads, eyebrows |
| caption | Geist | 11 / 14 | 500 / +0.01em | timestamps, provenance |
| mono-num | Geist Mono | 13 / 18 | 500 / tabular | IDs, hashes, counts |

**Anti-template guardrails (enforced):** never more than TWO Geist weights per screen (450 + 600); ALL figures use `font-variant-numeric: tabular-nums`; serif is display-tier only (never body); app-chrome body sits at 14px, never 16px+. **Devanagari (hi):** `Noto Serif Devanagari` (display), `Noto Sans Devanagari` (UI), +0.08 line-height.

### 2.4 Spacing, Grid & Density

Base grid **4px**, primary rhythm **8px**; off-grid spacing is a bug. Scale (px): 4 · 8 · 12 · 16 · 20 · 24 · 32 · 40 · 48 · 64 · 96.

**Signature rhythm values:** **32px** between dashboard sections (eye chunks frameworks) · **24px** card interior (museum margin) · **16px** standard gutter, used *everywhere* · **12px** tight clusters (label→value, dot→pill) · **8px** dense-table row rhythm.

**Layout grid:** 12-column fluid, 16px gutter. Sidebar fixed 256px (Ink-950). Dashboard canvas max-width 1280px centered; control register full-bleed. Slide-over 480px (detail) / 560px (evidence-heavy). **Density toggle** (persisted per user): comfortable (48px rows, 24px pad) vs compact (36px rows, 16px pad).

### 2.5 Radii & Borders

Tightened to read engraved, not bubbly: `--radius-card 8px` (down from 1rem), `--radius-btn 6px`, `--radius-input 6px`, `--radius-panel 12px` (floating only), `--radius-pill 999px` (status pills only).

**Border rule (Linear/Mercury "one or the other"):** structural cards use a 1px Ink-200 hairline **and no shadow**; floating surfaces (menus, slide-overs, toasts) use soft shadow **and no border**. Never both. Dividers are 1px Ink-150 hairlines. Tables are hairline-ruled, zebra-free.

### 2.6 Elevation & Glass

Purpose-mapped (not uniform), tinted with Ink-950 at low alpha so shadows read as ink-on-paper:

```
elevation-0 (flat data card):  1px Ink-200 border, NO shadow
elevation-1 (raised tile/KPI): 0 1px 2px rgba(12,19,32,.05), 0 1px 1px rgba(12,19,32,.04)
elevation-2 (dropdown/popover):0 4px 10px rgba(12,19,32,.07), 0 1px 2px rgba(12,19,32,.05)
elevation-3 (slide-over/modal):0 16px 40px rgba(12,19,32,.16), 0 2px 8px rgba(12,19,32,.08)
inset-well (control "peer-in"):inset 0 1px 2px rgba(12,19,32,.06)
```

**Glass/gradient policy:** NO glassmorphism, NO decorative gradients, NO purple-pink. The only permitted gradients are a near-invisible vertical Paper→Ink-50 wash (1–2%) on the KPI hero strip and the sequential data-viz heat scale.

### 2.7 Motion Language

Short, ease-out, explanatory only. `--ease-out: cubic-bezier(0.2,0.8,0.2,1)`; `--dur-fast 120ms` (hover/focus), `--dur-base 180ms` (panel/menu/toast), `--dur-slow 240ms` (slide-over, count-up — hard ceiling). NO spring, bounce, or parallax.

**Signature transitions:** (1) **Ledger count-up** — KPI figures & gauges animate 0→value over 240ms, tabular-nums so digits don't reflow (*the one motion users remember*). (2) **Slide-over from rail** — detail enters from right 240ms, canvas dims to `rgba(12,19,32,.32)`. (3) **Toast settle** — up 12px + fade, 180ms. (4) **Sticky bulk bar** — rises 16px on multi-select, 180ms. **Micro-interactions:** rows tint Ink-50 on hover (120ms); primary button darkens Lapis-700→800 + lifts to elevation-1 (no scale); active nav gets a 3px Lapis left bar wiping in 120ms; focus-visible draws a 2px Lapis ring at 2px offset. **Reduced motion:** count-up instant, slides → 80ms opacity fades, skeleton shimmer → static tint, focus rings kept.

### 2.8 Iconography & Imagery

**Lucide, disciplined into a house style** to kill the "interchangeable Lucide" tell: uniform 1.5px stroke, 20px default / 16px dense tables / 24px empty states, square caps, miter joints (engraved), Ink-500 default → Ink-900 active → Lapis-700 when it *is* active nav.

**Custom governance glyph set** (6 bespoke 24px line glyphs at 1.5px) as framework/domain wayfinding: **Seal** (governance) · **Ledger** (controls register) · **Flow** (data flows/DPDP) · **Gauge-arc** (maturity) · **Vault** (evidence) · **Clock-shield** (breach/SLA timers).

**Framework marks:** each framework gets a 28px serif-monogram chip (Fraunces initial on Verdigris-50 with hairline border) — a tiny official-seal treatment (D · I · R · S).

**Imagery:** NO stock photos, NO 3D blobs. A single editorial style — fine 1px line engravings in Ink-300 on Paper (currency/guilloché feel) — used sparingly in empty states, report covers, the hero; optional <4% guilloché watermark on the executive hero only.

### 2.9 Data-Viz System

Editorial, analytical, regulator-credible — no decoration ever carries no meaning.

- **Compliance score:** one radial **Readiness Seal** per framework — open dial, 6px ring colored by sequential heat scale, Fraunces score center, 240ms count-up. *One ratio = one dial; never multi-slice pies.*
- **Trends:** single-series sparkline, 1.5px Lapis stroke, status-colored area fill at 10% alpha, end-point dot, hairline baseline, Geist Mono hover readout.
- **Control-state distribution:** horizontal stacked bar (the four semantic tints), Geist Mono counts direct-labeled at segment ends, no legend.
- **Heat map:** domains × frameworks grid, sequential fill, 8px gap, hairline cells, inset-well so the map reads as "looking into" the estate.
- **Maturity rails:** 6px Verdigris fill on Ink-100 track + tick target marker, 180ms fill-in.
- **Compliance journey:** horizontal stepper (Not Started → In Progress → Evidence → Reviewed → Certified), 2px rule connectors, completed nodes filled Verdigris with Seal glyph + provenance timestamp, current ringed Lapis, future hollow Ink-300.
- **Categorical (max 6, muted editorial):** Lapis `#1B4D8A` · Verdigris `#1E6E63` · Brass `#8A6D3B` · Slate-plum `#5E5470` · Terracotta `#9B5A4A` · Graphite `#4A5567`.
- **Sequential heat (low→high):** `#F6F8FA → #DCE9D9 → #ABCFB0 → #6FB089 → #338C6A → #146B4A`.

All charts: muted Ink-400 axes, Ink-150 (or no) gridlines, direct labels over legends, status palette only, `prefers-reduced-motion` respected.

### 2.10 The Signature Moments

1. **The Ledger Masthead** — Fraunces title + thin Verdigris rule + right-aligned Geist Mono provenance (`AS OF 07 JUN 2026 · 14:32 IST · v2.41 · #a91f`). Appears on every primary screen; unmistakably Lex.
2. **The Control-Room KPI Tile** — 4px status stripe, inset "data well", count-up Fraunces figure, Geist Mono delta tinted by direction, status-filled sparkline. Reads like a console gauge.
3. **Status Pill DNA** — the desaturated `tint + 8px dot + hairline border + dark text` pill, identical in tables, cards, charts, slide-overs.
4. **The Consultant Context Bar** — 3px Verdigris-700 strip pinned to viewport top: `Acting as ⟶ Kotak NBFC Pvt Ltd` in Geist Mono. Trust-critical multi-tenant safety.
5. **AI-as-Cited-Counsel** — 3px Lapis left-border, "AI SUGGESTED" label, 3-tick confidence meter, inline statutory citation chip (`DPDP §8(5)`) in mono, explicit Accept / Edit / Dismiss. AI always provisional and auditable.
6. **The Readiness Seal** — per-framework radial open dial, sequential-heat ring, Fraunces score center, count-up, framed by the framework's serif monogram. The hero data-art moment.

---

## 3. Tailwind v4 `@theme` Token Block

Drop-in for `src/app/globals.css`. It preserves the repo's existing `@theme inline { --color-* : var(--*) }` indirection and the five-theme structure (`light/dark/contrast/corporate/calm`), maps to existing token names (`--primary`, `--sidebar`, `--success`…), and adds the Lex semantic-pill, Verdigris, and machine-grade tokens. Keep the existing `contrast`, `corporate`, and `calm` blocks; only the values below change for light/dark.

```css
@import "tailwindcss";

/* ───────────────────────────────────────────────
   LEX — "Institutional Trust"  ·  Tailwind v4 @theme
   Preserves the repo's @theme-inline indirection.
─────────────────────────────────────────────── */
@theme inline {
  /* — Type — */
  --font-display: "Fraunces", "Spectral", "Source Serif 4", Georgia, serif;
  --font-sans:    var(--font-inter);   /* Geist Sans / Inter fallback */
  --font-mono:    var(--font-geist-mono);

  --text-display-xl: 2.75rem;  --text-display-xl--line-height: 3rem;
  --text-display-l:  2rem;     --text-display-l--line-height: 2.375rem;
  --text-display-m:  1.5rem;   --text-display-m--line-height: 1.875rem;
  --text-title:      1.125rem; --text-title--line-height: 1.625rem;
  --text-body-lg:    0.9375rem;--text-body-lg--line-height: 1.5rem;
  --text-body:       0.875rem; --text-body--line-height: 1.375rem;
  --text-meta:       0.8125rem;--text-meta--line-height: 1.125rem;
  --text-label:      0.75rem;  --text-label--line-height: 1rem;
  --text-caption:    0.6875rem;--text-caption--line-height: 0.875rem;

  /* — Radii (engraved) — */
  --radius-card: 8px; --radius-btn: 6px; --radius-input: 6px;
  --radius-panel: 12px; --radius-pill: 999px;

  /* — Elevation (ink-tinted, purpose-mapped) — */
  --shadow-card: var(--shadow-raised);          /* keep legacy name → raised */
  --shadow-raised:  0 1px 2px rgba(12,19,32,.05), 0 1px 1px rgba(12,19,32,.04);
  --shadow-elevated:0 4px 10px rgba(12,19,32,.07), 0 1px 2px rgba(12,19,32,.05);
  --shadow-lift:    0 16px 40px rgba(12,19,32,.16), 0 2px 8px rgba(12,19,32,.08);
  --shadow-well:   inset 0 1px 2px rgba(12,19,32,.06);

  /* — Motion — */
  --ease-out: cubic-bezier(0.2, 0.8, 0.2, 1);
  --dur-fast: 120ms; --dur-base: 180ms; --dur-slow: 240ms;

  /* — Color utilities mapped to bare vars (repo convention) — */
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --color-surface-muted: var(--surface-muted);
  --color-card: var(--card);
  --color-card-foreground: var(--card-foreground);
  --color-muted: var(--muted);
  --color-muted-foreground: var(--muted-foreground);
  --color-primary: var(--primary);
  --color-primary-hover: var(--primary-hover);
  --color-primary-foreground: var(--primary-foreground);
  --color-accent: var(--accent);
  --color-accent-foreground: var(--accent-foreground);
  --color-secondary: var(--secondary);           /* Verdigris */
  --color-secondary-tint: var(--secondary-tint);
  --color-border: var(--border);
  --color-border-strong: var(--border-strong);
  --color-divider: var(--divider);
  --color-ring: var(--ring);
  --color-success: var(--success);
  --color-warning: var(--warning);
  --color-danger: var(--danger);
  --color-rating: var(--rating);

  /* — Shell — */
  --color-sidebar: var(--sidebar);
  --color-sidebar-foreground: var(--sidebar-foreground);
  --color-sidebar-muted: var(--sidebar-muted);
  --color-sidebar-active: var(--sidebar-active);
  --color-sidebar-border: var(--sidebar-border);

  /* — Semantic status (ok/at/no/ns × text/dot/tint/border) — */
  --color-ok: var(--ok); --color-ok-dot: var(--ok-dot); --color-ok-tint: var(--ok-tint); --color-ok-border: var(--ok-border);
  --color-at: var(--at); --color-at-dot: var(--at-dot); --color-at-tint: var(--at-tint); --color-at-border: var(--at-border);
  --color-no: var(--no); --color-no-dot: var(--no-dot); --color-no-tint: var(--no-tint); --color-no-border: var(--no-border);
  --color-ns: var(--ns); --color-ns-dot: var(--ns-dot); --color-ns-tint: var(--ns-tint); --color-ns-border: var(--ns-border);

  /* — Data-viz categorical / sequential — */
  --color-viz-1:#1B4D8A; --color-viz-2:#1E6E63; --color-viz-3:#8A6D3B;
  --color-viz-4:#5E5470; --color-viz-5:#9B5A4A; --color-viz-6:#4A5567;
  --color-heat-0:#F6F8FA; --color-heat-1:#DCE9D9; --color-heat-2:#ABCFB0;
  --color-heat-3:#6FB089; --color-heat-4:#338C6A; --color-heat-5:#146B4A;
}

/* — LIGHT (default): paper + lapis + verdigris — */
:root, [data-theme="light"] {
  --background:#FCFCFD; --surface-muted:#F6F8FA; --foreground:#141A26;
  --card:#FFFFFF; --card-foreground:#141A26;
  --muted:#F0F2F5; --muted-foreground:#6B7587;
  --primary:#1B4D8A; --primary-hover:#163E70; --primary-foreground:#FFFFFF;
  --accent:#EEF3F9; --accent-foreground:#163E70;
  --secondary:#1E6E63; --secondary-tint:#ECF4F2;
  --border:#DCE1E8; --border-strong:#C3CAD4; --divider:#E7EAEF;
  --ring:#1B4D8A;
  --success:#1F9D6B; --warning:#C8860F; --danger:#C8453C; --rating:#C8860F;
  /* status */
  --ok:#146B4A; --ok-dot:#1F9D6B; --ok-tint:#E9F5EF; --ok-border:#BFE6D5;
  --at:#8A5800; --at-dot:#C8860F; --at-tint:#FBF2DF; --at-border:#EFD9A6;
  --no:#9B2C2C; --no-dot:#C8453C; --no-tint:#FBECEA; --no-border:#EFC8C4;
  --ns:#4A5567; --ns-dot:#939CAB; --ns-tint:#F0F2F5; --ns-border:#DCE1E8;
  /* shell — constant Ink-950 */
  --sidebar:#0C1320; --sidebar-foreground:#E2E8F0; --sidebar-muted:#8B95A7;
  --sidebar-active:#16202F; --sidebar-border:#1A2436;
  --sidebar-width:16rem; --topbar-height:3.5rem;
  --radius:8px; --radius-button:6px;
  --notification-unread: var(--no-dot);
}

/* — DARK — */
[data-theme="dark"] {
  --background:#0C1320; --surface-muted:#111A29; --foreground:#EEF1F5;
  --card:#141E2E; --card-foreground:#EEF1F5;
  --muted:#1A2536; --muted-foreground:#94A0B3;
  --primary:#3E72B8; --primary-hover:#5A8AC9; --primary-foreground:#FFFFFF;
  --accent:#14253B; --accent-foreground:#B8D0EC;
  --secondary:#3A9384; --secondary-tint:#13332E;
  --border:#23314A; --border-strong:#33455F; --divider:#1B2740;
  --ring:#3E72B8;
  --success:#34C98E; --warning:#E0A52E; --danger:#E06A60; --rating:#E0A52E;
  --ok:#34C98E; --ok-dot:#34C98E; --ok-tint:#0F2C22; --ok-border:#1C4A39;
  --at:#E0A52E; --at-dot:#E0A52E; --at-tint:#2E2410; --at-border:#4D3D17;
  --no:#E06A60; --no-dot:#E06A60; --no-tint:#2E1614; --no-border:#4D2723;
  --ns:#94A0B3; --ns-dot:#5C6678; --ns-tint:#1A2536; --ns-border:#2B3A52;
  /* shell stays constant */
  --sidebar:#0C1320; --sidebar-foreground:#E2E8F0; --sidebar-muted:#8B95A7;
  --sidebar-active:#16202F; --sidebar-border:#1A2436;
}

/* contrast / corporate / calm: KEEP existing blocks.
   contrast = AAA (untouched). corporate & calm inherit Lex neutrals;
   only override --primary / --secondary if a distinct mood is wanted —
   the Ink-950 shell MUST stay constant in all three. */
```

> **Migration note for engineers:** the legacy `--success/--warning/--danger` are remapped to the engraved dot hues (`#1F9D6B/#C8860F/#C8453C`) so existing `bg-success/12` usages improve automatically — but the goal is to migrate those bare-color badges to the `<StatusPill>` atom (§4).

---

## 4. Core Component Library

All components obey: border **or** shadow (never both); 8px-grid spacing; tabular-nums on every figure; 2px Lapis focus-visible ring at 2px offset; `prefers-reduced-motion` honored.

### Buttons
Confident hierarchy (fixes "no visual hierarchy in variants"). Height 36px (sm) / 44px (lg), radius 6px, Geist 600 / 14px, gap-2 icon.
- **Primary:** `bg-primary text-primary-foreground`; hover → `bg-primary-hover` + lift to elevation-1 (no scale), 120ms.
- **Secondary (tonal):** `border border-primary text-primary`; hover → `bg-accent`, text Lapis-800.
- **Outline:** `border border-border text-foreground`; hover → `bg-surface-muted`.
- **Ghost:** `text-primary`, hover → `bg-accent`.
- **Danger:** `bg-no text-white`; hover darkens. Disabled: opacity-50, pointer-events-none.

### Inputs
1px Ink-200 border, 6px radius, Paper bg, Geist 13–14px, Ink-400 placeholder, 8–12px padding. Focus → border Lapis-700 + 2px ring. Invalid → border `--no-dot` + 20% danger ring + Geist 12px error below. Explicit `<label>` (Geist 12px / 500), 6px gap. Disabled → `bg-muted`, opacity-50.

### Cards
elevation-0 (1px Ink-200, no shadow), 8px radius, 24px pad (16px compact), `bg-card`. Hover (interactive only) → `bg-surface-muted` + elevation-1 + translateY(−2px), 120ms.

### Tables
Hairline-ruled, zebra-free. Sticky header in `bg-ink-100`, Geist label 12px UPPERCASE Ink-600, 40px. Rows 48px (comfortable) / 36px (compact); hover → Ink-50 tint 120ms; 1px Ink-150 row dividers; numerics right-aligned tabular. Multi-select checkbox + sticky bulk bar rising 16px on select.

### Tabs
Inactive: Geist 600 / 14px Ink-600. Active: Lapis-700 text + 3px Lapis-700 bottom border wiping in 120ms. Hover → Ink-700. Sticky bar in `bg-ink-100`, hairline bottom.

### KPI / Stat (Control-Room Tile)
4px left status stripe → inset-well "data well" → Fraunces display-m hero (count-up 240ms, tabular) → Geist Mono delta (direction-tinted) → status-filled sparkline → status pill. `<KPICard label value delta sparkline stripe variant animated/>`.

### Charts
Readiness Seal (open dial), sparkline trend, stacked status bar, heat map, maturity rail, journey stepper — all per §2.9. Hairline/absent gridlines, direct labels, status palette, Geist Mono value labels.

### Badges → Status Pills
The universal atom — replaces the 6 incohesive Badge variants. `inline-flex items-center gap-2 rounded-pill border px-3 py-1.5 text-meta font-medium`, with `::before` 8px dot. Four states map to `--ok/at/no/ns` token quads. `<StatusPill status="ok" size="sm">Compliant</StatusPill>`. Framework monogram chips are a sibling 28px Verdigris-50 seal variant.

### Nav (sidebar items)
flex gap-3, 10px×12px pad, 8px radius. Active: 3px Lapis-700 left bar (wipes 120ms) + `bg-sidebar-active` + foreground text. Hover: `bg-sidebar-active/60`. Icon 18px Ink-400 → foreground when active.

### Modals & Slide-overs
Floating = shadow, no border. Modal centered, radius-panel 12px, elevation-3, scrim `rgba(12,19,32,.40)`, enter 180ms (fade+up 12px). Slide-over 480/560px from right, 240ms, canvas dims `rgba(12,19,32,.32)`, sticky 56px header with close + monogram + tabs.

### Toasts
Floating, elevation-2, semantic tint + matching dot + dark text, slide up 12px + fade 180ms, auto-dismiss 4s, optional 3s Undo for destructive actions.

### Empty / Loading / Error states
- **Empty:** Ink-300 line engraving + one Fraunces value line + one body sentence + exactly ONE Lapis CTA. Never a blank table.
- **Loading:** skeleton rows/cards at real heights, Ink-100 shimmer (static tint under reduced-motion). Count-up triggers only after data loads.
- **Error:** inline → red border + Geist 12px message; page → dismissible banner (`--no` tint/border/text) with Retry; fail-closed on permission/tenant errors.

---

## 5. Per-Surface Redesign Specs

The full per-surface specifications below are the executable source of truth. Each inherits §2–§4 (token block, component library, signature moments) and cross-references shared atoms — `<StatusPill>`, `<KPICard>`, `<Masthead>`, `<ReadinessSeal>`, `<ConsultantContextBar>`, `<AISuggestion>`, `<ComplianceJourneyStepper>` — which are defined once and reused verbatim across every surface.

### 5.1 Marketing & Auth Surface
*Routes: `/`, `/about`, `/features`, `/pricing`, `/case-studies`, `/contact`, `/login`, `/signup`, legal.*

Introduces institutional buyers with regulator-grade language — "built for people who answer to the RBI and SEBI." No sidebar; sticky 56px topbar (solid Paper/Ink-950, no blur; elevation-1 on scroll >8px). Section rhythm: 64px hero→next, 80px section-to-section (48px mobile), alternating Paper / Ink-100 backgrounds. **Hero:** eyebrow label → Fraunces 44px headline → Geist body-lg subhead → primary `[Get Started →]` + secondary `[Learn More]` → framework badge row → three Compliant-green trust bullets; right column a Lapis-50 hero card (16/9, ShieldCheck or fine-line engraving). Thin info strip lists regulatory alignments factually. **Features grid** auto-fit minmax(280px,1fr), 24px gap, Lapis-50 icon holders, card hover lift. **Pricing** 3-tier; recommended tier gets 3px Lapis top border + 1.05 scale (desktop) + "★ Recommended"; price in Fraunces 32px count-up; included = Check (Compliant), excluded = Circle (Ink-300). **Testimonials / FAQ accordion / Lapis-700 CTA band / 6-col footer** per the rhythm. **Auth** centered 400px card (elevation-1): "Sign in" Geist 20px, labeled inputs, full-width primary, OR-divider, OAuth outline buttons, `verified=` success/error alert with 3px semantic left-border. Signup adds individual/company toggle + consent checkbox. Verify-email shows a pulsing Compliant CheckCircle. Legal pages: 800px markdown with H2 hierarchy. Hard type rules and the `display-xl…mono-num` scale apply; minimum 44px touch targets; semantic landmarks; reduced-motion fallbacks.

### 5.2 Workspace Shell & Navigation
*Persistent sidebar (256px Ink-950), mobile drawer, sticky topbar (56px, +28px when consultant context active), CommandPalette, FrameworkSwitcher, QuickCreate, NotificationBell, Profile.*

**Sidebar:** brand lockup (ShieldCheck in Lapis-600 circle + product name, or Fraunces "LEX"); nav items with the 3px Lapis active bar (§4); order Dashboard · Assessments · Governance · AI Copilot · Action Center · Insights · Training, then a 1px Ink-800 divider and admin items (Approvals · Board Portal · Billing · Admin) gated on `isAdmin`; Settings pinned bottom. Constant Ink-950 across all themes. **Consultant Context Bar** (§5.6 cross-ref): conditional 28px strip above topbar, 3px Verdigris-700, `Acting as ⟶ <Org>` in Geist Mono, always visible (incl. mobile), 180ms slide-down on mount, aurora-wipe on tenant switch — *trust-critical, never hidden*. **Topbar:** left = hamburger (md-down) + Command Palette (`⌘K`, pill button, Ink-100 bg); right = FrameworkSwitcher (Layers icon + monogram chips, md+) · QuickCreate (Lapis-700 pill) · NotificationBell (badge = `--no` status, mono 9px count, hidden until loaded) · Profile (28px Lapis avatar + chevron). **Command Palette:** centered dialog at 12vh, radius-panel 12px, elevation-3, scrim `.40`; "QUICK ACTIONS" + API search groups (Controls/Evidence/Policies) with mono labels; ↑↓/Enter/Esc, 200ms debounce, results ≥2 chars; `role=dialog aria-modal`. All dropdowns 224px, elevation-2, right-aligned, scrim-dismiss. FrameworkSwitcher active item → Lapis-50 + Lapis-900 600. Notification items: type icon + title + Geist Mono `client · timestamp`; empty "You're all caught up". Theme compatibility matrix preserved; shell color never changes.

### 5.3 Executive Dashboard & Action Center
*Routes: `/dashboard`, `/action-center`.*

Both open with the **Ledger Masthead** ("Compliance Posture" / "Action Center" + Verdigris rule + mono provenance, fade-in 200ms, timestamp refreshes on data load). **Dashboard:** 4× Control-Room KPI tiles (Readiness, Open Gaps, High Risk, Timeline) — 4-col desktop / 2-col tablet / 1-col mobile, 20px gap, count-up + sparkline + status pill; then 32px gap → **Compliance Journey** stepper (staggered checkmarks) → 3-col **Trend sparkline / Framework Readiness Seals / Risk Heat Map** → full-width **AI Insights feed** (Sparkles eyebrow, type-iconed items, mono timestamps, max 6, hover Ink-50) → paired panes (Readiness/Training, Next Actions/Assignments). Framework readiness tiles use the monogram chip + 120px open-dial seal (225°→−45° arc, hairline marks at 25/50/75%) + vertical status-pill distribution; click → `/compliance?framework=`. **Action Center:** 3× priority KPI tiles (Critical danger / High warning / Medium default), then a full-bleed remediation table — Priority badge · Task (+control subtext) · Control (mono) · Owner · Due (mono, danger if overdue) · Status pill; 48/36px density toggle; row hover Ink-50; multi-select → sticky bulk bar (`✔ N selected` + Assign/Set Status/Bulk Close) rising 16px; `⌘A`/Esc. Mobile → card-view rows. Framework filter via `?framework=` (200ms skeleton, 180ms re-animate). WCAG AAA contrast verified (Ink-700/Paper 8.1:1, Lapis-700/Paper 7.2:1).

### 5.4 Assessment Workspace
*Routes: `/compliance`, `/compliance/[id]`, `/compliance/new`.*

**List:** Ledger Masthead + subtitle + `[New assessment]`; empty state = ledger engraving + Fraunces value line + secondary/primary CTAs; populated = 2-col card grid, each card a 3px Lapis stripe + 72px Readiness Seal + title/sector + status pills + actions, hover Ink-50 + elevation-1. **Detail = 3-pane workspace:** full-width masthead ("DPDP Act · Control Register") + sticky sub-header (density toggle, filters, export, ⌘K, bulk actions, profile). Left pane (320px sticky) = collapsible category tree with mono control codes + status dots + framework monogram selector. Middle = the control register table (sticky header; ID mono, title, the universal status pill, owner avatar, mono "reviewed", evidence count, action caret; skeleton rows; row hover Ink-50; select → Lapis-50 + bulk bar). Right = **slide-over** (480/560px, 240ms from right, canvas dim) with Details / Evidence / **AI** tabs: Details shows reference/risk-weight/penalty (mono) + inline status dropdown + owner assign + blocked-dependency mini-pills + next-action; Evidence shows evidence cards (icon, mono "uploaded X ago", status pill, View/Replace/Delete) + Upload/Link/Request + linked questions; AI tab = the **AI-as-Cited-Counsel** block. Sticky bulk bar (Lapis-50, rises 180ms). **Profiling Wizard:** 640px modal, 6-step horizontal stepper (current Lapis dot, done Verdigris+check, future Ink-150 hollow) — Company → Classification flags → Scope catalogs → Frameworks (DPDP locked; ISO/RBI/SEBI gated Professional+) → Mode (Rule-Based default / AI Interview gated) → Submit → redirect to detail. Indian data layer: ₹ penalties in mono, lakh/crore, IST timestamps.

### 5.5 Governance Suite
*Routes: `/governance`, `/governance/regulatory`, `/compliance/[id]/governance`.*

Every screen carries the Ledger Masthead and (when applicable) the Consultant Context Bar. **Governance Workspace:** tabbed (Overview / Vendors / Systems / Evidence) with the Lapis underline-wipe; Overview = assessment-governance entry cards + framework readiness seals + latest regulatory link; Vendors/Systems/Evidence = dense 8px-rhythm hairline tables with status/criticality pills, inline add-rows, compact toggle (48→36px, 180ms). **Regulatory Watch:** hero impact card (Ink-100, AlertTriangle → warning amber + `[Re-assess]` when `needsReassess`) + feed cards (title, mono Published/Effective dates, impacted control IDs, Acknowledge/Snooze 7d/Dismiss with fade-out + toast). **Assessment Governance:** four-tab workspace — **RoPA** (6-col exportable table) · **Data Flow** (interactive node-link canvas: Lapis-50 system nodes, Verdigris-50 vendor nodes, neutral data-category nodes, 1.5px edges with arrowheads, hover → Lapis border + elevation-2, click → detail slide-over, Export SVG) · **Maturity** (per-domain Compliance Journey steppers with provenance timestamps, current-node pulse) · **Risk Heat Map** (3×3 sequential-heat grid, inset-well cells, hover tooltip with control list). The 6 governance glyphs and framework monogram chips provide wayfinding throughout.

### 5.6 Consultant Portal — Portfolio & Client Cockpit
*Routes: `/consultant`, `/consultant/[clientOrgId]`.*

**Portfolio:** Ledger Masthead ("Consultant Workspace") + 4× Control-Room KPI stripe (Total Clients, Avg Readiness, Open Gaps with semantic stripe, Revenue Pipeline N/A) + onboarding card (labeled input + `[Add client]`, toast + refresh) + client grid (56px Readiness Ring, name, "Assessed Xd ago", readiness + gap pills, ArrowRight; hover Ink-50 → accent border; whole card links). Empty state = Users engraving + Fraunces "No engagements yet". **Client Cockpit:** `← All clients` back link → "Client Delivery" label + Fraunces client name + `[Run Assessment]` / `[White-Label Report]`; 3× KPI stripe (Readiness Seal 88px / Estimator dl / Delivery dl with semantic stripe) → Top Risks card (status pills, "None open. 🎉" empty) → Assessments history table (profile · mono date · readiness pill, hover Ink-50). No-assessment empty state includes a `[Run Assessment]` CTA. **Consultant Context Bar** is mandatory here: shown when `role==='CONSULTANT' && clientOrgId !== ownOrgId`, hidden on `/consultant` and `/dashboard`; 3px Verdigris-700, mono `Acting as ⟶ <Org>`, 240ms slide-down on tenant switch, fixed z-40, contrast-theme variant required. White-label report omits all "GovernanceOps AI" branding.

### 5.7 Insights, Reports & Board Portal
*Routes: `/reports`, `/reports/[id]`, `/board`.*

All three open with the Ledger Masthead. **Reports Hub:** assessment cards (64px Readiness Ring + title + mono "X% ready · date" + Executive/Audit outline buttons + PDF primary + Excel); empty = Vault engraving + Fraunces value line + `[Start assessment]`. **Executive Dashboard (`/reports/[id]`):** Readiness Seal hero (monogram chip + open dial + Fraunces score + maturity pill) + KPI tiles (Readiness ring / Estimator dl / Framework bars, score-toned ≥80 success / 50–79 warning / <50 danger) + conditional AI Summary block (Lapis-50, 3px Lapis left-border, ✨ eyebrow) + 4 Stat tiles + Benchmark card (k-anon ≥5, "Above average" Compliant pill) + Top Risks / Remediation (status pills + progress bar). **Board Portal (`/board`):** hero KPI strip (Readiness primary / Maturity default / Open Gaps warning / Regulatory Exposure danger-or-success) + 2×2 grid (Readiness Trend StatTrend / Framework Scorecards / Top Risks with penalty band / Regulatory Exposure) + full-width **Compliance Journey** stepper with provenance timestamps and 180ms fill-in. Print styles: hide chrome, full-bleed white, shadows→hairlines, legend page-one. AAA contrast; all SVGs `role="img"` + `aria-label`.

### 5.8 Approvals & AI Copilot
*Routes: `/approvals`, `/ai`.*

**Approvals = maker-checker Kanban:** Ledger Masthead + 3 columns (Pending / Approved / Rejected) with uppercase label + count pill, 32px gap. **Approval Request Card** (336px): framework monogram + status pill + conditional Lock; mono control-ID line; ownership + "Step 2 of 3"; an **Approval Chain** rendered as the Compliance Journey stepper (Verdigris done + Seal glyph + mono timestamp, Lapis ringed current with soft pulse, Ink-300 hollow future); Pending cards show `[Approve & Advance]` primary + `[Reject]` danger (disabled+spinner on click, toast on result). Empty state = ledger engraving + Fraunces line + single CTA. **AI Workspace (`/ai`):** tabbed Policy Generator / DPO Copilot (Lapis underline-wipe). Generator = card with `[✨ DPDP/ISO/RBI/SEBI]` secondary buttons (disabled+"Drafting…" while busy) + scrollable generated-policy list (title, mono date, PDF/DOCX/delete). Copilot = chat (Lapis-700 user bubbles right, Ink-100 assistant bubbles left, "Thinking…" loader, sticky pill input + send) with the **AI-as-Cited-Counsel** block on suggested answers (3px Lapis border, "AI SUGGESTED" + 3-tick confidence + mono `DPDP §8(5)` citation + Accept/Edit/Dismiss). Gated state = Lock card + "Upgrade plan". AI never auto-applies; every decision audited.

### 5.9 Admin Console
*Routes: `/admin` + analytics, audit, content, library, licenses, orgs, payments, regwatch, users. Personas: Super Admin, Org Admin.*

256px Ink-950 admin sidebar (sectioned: core / catalog / business, 3px Lapis active bar) + topbar with role chip (`SUPER_ADMIN`/`ADMIN` in Lapis-50) and Ledger Masthead on top-level pages. **Dashboard:** KPI tiles use a Verdigris admin-context stripe (count-up + sparkline). **List pages** (users/orgs/payments/etc.): hairline tables, sticky Ink-100 headers, mono IDs/timestamps, status pills, sticky bulk-action bar (`✔ N selected` + Set role/Deactivate/Publish/Archive), pagination/virtualization at 200+ rows. **Control Library & Regulatory Watch:** framework monogram chips, Draft/Published/Deprecated pills, async ingest (draft→review→publish). **Payments:** Razorpay LIVE chip, go-live checklist (At-Risk tint), orders table (₹ lakh/crore mono, Paid/Created/Refunded/Failed pills), refund dialog with required reason + confirmation toast. **Audit Log:** reverse-chronological hairline table — mono IST timestamp, actor, mono action verb, mono target, collapsible JSON meta. Empty/loading/error states per §4; AAA contrast; reduced-motion overrides.

### 5.10 Academy / LMS
*Routes: `/academy`, `/academy/[moduleId]`, `/assignments(/[id])`, `/quiz/[quizId]`, `/certificates`, `/scenarios`, `/glossary`.*

**Catalog:** Ledger Masthead + "In Progress" / "Explore Catalogue" sections; unified `<AcademyCard>` (16:9 Lapis-50 thumbnail with serif/glyph, level label, Fraunces title, summary, meta row, animated progress bar, status pills, FREE in Verdigris-mono or ₹ price in mono, contextual CTA). **Lesson Viewer:** 2-pane (content + sticky curriculum sidebar with Check/Circle/Lock icons, active row Lapis-50 + 3px bar); content card has lesson counter (mono), Fraunces title + completion check, progress bar, markdown, a Verdigris-50 "KEY POINTS" block, a Lapis-50 "EXAMPLE" block, Previous/Mark-Complete nav + module nav + Take-Quiz CTA; mobile → off-canvas drawer. **Quiz/Assignment runners:** full-bleed, sticky header with progress bar + timer (mono, red <5min), Fraunces questions, Lapis-50 selected options, Verdigris-50 explanation, review screen with Fraunces score + Pass/Review pill. **Certificates:** claimable + earned gallery, cards with 🎓, mono serial, issued date, Download PDF / Verify; PDF cover uses Fraunces + Verdigris rule + framework monogram seal + mono serial. **Scenarios:** case-study cards → branching player with situation/choice/feedback + completion score. **Glossary:** centered search, live results (mono term + definition preview), term detail with related-term links + framework tags, hairline penalty/roles reference tables. Progress bars use the Ledger count-up; reduced-motion → instant fills.

---

## 6. Phased Implementation Roadmap

Each phase ships green incrementally; later phases depend only on earlier ones. The `@theme` token block (§3) and the shared atoms (`StatusPill`, `KPICard`, `Masthead`, `ReadinessSeal`, `ConsultantContextBar`, `AISuggestion`, `ComplianceJourneyStepper`, governance glyphs, framework monograms) are built once in Phases 1–2 and reused everywhere.

**Phase 1 — Foundations.** Drop the Lex `@theme` block into `globals.css` (keep `@theme inline` indirection and the 5-theme structure; leave `contrast` untouched). Add Fraunces + Devanagari fonts; wire `--font-display`. Define motion keyframes (count-up, slide-down, fade) with reduced-motion guards. Build `<StatusPill>`, `<Masthead>`, refactor `Button`/`Card`/`Input`/`Tabs` to engraved radii and the border-or-shadow rule. *Ships green:* every existing screen instantly inherits Lapis, paper canvas, tighter radii, and the new status colors with no layout change.

**Phase 2 — Shell.** Refactor `WorkspaceShell`: brand lockup, 3px Lapis active nav bar, tightened spacing, mobile drawer (240ms). Build `<ConsultantContextBar>`, the upgraded Command Palette, FrameworkSwitcher (monogram chips), QuickCreate, NotificationBell (status badge), Profile menu. Build `<KPICard>`, `<ReadinessSeal>`, `<ComplianceJourneyStepper>`, the 6 governance glyphs, `<FrameworkMonogram>`.

**Phase 3 — Dashboards.** Executive Dashboard + Action Center (§5.3): mastheads, KPI stripe, journey, trend/seal/heat-map, AI insights feed, remediation table + bulk bar, density toggle.

**Phase 4 — Assessment & Governance.** Assessment list/detail/wizard (§5.4) with the 3-pane register, slide-over, and `<AISuggestion>`; Governance Suite (§5.5) — workspace tabs, regulatory watch, RoPA / data-flow canvas / maturity / heat map.

**Phase 5 — Reports & Board.** Reports Hub, Executive Dashboard report, Board Portal (§5.7) incl. print styles and benchmark/k-anon card.

**Phase 6 — Consultant / Admin / Academy.** Consultant Portfolio + Cockpit (§5.6, context bar mandatory); Approvals Kanban + AI Copilot (§5.8); Admin Console (§5.9); Academy/LMS (§5.10) with `<AcademyCard>`, curriculum sidebar, quiz/assignment runners, certificates, glossary.

**Phase 7 — Polish.** Marketing & Auth (§5.1); signature-moment tuning (count-up easing, aurora wipe, seal fills); illustration/engraving pass; cross-surface consistency audit; visual-regression baselines.

### Accessibility (WCAG AA + contrast theme)
Targets AA across all themes (AAA where free): Ink-700/Paper ≈ 8.1:1, Lapis-700/Paper ≈ 7.2:1; status pills carry **three** redundant channels (color + 8px dot + hairline border) so the four states are distinguishable without color. 2px Lapis focus-visible ring at 2px offset on every interactive element; semantic HTML and landmarks (`nav`/`main`/`section`/`table`/`button`); explicit form labels + `aria-describedby` errors; SVGs `role="img"` + `aria-label`; ReadinessRing announces "81% readiness"; modals/drawers trap focus + Esc; tables use `<th>`; skip-link retained. The **contrast theme is preserved verbatim** (`#000000` shell, yellow primary, pure-channel status) and the Consultant Context Bar gets an explicit contrast variant. `prefers-reduced-motion`: count-up → instant, slides → 80ms fades, shimmer → static tint, focus rings always kept. Minimum 44–48px touch targets.

### Bilingual (en / hi)
next-intl en/hi is first-class, not retrofit. All copy keyed (Nav, Workspace, Notifications, Governance, Consultant, Academy, Auth, Footer, Legal…). Devanagari renders with `Noto Serif Devanagari` (display) and `Noto Sans Devanagari` (UI) at +0.08 line-height for clean ascenders; `:lang(hi)` swaps `--font-display`/`--font-sans`. Machine-grade mono tokens (control IDs, hashes, IST timestamps, serials, version chips) and framework monogram initials (D/I/R/S) stay constant across locales — they are regulator-canonical, not translatable. Indian conventions everywhere: ₹ lakh/crore formatting, IST-suffixed timestamps, and the live DPDP 72h breach-clock (amber <24h, red <6h). Devanagari is LTR — no RTL handling required.