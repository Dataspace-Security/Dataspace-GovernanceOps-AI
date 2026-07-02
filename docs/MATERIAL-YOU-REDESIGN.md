The codebase confirms the audit: stock indigo `#2563eb`, Inter, 1rem/0.5rem radii, soft shadows, `data-theme` themes, dark navy sidebar `#0f172a`, and no chart/component/animation libraries. Everything maps cleanly. I have what I need to assemble the final document.

# Material Enterprise — The Material Design 3 Design System for Dataspace GovernanceOps AI

*Material You, audited. A disciplined MD3 system of record where every tone, corner, and motion is regulator-defensible.*

**Version 1.0 · Status: build-ready · Stack: Next.js 16 · React 19 · Tailwind v4 · next-intl (en/hi)**

---

## 1. Executive Summary

### 1.1 The vision

Dataspace GovernanceOps AI is a multi-framework GRC cockpit for Indian regulated entities — NBFCs, brokers, banks, insurers — operating against the DPDP Act, ISO 27701, RBI CSF and SEBI CSCRF. The product must read as **trustworthy, institutional, and premium**: a regulator-grade operations room, not a consumer app. This document adopts the requested Google look-and-feel by implementing **Material Design 3 (Material You) orthodoxly** — the full dynamic-color pipeline, the complete 15-style type scale, tonal-elevation surface tiers, and state-layer opacities exactly to spec — and then deliberately **under-expressing** it.

We call the result **Material Enterprise**: MD3 read as a compliance contract. Chroma is restrained (one regulator-blue seed, no rainbow of containers). Surfaces cluster in a narrow tonal band so the cockpit feels calm and even, legible at 2am. Density is tightened one notch below MD3 defaults (40px buttons, 36/44px table rows, Body Small/Medium as the working sizes). Shapes are calmed (cards at 12px, buttons pill but never squircle-morphing — MD3 *Expressive* shapes are explicitly OUT of the cockpit). **Color is spent only where it carries audit meaning**: the four-state status spectrum (Compliant / At-risk / Non-compliant / In-review) and the primary CTA. Everything else is neutral-on-neutral. The feeling is an instrument panel in a central-bank operations room — so consistent that any deviation reads as a signal, not noise.

### 1.2 Why the current UI is not MD3 today (from the audit)

The current build is technically sound — clean Tailwind v4 `@theme` token block, multi-theme `data-theme` architecture, hand-rolled SVG charts, focus-visible rings, skip-link — but it is generically templated, not MD3:

- **No dynamic color system.** A flat palette built on stock Tailwind indigo (`#2563eb`), not MD3 semantic roles (primary/secondary/tertiary + containers, surface tiers, on-* pairs) derived from a seed hue.
- **No tonal elevation.** Shadows are cosmetic (`0 2px 6px rgba(15,23,42,.06)`), not surface-tint tiers; there is no layering vocabulary beyond the navbar glass.
- **No MD3 type scale.** Inter at a 14px cap with no Display/Headline/Title/Label hierarchy, no optical sizing, no tabular numerals for data columns.
- **Radii are uniform, not purposeful** (`1rem` cards / `0.5rem` buttons) rather than the MD3 shape scale mapped to component intent.
- **No state-layer system, no tokenized motion** (transitions hardcoded at `0.15s`/`0.2s`), no emphasized easing, no container-transform / shared-axis / fade-through.
- **No status DNA and no provenance layer** — the GRC-specific trust artifacts (status taxonomy, audit timestamp masthead, AI-as-counsel block, consultant context bar) are entirely absent.

What the audit says to **keep** is load-bearing for this plan: the dark sidebar identity anchor, the `data-theme` architecture, the `@theme` token block (and its legacy names), the hand-rolled SVG chart primitives (StatTrend, HeatMap, JourneyStepper, KPICard), the focus-visible ring + skip-link, glass topbar, and the en/hi i18n wiring. **There is no blocking architectural debt** — this is a surgical token-and-component retrofit, not a rewrite.

### 1.3 How Material You stays trustworthy for Indian GRC

Material You's reputation is consumer-playful: tonal rainbows, shape-morph delight, expressive motion. We adopt the *machinery* and reject the *exuberance*:

- **One seed, SchemeContent fidelity.** A single regulator-blue seed at clamped chroma. Tertiary teal is reserved as a single semantic channel (AI-as-counsel / in-review), never decoration.
- **Color = audit meaning.** The only saturated color in the cockpit is the four-state status quartet and the primary CTA. ~94% of every screen is neutral-on-neutral.
- **Trust is built from five cheap, un-stealable atoms** (§2.8): the **ProvenanceLine** masthead (turns every screen into an audit record), the **status-pill DNA** (colorblind-safe by construction), the **KPI instrument well**, the **AI-as-cited-counsel rail** (makes AI provisional + auditable), and the **consultant context bar** (multi-tenant safety affordance). These are <6% of visual coverage and carry ~95% of brand recall.
- **Motion is provenance, not flair.** Expressive motion is gated to moments where the AI acts or a metric updates — movement *signals* that output is provisional and live. Everything else is short and quiet. Reduced-motion is treated as a trust signal, not a checkbox.
- **Build-time, frozen, accessible.** Palettes are generated once with `@material/material-color-utilities` and frozen to CSS vars (zero client color math). Every status is color **plus** glyph **plus** text. WCAG AA throughout, with a dedicated near-AAA contrast theme retained.

---

## 2. Material Enterprise — The Design System

### 2.1 Dynamic-color pipeline (seed → tonal palettes → roles)

**Pipeline.** At **build time**, `@material/material-color-utilities` (`themeFromSourceColor`, **SchemeContent** variant for high seed fidelity) generates HCT tonal palettes from a single seed, which are frozen to CSS custom properties. No HCT math ships to the client.

**Seed & key colors:**
- **Primary** seed `#1565C0` (regulator-grade Google blue) — HCT hue ~258, chroma clamped ~36 (Content keeps the brand faithful; Enterprise lowers chroma vs TonalSpot for the institutional read).
- **Secondary** = same hue, chroma ~16 (muted steel-blue).
- **Tertiary** = hue +60° → teal `#00696E`. Reserved for **In-review / AI counsel only** — not a second brand color.
- **Neutral** = seed hue, chroma ~4 (the cool-gray surface/text backbone — surfaces feel related to the brand).
- **Neutral-variant** = seed hue, chroma ~8 (outlines).
- **Error** = fixed MD3 key, hue 25 / chroma 84 → `#BA1A1A`.
- **GRC semantic extensions** (custom HCT palettes, same method): Success/Compliant seed `#2E7D32`; Warning/At-risk seed `#E8A100` (tone-lifted for AA on container); Info/In-review reuses the tertiary teal.

**Representative tonal palettes (tones 10–95):**

| Palette | 10 | 20 | 30 | 40 | 50 | 60 | 70 | 80 | 90 | 95 |
|---|---|---|---|---|---|---|---|---|---|---|
| **Primary (P)** | `#001B3D` | `#00306B` | `#00468F` | `#1565C0` | `#3C7FD6` | `#5E99EC` | `#82B4FF` | `#A6C8FF` | `#D5E3FF` | `#EBF1FF` |
| **Secondary (S)** | `#111C2B` | `#273141` | `#3D4758` | `#545F70` | `#6D788A` | `#8791A4` | `#A1ACBF` | `#BCC7DB` | `#D8E3F8` | `#ECF1FF` |
| **Tertiary (T)** | `#002022` | `#00373A` | `#004F53` | `#00696E` | `#00838A` | `#1F9EA5` | `#45B9C0` | `#66D5DD` | `#97F0F5` | `#CFFAFC` |
| **Error (E)** | `#410002` | — | `#93000A` | `#BA1A1A` | — | — | — | `#FFB4AB` | `#FFDAD6` | — |
| **Success (Su)** | `#00210B` | — | `#205223` | `#2E7D32` | — | — | — | `#8FD98D` | `#B8F5B1` | — |
| **Warning (Wa)** | `#271900` | — | `#6B4F00` | `#8A6800` | — | — | — | `#F4C24B` | `#FFE08A` | — |

**Neutral (N):** 4 `#0C0E12` · 6 `#111318` · 10 `#1A1C1E` · 12 `#1E2024` · 17 `#282A2E` · 20 `#2F3033` · 22 `#33353A` · 24 `#37393E` · 87 `#DAD9DD` · 90 `#E2E2E6` · 92 `#E8E7EB` · 94 `#EEEDF1` · 95 `#F1F0F4` · 96 `#F4F3F7` · 98 `#FAF9FD` · 100 `#FFFFFF`. **Neutral-variant (NV):** 30 `#43474E` · 50 `#73777F` · 60 `#8D9199` · 80 `#C3C7CF`.

#### Complete color-role set — LIGHT (default cockpit, tone in brackets)

| Role | Hex | Role | Hex |
|---|---|---|---|
| primary [P40] | `#1565C0` | on-primary [P100] | `#FFFFFF` |
| primary-container [P90] | `#D5E3FF` | on-primary-container [P10] | `#001B3D` |
| secondary [S40] | `#545F70` | on-secondary | `#FFFFFF` |
| secondary-container [S90] | `#D8E3F8` | on-secondary-container [S10] | `#111C2B` |
| tertiary [T40] | `#00696E` | on-tertiary | `#FFFFFF` |
| tertiary-container [T90] | `#97F0F5` | on-tertiary-container [T10] | `#002022` |
| error [E40] | `#BA1A1A` | on-error | `#FFFFFF` |
| error-container [E90] | `#FFDAD6` | on-error-container [E10] | `#410002` |
| success | `#2E7D32` | success-container | `#B8F5B1` |
| on-success-container | `#00210B` | warning | `#8A6800` |
| warning-container | `#FFE08A` | on-warning-container | `#271900` |
| background / surface [N98] | `#FAF9FD` | on-surface [N10] | `#1A1C1E` |
| on-surface-variant [NV30] | `#43474E` | surface-dim [N87] | `#DAD9DD` |
| surface-bright [N98] | `#FAF9FD` | surface-container-lowest [N100] | `#FFFFFF` |
| surface-container-low [N96] | `#F4F3F7` | surface-container [N94] (default card) | `#EEEDF1` |
| surface-container-high [N92] | `#E8E7EB` | surface-container-highest [N90] | `#E2E2E6` |
| outline [NV50] | `#73777F` | outline-variant [NV80] | `#C3C7CF` |
| inverse-surface [N20] | `#2F3033` | inverse-on-surface [N95] | `#F1F0F4` |
| inverse-primary [P80] | `#A6C8FF` | scrim / shadow | `#000000` |

*scrim used at 32% alpha, flat — no blur. surface-tint = primary.*

#### Complete color-role set — DARK (accents → tone 80, on-accents → tone 20, containers → tone 30)

| Role | Hex | Role | Hex |
|---|---|---|---|
| primary [P80] | `#A6C8FF` | on-primary [P20] | `#00306B` |
| primary-container [P30] | `#00468F` | on-primary-container [P90] | `#D5E3FF` |
| secondary [S80] | `#BCC7DB` | secondary-container [S30] | `#3D4758` |
| on-secondary-container [S90] | `#D8E3F8` | tertiary [T80] | `#66D5DD` |
| tertiary-container [T30] | `#004F53` | on-tertiary-container [T90] | `#97F0F5` |
| error [E80] | `#FFB4AB` | error-container [E30] | `#93000A` |
| on-error-container [E90] | `#FFDAD6` | success | `#8FD98D` |
| success-container | `#205223` | on-success-container | `#B8F5B1` |
| warning | `#F4C24B` | warning-container | `#6B4F00` |
| on-warning-container | `#FFE08A` | background / surface [N6] | `#111318` |
| on-surface [N90] | `#E2E2E6` | on-surface-variant [NV80] | `#C3C7CF` |
| surface-dim [N6] | `#111318` | surface-bright [N24] | `#37393E` |
| surface-container-lowest [N4] | `#0C0E12` | surface-container-low [N10] | `#1A1C1E` |
| surface-container [N12] | `#1E2024` | surface-container-high [N17] | `#282A2E` |
| surface-container-highest [N22] | `#33353A` | outline [NV60] | `#8D9199` |
| outline-variant [NV30] | `#43474E` | inverse-surface [N90] | `#E2E2E6` |
| inverse-on-surface [N20] | `#2F3033` | inverse-primary [P40] | `#1565C0` |

#### Sidebar — the identity anchor (constant dark in BOTH modes)

Re-expressed as MD3, not raw `#0F172A`: background `#131A24` (≈ dark surface-container with faint primary tint), foreground `#E2E2E6` (on-surface-dark), muted `#8D9199` (outline-dark), active item `#3D4758` (secondary-container-dark) pill + `#D8E3F8` on-secondary-container, border `#282A2E`.

#### Theme variants (all via `data-theme`, retained)

- **light** (default cockpit) / **dark** (above).
- **contrast** — keeps its dedicated near-AAA high-contrast tones (black surface, near-AAA on-surface); cards/buttons override to **xs 4px** for the sharp accessibility read. Untouched in spirit, re-expressed in role names.
- **corporate** — SchemeContent on the same navy seed, sharper outlines.
- **calm** — green seed `#15803D` run through the identical pipeline.

### 2.2 Typography — the MD3 type scale on Roboto Flex

**Family: Roboto Flex** (Apache 2.0), self-hosted variable woff2 via `next/font/local`, exposed as `--font-roboto-flex` and wired into `--font-sans` (replacing Inter). It is **MD3's reference family**, so the tracking/line-heights below are tuned for it; one variable file (axes `wght` 100–1000, `opsz` 8–144, `GRAD`) covers all 15 styles AND lets dark mode grade **+0.25 heavier** for even color on dark surfaces — critical for 2am-legible regulatory tables. We deliberately avoid a geometric (Figtree/Poppins) in the cockpit: humanist-grotesque Roboto Flex is more legible in dense RoPA/control tables and reads more institutional.

> **Google Sans / Product Sans are PROPRIETARY** — not on Google Fonts and not licensable for a third-party SaaS; using them would be a trademark violation. Google's own MD3 reference family is Roboto / Roboto Flex, which is what we use. **Geist Mono** is retained (`--font-mono`) for tabular provenance strings, hashes, citations and timestamps.

**MD3 type scale (size / line-height / weight / tracking), exposed as `--text-*` utilities:**

| Style | px / lh / wght / track | Use |
|---|---|---|
| Display Lg | 57 / 64 / 400 / −0.25 | Marketing LCP hero only |
| Display Md | 45 / 52 / 400 / 0 | — |
| Display Sm | 36 / 44 / 400 / 0 | CXO/KPI hero numerals (tnum) |
| Headline Lg | 32 / 40 / 400 / 0 | Dialog titles, empty states |
| Headline Md | 28 / 36 / 400 / 0 | Board portal title |
| Headline Sm | 24 / 32 / 400 / 0 | Page headings |
| Title Lg | 22 / 28 / **500** / 0 | GRC card heads, provenance name |
| Title Md | 16 / 24 / 500 / 0.15 | Card titles, section heads |
| Title Sm | 14 / 20 / 500 / 0.1 | Subheads |
| Body Lg | 16 / 24 / 400 / 0.5 | Lesson/policy prose |
| **Body Md** | **14 / 20 / 400 / 0.25** | **Default cockpit chrome + table cells** |
| Body Sm | 12 / 16 / 400 / 0.4 | Dense table rows, captions |
| Label Lg | 14 / 20 / 500 / 0.1 | Button text |
| Label Md | 12 / 16 / 500 / 0.5 | Chips, column heads |
| Label Sm | 11 / 16 / 500 / 0.5 | Badges, provenance hash |

**Enterprise density default:** page chrome on Body Medium (14); tables on Body Small (12) comfortable/compact; KPI numerals on Display Small / Headline Large with `font-feature-settings: "tnum"`. **Display Large is reserved for marketing** (it is the LCP element).

**Devanagari (hi locale):** pair **Noto Sans Devanagari** (OFL, Google-designed → harmonizes with Roboto Flex). Per-locale `font-family` swap via next-intl; Devanagari subset loaded **only on `/hi` routes** (never preloaded globally). Same type-scale tokens apply; line-heights nudged **+2px on Headline/Title** for matra/ascender clearance.

### 2.3 Shape scale (calmed for the institutional read)

| Token | Value | Use |
|---|---|---|
| none | 0px | Table headers, data-grid cells, full-bleed seams |
| xs | 4px | Text fields, snackbars, tooltips, provenance chips |
| s | 8px | Small dense-toolbar chips, menu items |
| **m** | **12px** | **Cards** (KPI, finding, control-status) — the workhorse; replaces legacy 16px |
| l | 16px | Extended-FAB, side sheets, bottom-sheet top corners |
| xl | 28px | Dialogs, modal sheets, search "view" |
| full | 9999px | **Buttons**, switches, segmented buttons, filter/assist chips, avatars, badges, nav-rail active pill |

**Enterprise rule:** MD3 Expressive squircle/scalloped morph shapes are **opt-in on marketing/empty-states only**; the cockpit stays on the conservative core scale — no shape-morph-on-press. Use **logical corners** (`border-start-start-radius`, etc.) for RTL-readiness (hi now, RTL frameworks later). The **contrast** theme overrides cards/buttons to xs 4px. Codebase aliases: `--radius-card → m (12px)`, `--radius-btn → full`.

### 2.4 Tonal elevation + state layers

**Six levels — surface-container tiers as primary mechanism + a capped soft shadow for premium depth.**

| Level | dp | Surface tier | Light shadow | Use |
|---|---|---|---|---|
| 0 | 0 | surface / -lowest | none | Page background |
| **1** | 1 | -low (+~5% tint) | `0 1px 2px rgba(0,0,0,.30), 0 1px 3px 1px rgba(0,0,0,.15)` | Resting cards, search bar, KPI wells (`--shadow-card`) |
| 2 | 3 | container (+~8%) | `0 1px 2px rgba(0,0,0,.30), 0 2px 6px 2px rgba(0,0,0,.15)` | Scrolled top app bar, hovered card |
| **3** | 6 | -high (+~11%) | `0 1px 3px rgba(0,0,0,.30), 0 4px 8px 3px rgba(0,0,0,.15)` | Menus, modal nav drawer, FAB hover (`--shadow-elevated`) |
| 4 | 8 | -high(est) | — | Nav rail |
| **5** | 12 | -highest | `0 2px 3px rgba(0,0,0,.30), 0 8px 12px 6px rgba(0,0,0,.15)` | Dialogs, modal sheets, dragged rows (`--shadow-lift`) |

**Dark mode** leans on tone (lighter surface = higher); shadows drop ~to zero. **Light mode** keeps the capped soft shadow. **House rule:** animating elevation = **opacity cross-fade between two pre-rendered shadow layers — NEVER animate `box-shadow` itself** (CWV). Scrims are **flat at 32% alpha — no backdrop-blur**.

**State layers** (`--state` opacity, `currentColor` `::before` overlay, non-additive per modern spec):

| State | Opacity | Notes |
|---|---|---|
| Hover | 8% | `@media (hover:hover)` only |
| Focus | 10% | + existing 2px focus-visible ring / 2px offset (kept as-is, already MD3-aligned) |
| Pressed | 10% | |
| Dragged | 16% | |
| Disabled | content 38% / container 12% | |

Color = on-surface for neutral components; the relevant on-* for filled (on-primary over a filled button, on-secondary-container over a tonal button).

### 2.5 Motion system

Orthodox MD3 tokens, Enterprise-restrained — durations sit at the SHORT end.

**Easing:** standard `cubic-bezier(0.2,0,0,1)`; standard-decelerate `(0,0,0,1)` (enters); standard-accelerate `(0.3,0,1,1)` (exits); emphasized-decelerate `(0.05,0.7,0.1,1)` (entering surfaces); emphasized-accelerate `(0.3,0,0.8,0.15)` (exits); linear (opacity cross-fades).
**Durations:** short1–4 = 50/100/150/200 · medium1–4 = 250/300/350/400 · long1–4 = 450/500/550/600 · extra-long 700–1000.

**Signature suite:** 120ms micro (hover/press, switch, chip) · 180ms standard (panels, dropdowns, menus, context-bar wipe) · 220ms emphasized-decelerate (slide-overs, side sheets) · nav destination = fade-through (out 90ms accelerate, in 210ms decelerate + scale 92→100%) · wizard steps / tab paging = shared-axis X (300ms emphasized + 30px slide) · container transform via **View Transitions API** (FAB→fullscreen, card→detail, search→view, 400–500ms emphasized) · 900ms count-up (readiness-gauge arc sweep + numeral, staggered) — "the product's hello."

**Agentic / scroll effects** (marketing + onboarding agent-preview cards): Web Animations API + IntersectionObserver (trigger once at ~20% visibility, then unobserve) — opacity 0→1 + translateY(24→0) + scale(0.96→1), emphasized-decelerate 500ms, staggered 60–80ms. "Agent building a report" = skeleton→content fade-through + circular progress, kept under 1s. **Animate only `transform`/`opacity`.** Framer Motion is explicitly NOT added (WAAPI covers it at ~0 KB).

**Reduced motion (mandatory, also a trust win):** `@media (prefers-reduced-motion: reduce)` drops all translate/scale, keeps ≤100ms opacity fade or none, cuts container-transform/shared-axis to instant fade, and gates scroll reveals so content is **visible at rest** (final state set immediately, observer skipped). JS reads `window.matchMedia` before any `.animate()`. Gauges jump to final value.

### 2.6 Iconography — Material Symbols

Primary icon system is **Material Symbols** (variable: weight, fill, grade, optical size) to match MD3 vocabulary, with the existing **lucide-react** retained where already wired (both are tree-shaken SVG; no raster). Cockpit defaults: 24px grid, weight 400, fill 0 (outlined), grade 0 (light) / +25 (dark, matching the type GRAD bump), optical size matched to render px. Active nav and selected states fill 1. Icons are always paired with text or `aria-label`; status is never icon-alone (see §2.8). A small governance glyph set (DPDP consent-key, ISO padlock, RBI vault-shield, SEBI market-node, Sentinel scan-mark) lives on the same 24px grid for mastheads, auth, and report covers.

### 2.7 Data visualization

All data-viz reuses the existing hand-rolled SVG primitives (StatTrend, HeatMap, JourneyStepper, KPICard, ReadinessRing) reskinned in-place with MD3 tokens — **no chart library** (perf budget).

- **KPIs:** Display Small tabular numeral (tnum), status-toned 3px left stripe, ▲/▼ delta in the matching status color, 24px inline sparkline (primary or status stroke at 1.5px, area = primary-container at 24% alpha), recessed inset well (Level-1 inverted) = instrument-panel read.
- **Trends/sparklines:** stroke = primary P40 (light) / P80 (dark); gridlines = outline-variant; axis labels Label Medium on-surface-variant.
- **Heat maps:** a **sequential single-hue ramp** from the primary palette (P95→P40) for intensity, OVERLAID with the four-state status palette only where a cell carries a verdict — so "how much" (tone) and "good/bad" (status hue) are separable and colorblind-safe (always paired with an in-cell Label Small value + 8px dot). **Never red-green-only.**
- **Readiness gauge:** circular progress, track = surface-container-highest, arc = primary, 900ms count-up; numeric center Headline Large tnum; threshold bands (0–40 / 40–70 / 70–100) tinted error/warning/success-container at 20%.
- **Journey:** completed = success dot + on-surface label, current = primary pill + primary-container fill, upcoming = outline-variant dot + on-surface-variant. Linear progress (primary on surface-container-highest track).
- **Tables:** zebra via surface-container-low; sticky header Label Large on-surface-variant; Body Small rows; row hover 8% on-surface; status column = pill DNA; numeric columns tnum + right-aligned.

### 2.8 Signature moments — the five Enterprise atoms (<6% coverage, ~95% recall)

1. **ProvenanceLine masthead** — on every surface header: Title Large name · thin outline-variant hairline · Geist Mono `AS OF 08 JUN 2026 · 14:32 IST · v2.4 · #a91f3c` (copy-on-click hash, computed from control-library + content snapshot). Turns every screen into an audit record. **The defining Enterprise mark.**
2. **Status-pill DNA (universal)** — fixed four-state contract everywhere status appears: container-tint bg + 1px same-hue border + 8px solid status dot + on-container text + glyph/number. Compliant(success) / At-risk(warning) / Non-compliant(error) / In-review(tertiary). Colorblind-safe by construction (never color-alone).
3. **KPI instrument well** — recessed (inset shadow) tile + 3px status-toned left stripe + Display Small tabular numeral + ▲/▼ delta + 24px sparkline. A control-room gauge, not a marketing stat.
4. **AI-as-cited-counsel rail** — tertiary-teal 3px left border + "AI suggested" + N/4 confidence ring + Geist Mono citation chip `DPDP §8(5)` (copy-on-click) + Accept / Edit / Dismiss. Makes AI **provisional, cited, auditable, reversible** — the correct posture for AI in a compliance product. Tertiary is used *only* here and for In-review, signalling "provisional."
5. **Consultant context bar** — persistent 44px bar under topbar: 2px primary top accent + org monogram + "Acting as: <Client>" + 180ms aurora-wipe on switch. Prevents cross-tenant accidents (multi-tenant trust is non-negotiable).

---

## 3. The Tailwind v4 `@theme` token block

Drop-in replacement for the current `@theme` block in `src/app/globals.css`. Strategy: define MD3 `--md-sys-*` roles per theme, then **alias the legacy var names** (`--primary`, `--card`, `--border`, `--success`…) so existing components keep working unchanged. The dark sidebar and the contrast theme are preserved.

```css
@import "tailwindcss";

@theme inline {
  /* ── Color role aliases → MD3 roles (back-compat names preserved) ── */
  --color-background: var(--md-sys-color-surface);
  --color-foreground: var(--md-sys-color-on-surface);
  --color-surface-muted: var(--md-sys-color-surface-container-low);
  --color-card: var(--md-sys-color-surface-container);
  --color-card-foreground: var(--md-sys-color-on-surface);
  --color-muted: var(--md-sys-color-surface-container-low);
  --color-muted-foreground: var(--md-sys-color-on-surface-variant);
  --color-primary: var(--md-sys-color-primary);
  --color-primary-hover: var(--md-sys-color-primary);          /* hover via state layer */
  --color-primary-foreground: var(--md-sys-color-on-primary);
  --color-accent: var(--md-sys-color-primary-container);
  --color-accent-foreground: var(--md-sys-color-on-primary-container);
  --color-border: var(--md-sys-color-outline-variant);
  --color-border-strong: var(--md-sys-color-outline);
  --color-ring: var(--md-sys-color-primary);
  --color-success: var(--md-sys-color-success);
  --color-warning: var(--md-sys-color-warning);
  --color-danger: var(--md-sys-color-error);
  --color-rating: var(--md-sys-color-warning);
  --color-badge: var(--md-sys-color-secondary-container);
  --color-badge-foreground: var(--md-sys-color-on-secondary-container);

  /* expose full role set + GRC + containers as utilities */
  --color-on-primary: var(--md-sys-color-on-primary);
  --color-primary-container: var(--md-sys-color-primary-container);
  --color-on-primary-container: var(--md-sys-color-on-primary-container);
  --color-secondary: var(--md-sys-color-secondary);
  --color-secondary-container: var(--md-sys-color-secondary-container);
  --color-on-secondary-container: var(--md-sys-color-on-secondary-container);
  --color-tertiary: var(--md-sys-color-tertiary);
  --color-tertiary-container: var(--md-sys-color-tertiary-container);
  --color-on-tertiary-container: var(--md-sys-color-on-tertiary-container);
  --color-success-container: var(--md-sys-color-success-container);
  --color-on-success-container: var(--md-sys-color-on-success-container);
  --color-warning-container: var(--md-sys-color-warning-container);
  --color-on-warning-container: var(--md-sys-color-on-warning-container);
  --color-error-container: var(--md-sys-color-error-container);
  --color-on-error-container: var(--md-sys-color-on-error-container);
  --color-surface-container-lowest: var(--md-sys-color-surface-container-lowest);
  --color-surface-container-low: var(--md-sys-color-surface-container-low);
  --color-surface-container: var(--md-sys-color-surface-container);
  --color-surface-container-high: var(--md-sys-color-surface-container-high);
  --color-surface-container-highest: var(--md-sys-color-surface-container-highest);
  --color-on-surface-variant: var(--md-sys-color-on-surface-variant);
  --color-outline: var(--md-sys-color-outline);
  --color-outline-variant: var(--md-sys-color-outline-variant);
  --color-inverse-surface: var(--md-sys-color-inverse-surface);
  --color-inverse-on-surface: var(--md-sys-color-inverse-on-surface);

  /* Sidebar (constant dark identity anchor) */
  --color-sidebar: var(--sidebar);
  --color-sidebar-foreground: var(--sidebar-foreground);
  --color-sidebar-muted: var(--sidebar-muted);
  --color-sidebar-active: var(--sidebar-active);
  --color-sidebar-border: var(--sidebar-border);

  /* ── Shape scale (legacy aliases mapped) ── */
  --md-sys-shape-corner-none: 0px;
  --md-sys-shape-corner-xs: 4px;
  --md-sys-shape-corner-s: 8px;
  --md-sys-shape-corner-m: 12px;
  --md-sys-shape-corner-l: 16px;
  --md-sys-shape-corner-xl: 28px;
  --md-sys-shape-corner-full: 9999px;
  --radius-card: var(--md-sys-shape-corner-m);    /* 12px */
  --radius-btn:  var(--md-sys-shape-corner-full);  /* pill */

  /* ── Tonal elevation (legacy shadow names → levels 1/3/5) ── */
  --md-sys-elevation-1: 0 1px 2px rgba(0,0,0,.30), 0 1px 3px 1px rgba(0,0,0,.15);
  --md-sys-elevation-2: 0 1px 2px rgba(0,0,0,.30), 0 2px 6px 2px rgba(0,0,0,.15);
  --md-sys-elevation-3: 0 1px 3px rgba(0,0,0,.30), 0 4px 8px 3px rgba(0,0,0,.15);
  --md-sys-elevation-5: 0 2px 3px rgba(0,0,0,.30), 0 8px 12px 6px rgba(0,0,0,.15);
  --shadow-card: var(--md-sys-elevation-1);
  --shadow-elevated: var(--md-sys-elevation-3);
  --shadow-lift: var(--md-sys-elevation-5);

  /* ── State layer opacities ── */
  --md-sys-state-hover: 0.08;
  --md-sys-state-focus: 0.10;
  --md-sys-state-pressed: 0.10;
  --md-sys-state-dragged: 0.16;

  /* ── Motion tokens ── */
  --md-sys-motion-easing-standard: cubic-bezier(0.2,0,0,1);
  --md-sys-motion-easing-standard-decelerate: cubic-bezier(0,0,0,1);
  --md-sys-motion-easing-standard-accelerate: cubic-bezier(0.3,0,1,1);
  --md-sys-motion-easing-emphasized-decelerate: cubic-bezier(0.05,0.7,0.1,1);
  --md-sys-motion-easing-emphasized-accelerate: cubic-bezier(0.3,0,0.8,0.15);
  --md-sys-motion-duration-short3: 150ms;
  --md-sys-motion-duration-medium2: 300ms;
  --md-sys-motion-duration-long2: 500ms;
  --md-sys-motion-duration-extralong3: 900ms;

  /* ── Type scale (paired line-height + tracking) ── */
  --text-display-lg: 57px;  --text-display-lg--line-height: 64px;  --text-display-lg--letter-spacing: -0.25px;
  --text-display-sm: 36px;  --text-display-sm--line-height: 44px;  --text-display-sm--letter-spacing: 0;
  --text-headline-lg: 32px; --text-headline-lg--line-height: 40px; --text-headline-lg--letter-spacing: 0;
  --text-headline-md: 28px; --text-headline-md--line-height: 36px; --text-headline-md--letter-spacing: 0;
  --text-headline-sm: 24px; --text-headline-sm--line-height: 32px; --text-headline-sm--letter-spacing: 0;
  --text-title-lg: 22px;    --text-title-lg--line-height: 28px;    --text-title-lg--letter-spacing: 0;
  --text-title-md: 16px;    --text-title-md--line-height: 24px;    --text-title-md--letter-spacing: 0.15px;
  --text-title-sm: 14px;    --text-title-sm--line-height: 20px;    --text-title-sm--letter-spacing: 0.1px;
  --text-body-lg: 16px;     --text-body-lg--line-height: 24px;     --text-body-lg--letter-spacing: 0.5px;
  --text-body-md: 14px;     --text-body-md--line-height: 20px;     --text-body-md--letter-spacing: 0.25px;
  --text-body-sm: 12px;     --text-body-sm--line-height: 16px;     --text-body-sm--letter-spacing: 0.4px;
  --text-label-lg: 14px;    --text-label-lg--line-height: 20px;    --text-label-lg--letter-spacing: 0.1px;
  --text-label-md: 12px;    --text-label-md--line-height: 16px;    --text-label-md--letter-spacing: 0.5px;
  --text-label-sm: 11px;    --text-label-sm--line-height: 16px;    --text-label-sm--letter-spacing: 0.5px;

  --font-sans: var(--font-roboto-flex), var(--font-inter), system-ui, sans-serif;
  --font-mono: var(--font-geist-mono), ui-monospace, monospace;
}

/* ── LIGHT (default cockpit) ── */
:root, [data-theme="light"] {
  --md-sys-color-primary:#1565C0; --md-sys-color-on-primary:#FFFFFF;
  --md-sys-color-primary-container:#D5E3FF; --md-sys-color-on-primary-container:#001B3D;
  --md-sys-color-secondary:#545F70; --md-sys-color-secondary-container:#D8E3F8; --md-sys-color-on-secondary-container:#111C2B;
  --md-sys-color-tertiary:#00696E; --md-sys-color-tertiary-container:#97F0F5; --md-sys-color-on-tertiary-container:#002022;
  --md-sys-color-error:#BA1A1A; --md-sys-color-error-container:#FFDAD6; --md-sys-color-on-error-container:#410002;
  --md-sys-color-success:#2E7D32; --md-sys-color-success-container:#B8F5B1; --md-sys-color-on-success-container:#00210B;
  --md-sys-color-warning:#8A6800; --md-sys-color-warning-container:#FFE08A; --md-sys-color-on-warning-container:#271900;
  --md-sys-color-surface:#FAF9FD; --md-sys-color-on-surface:#1A1C1E; --md-sys-color-on-surface-variant:#43474E;
  --md-sys-color-surface-container-lowest:#FFFFFF; --md-sys-color-surface-container-low:#F4F3F7;
  --md-sys-color-surface-container:#EEEDF1; --md-sys-color-surface-container-high:#E8E7EB; --md-sys-color-surface-container-highest:#E2E2E6;
  --md-sys-color-outline:#73777F; --md-sys-color-outline-variant:#C3C7CF;
  --md-sys-color-inverse-surface:#2F3033; --md-sys-color-inverse-on-surface:#F1F0F4;
  --sidebar:#131A24; --sidebar-foreground:#E2E2E6; --sidebar-muted:#8D9199; --sidebar-active:#3D4758; --sidebar-border:#282A2E;
  --sidebar-width:16rem; --topbar-height:3.5rem; --notification-unread:var(--md-sys-color-error);
}

/* ── DARK (shadows ~0; tone carries elevation) ── */
[data-theme="dark"] {
  --md-sys-color-primary:#A6C8FF; --md-sys-color-on-primary:#00306B;
  --md-sys-color-primary-container:#00468F; --md-sys-color-on-primary-container:#D5E3FF;
  --md-sys-color-secondary:#BCC7DB; --md-sys-color-secondary-container:#3D4758; --md-sys-color-on-secondary-container:#D8E3F8;
  --md-sys-color-tertiary:#66D5DD; --md-sys-color-tertiary-container:#004F53; --md-sys-color-on-tertiary-container:#97F0F5;
  --md-sys-color-error:#FFB4AB; --md-sys-color-error-container:#93000A; --md-sys-color-on-error-container:#FFDAD6;
  --md-sys-color-success:#8FD98D; --md-sys-color-success-container:#205223; --md-sys-color-on-success-container:#B8F5B1;
  --md-sys-color-warning:#F4C24B; --md-sys-color-warning-container:#6B4F00; --md-sys-color-on-warning-container:#FFE08A;
  --md-sys-color-surface:#111318; --md-sys-color-on-surface:#E2E2E6; --md-sys-color-on-surface-variant:#C3C7CF;
  --md-sys-color-surface-container-lowest:#0C0E12; --md-sys-color-surface-container-low:#1A1C1E;
  --md-sys-color-surface-container:#1E2024; --md-sys-color-surface-container-high:#282A2E; --md-sys-color-surface-container-highest:#33353A;
  --md-sys-color-outline:#8D9199; --md-sys-color-outline-variant:#43474E;
  --md-sys-color-inverse-surface:#E2E2E6; --md-sys-color-inverse-on-surface:#2F3033;
  --shadow-card:none; --shadow-elevated:0 2px 6px rgba(0,0,0,.4); --shadow-lift:0 6px 16px rgba(0,0,0,.5);
}

/* ── CONTRAST (near-AAA; sharp xs corners) ── */
[data-theme="contrast"] {
  --md-sys-color-surface:#000000; --md-sys-color-on-surface:#FFFFFF; --md-sys-color-on-surface-variant:#E6E6E6;
  --md-sys-color-surface-container-lowest:#000000; --md-sys-color-surface-container-low:#0A0A0A;
  --md-sys-color-surface-container:#121212; --md-sys-color-surface-container-high:#1A1A1A; --md-sys-color-surface-container-highest:#222222;
  --md-sys-color-primary:#9FC4FF; --md-sys-color-on-primary:#000000;
  --md-sys-color-primary-container:#003063; --md-sys-color-on-primary-container:#FFFFFF;
  --md-sys-color-success:#7FE08A; --md-sys-color-warning:#FFD24B; --md-sys-color-error:#FFB4AB;
  --md-sys-color-outline:#FFFFFF; --md-sys-color-outline-variant:#9A9A9A;
  --radius-card: var(--md-sys-shape-corner-xs); --radius-btn: var(--md-sys-shape-corner-xs);
}

/* ── CORPORATE (SchemeContent, sharper outlines) inherits light, tightens outline ── */
[data-theme="corporate"] { --md-sys-color-outline:#5A5E66; --md-sys-color-outline-variant:#9DA2AA; }

/* ── CALM (green seed #15803D) ── */
[data-theme="calm"] {
  --md-sys-color-primary:#15803D; --md-sys-color-on-primary:#FFFFFF;
  --md-sys-color-primary-container:#A8F5B8; --md-sys-color-on-primary-container:#00210C;
  --md-sys-color-surface:#FAFBF7; --md-sys-color-on-surface:#191D17;
}

/* Reduced motion (mandatory) */
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation-duration:.01ms !important; transition-duration:.01ms !important; scroll-behavior:auto !important; }
}
```

---

## 4. Core MD3 component library

No component library is added (perf budget); every atom is built on the `@theme` tokens above. Each component below specifies color roles, shape, elevation, and state layers. Common rules: buttons/chips/switches = `full` radius; cards = `m`; dialogs = `xl`; text fields/snackbars = `xs`. Focus-visible = 2px primary ring, 2px offset. Hover state layer only `@media (hover:hover)`.

**Buttons (40px, Label Large, pill):**
- **Filled** — bg primary / on-primary. Primary CTA ("Generate report", "Submit attestation"). Hover 8% on-primary; pressed 10%.
- **Tonal** — bg secondary-container / on-secondary-container. "Save draft".
- **Outlined** — 1px outline / on-surface text, primary on focus. "Cancel".
- **Text** — primary text, no container. Inline links.
- **Elevated** — surface-container + L3 shadow, for busy data backgrounds.
- **Destructive** — Filled on error. "Delete evidence".
- **FAB / Extended-FAB** — primary-container, on-primary-container icon, L3; "New assessment" collapses extended→icon on scroll via container transform; consultant speed-dial to switch client.

**Navigation:** **Nav rail** (≥1240px, 80px, sidebar bg) — active = secondary-container pill + on-secondary-container icon (no left bar). **Standard/modal drawer** (≤1240px) — framework tree (DPDP/ISO 27701/RBI CSF/SEBI CSCRF); modal scrim 32% flat; slide-in 220ms emphasized-decelerate. **Top app bar** (56px) — surface at rest → L2 on scroll via shadow opacity cross-fade; 1px outline-variant border always; trailing slots: search pill → framework switcher → quick-create → notifications (error badge) → profile.

**Cards** (m radius, L1 resting → L2 hover, border outline-variant): Elevated / Filled (surface-container-high) / Outlined (surface + 1px outline-variant for read-only regulatory text). Hover adds 8% state layer + translateY(−2px).

**Chips** (full radius, Label Medium): Assist (surface-container) / Filter (primary-container selected, drives table facets) / Input (leading avatar + trailing ×) / Suggestion (tertiary-tinted, AI). 8% hover.

**Segmented buttons** (full, 40px, surface-container-high; selected = primary / on-primary): 7d/30d/90d, Table/Heatmap, maturity tiers.

**Switches:** track surface-container-high; thumb primary when on, grows on press; 8% hover; never a silent save trigger.

**Text fields** (outlined preferred, xs radius): outline-variant border → 2px primary on focus; floating label Body Medium; supporting/error text on error; disabled 38%/12%.

**Dialogs** (xl, L5, flat 32% scrim): Headline Small title, Body Medium body, actions bottom-right (Filled + Outlined); enter 300ms emphasized-decelerate scale 0.92→1; full-screen variant on mobile for evidence upload.

**Bottom sheets** (xl top, drag handle, 2px primary top accent option): max 85vh; shared-axis X 300ms; no blur.

**Snackbars** (xs, L3, inverse-surface / inverse-on-surface, inverse-primary action): one line, Undo, auto-dismiss 4–10s; slide-up 300ms.

**Menus** (surface-container, L2/L3, s radius items, 8% hover): row ⋮ actions (View/Edit/Export/Archive), org switcher, density picker.

**Data tables** (the core surface): sticky header Label Large on-surface-variant on surface-container-low; Body Small rows; zebra via surface-container-low; row hover 8%; status column = pill DNA; numeric tnum right-aligned; row-select checkboxes + sticky bulk-action footer (L2); sticky first column on mobile.

**Search:** pill (L1) expanding to full search **view** (xl) with recent/suggested + AI semantic results; container transform 400ms.

**Tabs:** primary (active = primary indicator 3px + primary text) with fade-through 300ms; secondary for sub-sections.

**Empty / loading / error states:** **Empty** = outlined card, 48–64px on-surface-variant icon, Headline Small title, Body Medium subtitle, Filled CTA. **Loading** = skeleton (surface-container-low, ~500ms opacity pulse) or circular progress; reserved dimensions (no CLS). **Error** = error-container card, error icon, message, Filled "Retry".

Plus: **badges** (error for overdue counts), **tooltips** (plain/rich, surface-container-highest, L3), **linear/circular progress** (primary on surface-container-highest track).

---

## 5. Per-surface redesign specs

These edit the input specs lightly for consistency. Every surface carries the ProvenanceLine masthead, status-pill DNA, and (for multi-tenant personas) the consultant context bar.

### 5.1 Marketing & Auth (`/`, `/features`, `/pricing`, `/about`, `/contact`, `/case-studies`, `/login`, `/signup`, `/terms`, `/privacy`)
Default light mode, no sidebar. Fixed glass header (56px, surface 98% + 8% blur, outline-variant border-b). Layout container max-w 1200px, `px-6 md:px-8 lg:px-10`. Hero headline = Headline Large; **Display Large reserved for the marketing LCP hero only**. Cards L1 → L2 hover; buttons Filled (CTA) + Tonal (secondary), 40px pill. Auth = centered card (max-w-md, surface-container, L1, p-6), outlined inputs (xs), full-width Filled submit, social via Outlined; success/error via container-toned alerts. Pricing = tier cards with primary-container "Most popular" tint + segmented monthly/annual toggle. **This is the one place Expressive shape/agentic scroll reveals are permitted** (agent-preview cards, onboarding hero). All forms semantic (`<label>`, `aria-live` alerts), AVIF/WebP hero via next/image `priority`.

### 5.2 Workspace Shell & Navigation (all authenticated routes)
Top app bar (56px, L2 on scroll) → consultant context bar (44px, 2px primary accent) → nav rail (≥1240px, 80px, sidebar bg, secondary-container active pill) or modal drawer (<1240px, 220ms slide). **⌘K command palette** (xl, L5, 32% flat scrim, centered, autofocus): sectioned results (Quick Actions / Assessments / …), arrow-key idx, primary-container selected row; enter 220ms emphasized-decelerate scale 92→100%, exit 150ms accelerate. Framework switcher / quick-create / notification bell (error badge) / profile menu = pill triggers → L3 dropdowns (150ms enter / 100ms exit). Search pill in center slot opens the palette. Org switcher fires the 180ms context-bar wipe.

### 5.3 Executive Dashboard & Action Center (`/dashboard`, `/action-center`)
ProvenanceLine masthead under page title. Hero = 4 **KPI instrument wells** (Governance / Readiness / Open Risk / Timeline), Display Small tnum + 3px status stripe + delta + sparkline; readiness gauge with 900ms count-up. Framework Posture card (per-framework progress bar + status pill). Risk heat map (sequential primary ramp + status overlay + in-cell dot/value). AI-as-cited-counsel rail. Compliance journey stepper. Extended-FAB "New assessment" (container transform). Action Center = priority KPI cards + dense data table (4-state priority + status pills, row hover 8%, sticky bulk-action footer, 7d/30d/90d segmented).

### 5.4 Assessment Workspace (`/compliance`, `/compliance/[id]`, `/compliance/new`)
**Hub**: assessment list cards (readiness ring + status stripe), empty state. **Detail**: 3-pane at ≥1240px `[12rem category nav | 1fr checklist | 24rem detail]`; sticky ProvenanceLine + action bar (7d/30d/90d, filter chips, search, density). Checklist = accordion control cards (chevron 150ms, expand 200ms decelerate); item rows use the four status buttons mapped to pill DNA (Implemented=success / Partial=warning / Not-impl=error / N/A=in-review), evidence dropzone (xs chips), notes textarea. AI recommendation box + AI counsel rail inline. Detail panel = right pane (desktop) / full-screen overlay (mobile) with primary tabs (Overview/Evidence/History/Comments, fade-through). Row click → container transform (View Transitions, 450ms). **New**: multi-step wizard with sticky stepper (success/primary/outline dots), shared-axis X paging (300ms); Form ↔ AI Interview segmented toggle (AI gated). FAB collapses on scroll.

### 5.5 Governance Suite (`/governance`, `/governance/regulatory`, `/compliance/[id]/governance`)
**Hub** tabs (Overview/Vendors/Systems/Evidence, primary fade-through): assessment index cards + dense registers (vendor risk, system inventory, evidence) with pill-DNA risk/criticality/status columns and inline add-rows. **Assessment Governance** tabs (RoPA / Data flow / Domains / Maturity / Risk heat map): RoPA table + "Generate from scope" tonal CTA; SVG data-flow (primary-container source nodes, secondary-container storage nodes, outline bezier edges); domain Likert cards (No/Partial/Yes pills); maturity radar (primary fill 25% + concentric outline-variant); 3×3 heat-map button grid (success/warning/error containers + count + 8px dot) with right-pane control list. **Regulatory Watch** feed: update cards with 3px tertiary accent, framework badge, status badge (New/Reviewed/Actioned), impacted-controls split (in/out of scope), Acknowledge / Snooze / Dismiss; acknowledge slides out 200ms accelerate.

### 5.6 Insights, Reports & Board Portal (`/reports`, `/reports/[id]`, `/board`)
**Listings**: per-report cards with readiness ring + 3px status stripe + export buttons (Filled PDF / Outlined Excel); row click → container transform. **Detail**: ProvenanceLine + primary tabs + 7d/30d/90d & Table/Heatmap segmented; 4 KPI instrument wells; 2×2 grid (Readiness Trend / Framework Scorecards / Top Risks pills / Regulatory Exposure); 3-pane summary (Readiness gauge + Estimator + AI Summary in primary-container); control-counts stat tiles; benchmark card; remediation roadmap with linear progress. **Board Portal**: Headline Medium title, hero KPI wells, 2×2 grid, full-width compliance journey stepper, "Board Report PDF" Filled CTA. PDF/print path: headless Chromium, print CSS (sidebar hidden, no pseudo-shadows → borders, no motion, system-safe colors, mm units).

### 5.7 Approvals & AI Copilot (`/approvals`, `/ai`)
**Approvals**: 3-column Kanban (Pending/Approved/Rejected) at ≥1240px → 2-col snap (tablet) → stacked (mobile); request cards (surface, L1→L2 hover, m radius) with workflow kind chip, status pill, approval-chain step pills (success completed / primary current / outline future), Approve (Filled primary) + Reject (Filled error) shown only to the next approver; decision → optimistic fade + snackbar. **AI**: 2-pane (Policy Generator 45% / DPO Copilot 55%) desktop → segmented tabs (fade-through) tablet/mobile. Generator = tonal secondary-container policy-type buttons (2-col, spinner on busy) + generated-policy list (L1, divide-y, PDF/DOCX/delete). Copilot = chat (user bubble primary / assistant surface-container-low, 300ms entrance), pill input + circular Send (⌘/Ctrl+Enter), upsell card if not entitled, AI-as-cited-counsel rail pattern for grounded answers.

### 5.8 Consultant Portal (`/consultant`, `/consultant/[clientOrgId]`)
**Portfolio**: KPI cards (Total clients / Avg readiness / Open gaps / Pipeline) → onboarding outlined card → client grid (readiness ring + readiness/gaps pills, L1→L2 hover, container transform to cockpit). **Client Cockpit** (white-label header): ProvenanceLine + primary tabs + segmented 7d/30d/90d + density; summary triptych (Readiness primary-container / Estimator / Delivery); AI counsel rail; Top Risks pills; assessments data table. **Consultant context bar is mandatory** on both, with 180ms aurora-wipe on tenant switch and an org-switcher dialog (L5).

### 5.9 Admin Console (`/admin` + analytics, audit, content, library, licenses, orgs, payments, regwatch, users)
Nav rail (10 items, SUPER_ADMIN-gated for orgs/content/library/regwatch/payments/audit). Every page: ProvenanceLine + role breadcrumb tag + filter/density bar (segmented + chips + density menu). Dashboard = 6 KPI instrument wells + optional AI counsel rail. Data tables throughout (Users, Orgs, Payments, Audit, Reg Watch) with pill-DNA status, ⋮ row menus, sticky headers, tnum numerics, Geist Mono for hashes/IDs/timestamps in the audit log. Create/edit via L5 dialogs (xl, outlined fields). Payments carries a Razorpay LIVE/TEST badge + go-live checklist (warning-container). Refunds via error-Filled confirm dialog.

### 5.10 Academy / LMS (`/academy`, `/academy/[moduleId]`, `/assignments`, `/certificates`, `/quiz/[quizId]`, `/scenarios`, `/glossary`)
Treated as a learning cockpit. **Catalog**: segmented filters + search + density, CourseCards (gradient thumb, level/title/summary, module/lang/cert meta, progress bar, Filled/Tonal CTA), container transform to viewer. **Lesson viewer**: 3-pane `[340 curriculum | 1fr content | 340 TOC]`; curriculum module cards with lesson status (active primary-container / completed success dot / locked Lock); content card with Key-Points (primary-container 20%) + Example (4px primary left-border) + stepper (Previous/Mark Complete); mobile curriculum → bottom sheet. **Quiz runner**: ProvenanceLine masthead, question card, outlined option buttons → success/error containers on reveal + explanation, Previous/Submit/Next + circular progress arc. **Certificates**: claim-ready + issued cards (Download Filled / Verify Outlined). **Glossary**: search + 3-col term cards + reference tables (penalties/roles). All progress via CSS/SVG (no chart lib).

---

## 6. Motion & "agent" effects

**MD3 transitions → WAAPI / View Transitions (no Framer Motion):**

| Pattern | Implementation | Tokens |
|---|---|---|
| Container transform (FAB→fullscreen, card→detail, search→view) | `document.startViewTransition()` (Next 16 / React 19) | 400–500ms emphasized |
| Shared-axis X (wizard, tabs) | WAAPI transform+opacity | 300ms emphasized + 30px |
| Fade-through (nav destination) | WAAPI opacity (+scale 92→100% in) | out 90ms accel / in 210ms decel |
| Menus, tooltips, snackbars | WAAPI opacity (+ slight slide) | 150ms / 300ms decel |
| Elevation change | opacity cross-fade of two pre-rendered shadow layers | 150ms linear |
| Context-bar org wipe | WAAPI translateX + fade-through | 180ms decel |

**Agentic surface previews** (marketing/onboarding): WAAPI + IntersectionObserver (fire once at ~20%, then unobserve) — opacity 0→1 + translateY 24→0 + scale 0.96→1, emphasized-decelerate 500ms, stagger 60–80ms. "Agent building a report" = skeleton→content fade-through + circular progress, <1s. **Motion is provenance**: expressive movement fires only when the AI acts/cites or a metric updates — it signals provisional/live state.

**Reduced motion (mandatory):** JS checks `window.matchMedia('(prefers-reduced-motion: reduce)')` before any `.animate()`; the CSS media query zeroes durations; container-transform/shared-axis collapse to instant fade; scroll reveals render at rest (observer skipped); gauges jump to final value. Animate **only** `transform`/`opacity` — never width/height/top/box-shadow.

---

## 7. Performance — Core Web Vitals

**Targets (mid-tier managed devices): LCP < 2.5s · INP < 200ms · CLS < 0.1.**

- **Fonts (biggest lever).** Self-host Roboto Flex variable woff2 via `next/font/local` → auto `font-display: swap` + size-adjusted fallback metrics = no FOIT, no CLS. Subset latin; **preload** the variable file; one variable file replaces 6 static weights. Devanagari subset loaded **only on `/hi`**, never preloaded.
- **Images.** `next/image` everywhere; `formats: ['image/avif','image/webp']`; explicit width/height (or `fill` + aspect container) → zero CLS; `priority` only on the marketing LCP hero; everything else lazy; SVG (Material Symbols / lucide / hand-rolled charts) over raster.
- **Color & surfaces.** Generate palettes at **build time** with `@material/material-color-utilities` (dev-dependency only) and freeze to CSS vars — zero client color math. Tonal elevation via background-color tiers (cheap) over shadows, especially on dark. State layers via one `::before` opacity transition. Flat 32% scrim instead of backdrop-blur. Cap shadows to the 3 used levels; cross-fade pre-rendered layers, never animate `box-shadow`.
- **Motion that doesn't jank.** Compositor-only properties; WAAPI + IntersectionObserver (no scroll listeners); `content-visibility: auto` + `contain-intrinsic-size` on long off-screen registers/audit logs; transient `will-change` only.
- **Rendering.** Server Components for the data cockpit → small client JS, faster INP; stream dashboards (Suspense) so KPI wells paint progressively; route transitions via View Transitions (GPU); skeletons with reserved dimensions for every async card; virtualize 1000-row tables.
- **Dependency budget.** No component library, no chart library, no Framer Motion. Current deps stay lean; the only additions are the self-hosted font files and a build-time color script.

---

## 8. Implementation roadmap, accessibility & bilingual notes

Each phase ships green incrementally (no broken intermediate state — the **alias bridge** in §3 keeps every existing call site working as values change).

| Phase | Scope | Ships |
|---|---|---|
| **0 — Foundations** | Build-time palette gen → freeze MD3 `--md-sys-*` vars; paste the §3 `@theme` block (light/dark/contrast/corporate/calm); alias legacy names; add Roboto Flex via `next/font/local` + Noto Sans Devanagari per-locale; type/shape/elevation/motion tokens. **Zero layout impact**; visual tightening (12px cards, L1 shadows, regulator blue, pill buttons) lands immediately. | Tokens + fonts |
| **1 — Shell** | Top app bar (L2 on scroll), nav rail/drawer, ⌘K palette, framework switcher, quick-create, notifications, profile, **consultant context bar**, ProvenanceLine + StatusPill + AICounselRail primitives. | Navigation chrome + trust atoms |
| **2 — Dashboards** | Executive Dashboard + Action Center: KPI instrument wells, gauge count-up, heat map, journey stepper, AI rail, FAB container transform, bulk-action tables. | CXO/Admin cockpit |
| **3 — Assessment & Governance** | 3-pane assessment workspace + wizard (shared-axis); Governance Suite tabs (RoPA, data flow, domains, maturity, heat map); Regulatory Watch feed. | Core delivery surfaces |
| **4 — Reports & Board** | Listings, executive detail, Board Portal; print/PDF CSS path. | Board-room + exports |
| **5 — Consultant / Admin / Academy** | Portfolio + client cockpit (white-label, tenant-switch wipe); Admin Console (9 routes, dialogs, audit log); Academy/LMS (catalog, viewer, quiz, certificates, glossary). | Multi-tenant + LMS |
| **6 — Polish** | Approvals & AI Copilot finishing; motion tuning; dark/contrast parity; a11y + CWV audits; i18n sweep. | Production hardening |

**Accessibility (WCAG AA + contrast theme).** Every status is **color + 8px dot + text/glyph** (never color-alone) — colorblind-safe by construction. All text ≥ 4.5:1 (normal) / 3:1 (large); the **contrast** theme provides a near-AAA option (black surface, near-AAA on-surface, xs corners). Focus-visible 2px primary ring + 2px offset on every interactive element (kept from current build). Semantic landmarks (`<nav>`/`<main>`/`<header>`/`<aside>`), `aria-current="page"`, `role="dialog"`/focus-trap on modals, `role="alert"`/`aria-live` on snackbars, `aria-label` on icon-only buttons, logical tab order + skip-link (retained). Reduced-motion honored everywhere (a trust signal, not a tax). Touch targets ≥ 44px.

**Bilingual (en/hi, Devanagari).** next-intl drives a per-locale `font-family` swap; **Noto Sans Devanagari loads only on `/hi` routes** (not preloaded globally — LCP-safe). Same type-scale tokens apply, with **+2px line-height on Headline/Title** for matra/ascender clearance. Logical CSS corners and start/end padding throughout for RTL-readiness (future frameworks). All new components (ProvenanceLine, StatusPill, AICounselRail, context bar, nav, KPI wells) are i18n-keyed; IST timestamps are fixed per the India requirement.

---

*Material Enterprise is Material You wearing a suit and a timestamp: the full MD3 machinery, dialled to regulator-grade restraint, dropped onto the existing Tailwind v4 architecture via a non-breaking alias bridge — quiet, legible at 2am, and consistent enough that any deviation reads as a signal.*