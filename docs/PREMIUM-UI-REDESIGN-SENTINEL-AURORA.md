The codebase matches the spec inputs (current tokens: `--primary #2563eb`, `--radius 1rem`, `--font-inter`/`--font-geist-mono`, navy sidebar `#0f172a`, multi-theme, hand-rolled `ui.tsx`). I have everything needed. Here is the final document.

---

# Sentinel Aurora — The GovernanceOps Design System & Surface Specification

> *The system of record that looks like one. Calm cockpit, living signature.*
>
> **AS OF 07 JUN 2026 · 14:32 IST · v1.0 · #sa01f9e2**

---

## 1. Executive Summary

GovernanceOps is an AI-powered, multi-framework GRC platform for Indian regulated entities — NBFCs, brokers, banks, insurers — spanning the DPDP Act, ISO 27701, RBI CSF, and SEBI CSCRF. It is consumed by three audiences who could not be more different in temperament: org **Admins/DPOs** who live in the controls and evidence; **CXOs and Board members** who need a posture they can defend to a regulator; and **Consultants** who run dozens of client tenants and must never act on the wrong one. A product serving these people cannot read as a generic SaaS template. It must read as **trustworthy, institutional, and premium** — a regulator-grade operations cockpit that someone actually loved building.

Today it does not. The current build is technically sound but emotionally flat. The audit is unambiguous about why: it uses **default Inter with no display voice**, a **baseline Tailwind indigo (#2563EB)** with no signature accent and no secondary hue for "governance," **ubiquitous 1rem bubbly cards** and uniform shadows, **hand-rolled SVG charts rendered as bare pixels** with no data art, **no motion vocabulary**, **interchangeable Lucide icons**, **rigid Tailwind-increment spacing**, and **no brand mark beyond a shield-plus-text logo**. Every one of these is a "this was generated, not designed" tell. What the audit also confirms is worth keeping: the **constant navy sidebar (#0F172A)**, the **multi-theme architecture**, the **clean Tailwind v4 `@theme` token layer**, the **en/hi i18n**, the **intent to build a real component system**, and the **accessibility-first instincts** (focus-visible, skip-link).

**Sentinel Aurora** is the answer. It is sober and institutional at rest — near-white canvas, dark navy shell, hairline structure, machine-precise tabular numerals — but it carries **one ownable signature**: a restrained *aurora* gradient (deep Sentinel Indigo bleeding into a governance Aurora Teal) that appears **only at the seams of authority** — the active brand mark, the readiness gauge arc, the AI provenance rail, the primary CTA, the active-nav bar. Color never decorates; the only colors that carry meaning are the brand accent, the signature teal, and a fixed four-state compliance palette. We graft three domain-defining patterns onto every surface: the **mono provenance masthead** (`AS OF … IST · v · #hash`) that turns every screen into an audit record; the **AI-as-cited-counsel** block (provisional framing, confidence ticks, statutory citation chip, Accept/Edit/Dismiss); and the **consultant context bar** (`Acting as → <Client>`) that makes cross-tenant mistakes nearly impossible. Headlines move to **Fraunces** (a contemporary high-contrast serif), the editorial signal that this is the future of govtech. The fix is not louder — it is *more disciplined, more provenance-bearing, and more confident.*

This document is the executable system: the full design language, the copy-pasteable Tailwind v4 token block mapped onto the existing architecture, the core component library, every per-surface spec, and a phased roadmap that ships green incrementally.

---

## 2. The Design Language — "Sentinel Aurora"

### 2.1 Brand & Personality

Sentinel Aurora feels like a **regulator-grade operations cockpit**. It impresses CISOs, DPOs, and audit committees because every pixel signals provenance and precision. It impresses the consultant power-user because it moves fast, has ⌘K, and never lets them act on the wrong tenant. It is **vibrant where vibrancy carries meaning, and silent everywhere else** — the opposite of a rainbow AI template.

- **Voice:** Institutional, calm, precise. Document-grade, not chatty.
- **Tagline:** *Calm cockpit, living signature.*
- **The one ownable thing:** the **aurora gradient**, reserved for authority seams.
- **The three universal grafts** (present on every surface): provenance masthead, AI-as-cited-counsel, consultant context bar.

### 2.2 Color System

**Philosophy:** 95% neutral canvas. ONE saturated brand accent (Sentinel Indigo) reserved exclusively for primary action + active state. ONE signature secondary (Aurora Teal) reserved exclusively for the brand mark / signature gradient / framework & governance metaphor / verified-provenance accents. A FIXED four-state compliance palette that is the only other color allowed to carry information. **Color never decorates.**

#### Brand — Light / Dark
| Token | Light | Dark | Use |
|---|---|---|---|
| Sentinel Indigo (primary) | `#3538CD` | `#6366F1` | Primary CTA + active state only |
| Indigo Hover / Press | `#2D2FA6` / `#1F2185` | `#818CF8` / `#A5B4FC` | |
| Indigo Tint (accent surface) | `#EEF0FF` | `#1E1B4B` | Subtle wells, active-nav bg |
| Aurora Teal (secondary, SIGNATURE) | `#0E9F8E` | `#2DD4BF` | Brand mark, gradient stop, framework/maturity, provenance |
| Teal Tint | `#E6F7F4` | `#0B3B36` | Teal accent backgrounds |

> Sentinel Indigo is deliberately deeper and more violet than the audit's baseline `#2563EB` — institutional ink, not generic SaaS blue. Aurora Teal reads as trust/assurance to an Indian GRC audience and is intentionally **bluer/greener** than the status "Compliant" green so the brand is never confused with a compliance state.

#### The Signature Aurora Gradient — *the one ownable thing*
```
--aurora: linear-gradient(135deg, #3538CD 0%, #4F46E5 38%, #0E9F8E 100%);
--aurora-wash: radial-gradient(120% 90% at 12% 0%, rgba(79,70,229,.10), transparent 55%),
               radial-gradient(90% 80% at 100% 10%, rgba(14,159,142,.08), transparent 50%);
```
Appears **only** at: brand mark · active readiness gauge arc · active nav left-bar · ⌘K active result left-bar · AI provenance rail · primary CTA top-sheen · ≤6% hero/auth wash. Never at full saturation, never behind dense data.

#### Neutral Ramp (cool-gray, slightly indigo-biased)
`N0 #FFFFFF · N25 #FAFBFD · N50 #F4F6FA · N100 #ECEFF4 · N200 #DEE3EB · N300 #CAD2DE · N400 #9AA4B5 · N500 #6B7585 · N600 #4B5563 · N700 #353B47 · N800 #232733 · N900 #141823 · N950 #0B0E16`
Hairline border = N200. Strong border = N300. Body text N800. Muted text N500.

#### Shell (constant across light / dark / corporate / calm — identity anchor, KEEP)
`sidebar #0F172A · sidebar-fg #E2E8F0 · sidebar-muted #8C99AD · sidebar-active #1B2336 (with 2px aurora left-bar) · sidebar-border #1E293B`

#### Semantic Status — the FIXED four-state palette (tint + same-hue hairline + 8px dot + dark text)
| State | Solid | Tint | Border | Text | Dot |
|---|---|---|---|---|---|
| Compliant (success) | `#15A66A` | `#E7F6EE` | `#BCE6CE` | `#0B7A4A` | `#15A66A` |
| At Risk (warning) | `#E08600` | `#FDF2DF` | `#F6DCA8` | `#9A5B00` | `#E08600` |
| Non-Compliant (danger) | `#E0414B` | `#FCEBEC` | `#F6C5C8` | `#B0202B` | `#E0414B` |
| Not Started (neutral) | `#6B7585` | `#F1F3F7` | `#DEE3EB` | `#4B5563` | `#9AA4B5` |
| Info / In-Review | `#2D72D2` | `#E8F1FC` | `#C2DBF6` | `#1E5BB0` | `#2D72D2` |

> Success green (`#15A66A`) is intentionally yellower than Aurora Teal (`#0E9F8E`) so users never confuse "this is the brand" with "this is compliant." Info blue is distinct from brand indigo so "info" never looks clickable.

#### Data-Viz Palettes (no rainbow, print-derived, status-first)
- **Categorical (max 6):** `#3538CD · #0E9F8E · #E08600 · #E0414B · #2D72D2 · #8B5CF6`
- **Sequential (readiness 0→100, indigo→teal aurora ramp):** `#EEF0FF → #C7CDF7 → #8E93EE → #5B5FE0 → #3538CD → #2A6FB0 → #0E9F8E`
- **Heatmap risk ramp:** `#F1F3F7 (none) → #E7F6EE (low) → #FDF2DF (med) → #FCEBEC → #E0414B (critical)`

#### Dark Mode & Contrast
Dark canvas `#141823`, card `#232733`, border `#2E3442`; primary lifts to `#6366F1`, teal to `#2DD4BF`, status colors lift ~15% lightness for AA. Aurora stops shift `#6366F1 → #2DD4BF`. The repo's **AAA contrast theme (black/yellow) is preserved untouched.**

### 2.3 Typography — three deliberate voices

1. **DISPLAY / HEADLINE — Fraunces** (variable, optical-size aware; soft high-contrast serif). Marketing H1/H2, page titles, readiness numerals, KPI hero numbers, empty-state headings. Weights 400/500/600, `opsz` high (>72) at large sizes. The single move that signals premium + editorial trust. Fallbacks: `Fraunces, Georgia, "Times New Roman", serif`.
2. **UI / BODY — Inter** (KEEP, already wired as `--font-inter`). All app chrome, body, labels, tables, forms. Restricted to weights **400/500/600** (never more than two weights per screen — the Stripe/Linear restraint rule). Fallback `system-ui, sans-serif`.
3. **MONO / FIGURES — Geist Mono** (KEEP, already wired). Control IDs (`CSCRF-IS-04`), evidence hashes, audit timestamps, breach countdowns, INR amounts, version/hash chips. `font-variant-numeric: tabular-nums` applied to **all figures app-wide**.

**Type scale** (px / line-height / family-weight / tracking):
| Token | Spec | Use |
|---|---|---|
| display-xl | 44 / 1.04 / Fraunces 500 / -0.02em | marketing/auth hero |
| display-l | 34 / 1.08 / Fraunces 500 / -0.018em | section heroes, module titles |
| title-page | 26 / 1.15 / Fraunces 500 / -0.015em | dashboard/page H1 |
| h2 | 20 / 1.25 / Inter 600 / -0.011em | card group headings |
| h3 | 16 / 1.35 / Inter 600 / -0.006em | card/section/slide-over titles |
| body | 14 / 1.55 / Inter 400 / -0.002em | default body, table cells |
| body-strong | 14 / 1.55 / Inter 500 | emphasized inline |
| label | 13 / 1.4 / Inter 500 / 0 (uppercase +0.04em) | form labels, table headers, metadata |
| caption | 12 / 1.4 / Inter 500 / +0.01em | timestamps, helper, "AI suggested" |
| overline | 11 / 1.2 / Inter 700 / +0.10em UPPERCASE | eyebrows |
| num-hero | Fraunces 500 / 40–44 / tabular-nums | headline readiness score |
| mono-id | Geist Mono 12.5 / 1.3 / 500 / tabular-nums | control IDs, hashes, clocks |

**Rules:** Body never exceeds 14px in app chrome. Headings cap at two weights per screen. **Devanagari (Hindi):** Noto Sans Devanagari fallback for body (line-height **1.7**, tracking **0** — negative tracking breaks conjuncts); Fraunces is Latin-only, so Hindi headings fall back to **Noto Serif Devanagari 600** to preserve the editorial voice in हिन्दी.

### 2.4 Spacing, Grid & Density

- **Base grid:** 4px atomic, 8px primary rhythm. Scale: `2 / 4 / 8 / 12 / 16 / 20 / 24 / 32 / 40 / 48 / 64 / 80`.
- **Signature rhythm values** (used deliberately for hierarchy, countering "rigid Tailwind increments"): **6px** (tight chip clusters), **14px** (the card header→body breathing step), **26px** (gap between KPI cards — composed, not crammed), **32px** (between dashboard sections so the eye chunks frameworks).
- **Layout grid:** 12-col fluid, gutter constant 24px. Max-widths: app workspace **1280px**, marketing **1120px**, focus/reading **720px** (896px for learn views), slide-over panel **440px** (520px evidence variant).
- **Density:** two modes — **Comfortable** (row 48px, pad-x 16) default, and **Compact** (row 36px, pad-x 12). Toggle lives in the register/table toolbar, persisted to localStorage.
- **Asymmetry allowed:** the dashboard hero is a **2/3 + 1/3** split (readiness gauge gets the wide column), breaking the predictable 3-equal-column grid the audit flagged.

### 2.5 Radii & Borders

Tightened + purposeful, **NOT uniform** (counters "ubiquitous 1rem bubbly cards"):
`--r-xs 4px` (pills/dots/inline) · `--r-sm 6px` (buttons/inputs/chips) · `--r-md 10px` (data cards/table container) · `--r-lg 14px` (floating panels/modals/slide-over) · `--r-pill 999px` (status-dot containers only). Cards drop **16px → 10px** so geometry feels engineered, not consumer.

**Border treatment — the "pick ONE" rule:** Data/table cards = 1px hairline N200, **no shadow** (flat-bordered). Floating surfaces (menus, slide-over, palette, toasts) = **borderless + soft layered shadow**. Never both. Inputs = 1px N200; focus → 1px indigo + 2px indigo/30 ring. Ink-tinted shadows (slate/navy, never pure black) harmonize with the cool canvas.

### 2.6 Elevation & Glass

Four named levels, purpose-mapped (counters "uniform shadows"):
- **e0 flat** — 1px N200 border only. Data tables, registers, inline cards.
- **e1 raised** — `0 1px 2px rgba(20,24,35,.06), 0 1px 3px rgba(20,24,35,.04)`. Standalone stat cards on canvas.
- **e2 floating** — `0 4px 12px rgba(20,24,35,.08), 0 12px 28px rgba(20,24,35,.06)`. Dropdowns, popovers, palette.
- **e3 overlay** — `0 8px 24px rgba(20,24,35,.12), 0 24px 56px rgba(20,24,35,.14)`. Slide-over, modals.
- **e-inset** (signature control-room depth) — `inset 0 1px 0 rgba(255,255,255,.6), inset 0 0 0 1px rgba(53,56,205,.04)`. Readiness gauge wells, KPI consoles — they feel recessed, like instrument panels.

**Glass — used ONCE, with restraint:** topbar only — `rgba(255,255,255,.72)` + `backdrop-blur(12px)` + 1px bottom N200 border (dark: `rgba(20,24,35,.94)`). The tenant-context bar gets a 2px aurora top accent.

### 2.7 Motion Language

Premium rule: **120–220ms, ease-out, never bouncy.**
- Durations: micro **120ms** (hover/press), standard **180ms** (panels/dropdowns), entrance **220ms** (slide-over), count-up **900ms**.
- Easing: `--ease-out cubic-bezier(.2,.8,.2,1)` (entrances); `--ease-in cubic-bezier(.4,0,.2,1)` (exits). No spring, no bounce.

**Signature transitions:**
1. **Aurora Sweep** — on dashboard load the readiness gauge arc draws clockwise 0→score over 900ms while the numeral counts up (tabular-nums, no layout shift), the aurora angle shifting 120°→135° as it completes. The product's hello.
2. **Slide-over from the right** — 220ms ease-out; list behind dims to 96%; sticky footer CTA fades in last (+80ms stagger).
3. **Status settle** — on state change the pill cross-fades color and the 8px dot does a single 1.15→1 scale tick (120ms). Confirms without shouting.
4. **Skeleton shimmer** — layout-matched gray blocks with a 1.4s linear left-to-right sheen. **Never spinners.**

**Micro-interactions:** buttons lift `translateY(-1px)` + e2 on hover, press `translateY(0)` + inset; register rows get a 1px indigo left-edge + N25 bg on hover; nav active item slides its 2px aurora bar in (120ms); toasts slide up + fade.
**Reduced motion:** all collapse to instant opacity changes; gauges render at final value; respects `prefers-reduced-motion` (already in repo).

### 2.8 Iconography & Imagery

**Base set: Lucide (KEEP), disciplined** — 1.5px stroke at 20px, 1.75px at 16px, round joins, single set (never mix filled/outline). This fixes the "interchangeable Lucide" tell via *consistency*, not replacement.

**Custom metaphor layer** — a bespoke 5-glyph "governance" set drawn on the SAME 24px grid / 1.5px stroke so they blend with Lucide, used only for the four frameworks + the trust mark:
- **DPDP Act** → *consent key* (key whose bow is a person silhouette)
- **ISO 27701** → *privacy lock* (padlock with a small orbit ring)
- **RBI CSF** → *vault shield* (shield with a vault-dial center)
- **SEBI CSCRF** → *market node* (shield with a candlestick/ledger tick)
- **THE TRUST MARK** → the **Sentinel glyph**: a shield silhouette cut by a single aurora-gradient diagonal "scan line," with a notch removed top-right. Monogram = the scan-line shield alone; lockup = glyph + "GovernanceOps" in Fraunces 500. Replaces the generic shield-plus-text logo the audit flagged.

**Illustration:** minimal single-weight line illustrations in N400 stroke with one aurora-teal accent element each — institutional, not playful. Empty states & onboarding only.
**Imagery:** no stock photos. Brand surfaces use the ≤6% aurora wash + an optional 4%-opacity "governance lattice" (hairline isometric node grid) behind hero/auth only. Avatars: org logos with a 1px N200 ring; the consultant switcher shows an org monogram on an aurora-tinted tile.
**Chart aesthetic:** editorial — axes muted N400, gridlines hairline N100 or absent, series use the status + sequential aurora palettes, direct-labeled (no legends where avoidable). No 3D, no 8-slice pies, no decorative gradients.

### 2.9 The Data-Viz System

- **Readiness gauge:** radial arc 0–100 in the sequential aurora ramp, Fraunces num-hero center, maturity label (L1–L5) below, e-inset well. Overall org readiness gets the large variant in the dashboard hero (2/3 column).
- **Control-state mix:** single stacked **horizontal** bar per framework, fixed four-state palette, direct-labeled counts, hairline dividers. Replaces every pie. Hovering a segment highlights matching register rows.
- **Trends:** line in indigo, area fill = aurora gradient at 12%, 2.5px data dots growing to 4px + tooltip (DD MMM YYYY IST + value%) on hover, hairline gridlines at 25/50/75, last point pulsed once on load. Sparkline in framework cards, full-width on the trend page.
- **Risk heat map:** 5×5 likelihood×impact, heatmap ramp, counts in Geist Mono tabular-nums, e0 cells 6px radius, keyboard-focusable, click → filtered slide-over. Hairline diagonal "acceptable risk" line.
- **KPI consoles:** 3px status-toned left stripe, e-inset well, value in Fraunces, tabular-nums delta with ▲/▼ in success/danger, 24px micro-sparkline. A control-room console, not two lines of text.
- **Compliance journey:** connected horizontal rail — done steps filled success with a **seal/check glyph + provenance timestamp** beneath, current ringed in aurora with a soft pulse, todo hairline; connectors aurora-teal between done steps, N200 ahead. Path: Scope → Assess → Remediate → Evidence → Audit-Ready → Certified.
- **Number formatting:** Indian system (lakh/crore) for INR; DD MMM YYYY dates; times in IST with explicit "IST"; all figures tabular-nums; breach-clock as a live Geist Mono countdown (`72:00:00`) that turns At-Risk amber under 24h and Non-Compliant red under 6h.

### 2.10 The Signature Moments

1. **The Aurora Readiness Gauge** — serif numeral in an aurora-filled recessed well; sweeps + counts up on load. No other GRC tool has this exact combo.
2. **The Sentinel Scan-Line Trust Mark** — the un-stealable identity atom; appears in sidebar header, auth, and report headers (with the report hash beside it in Geist Mono).
3. **The AI Provenance Rail** — 3px aurora-teal left border + "AI suggested" + confidence ring + citation chip (`DPDP §8(5)` in mono) + Accept/Edit/Dismiss. AI always looks provisional and auditable.
4. **The Tenant Context Bar** — 2px aurora top accent, org monogram, "Acting as: …"; a 180ms aurora wipe on tenant switch.
5. **Status Pills with the Settle Tick** — one status language app-wide; calm confirmation on change.
6. **Command Palette (⌘K) with Aurora Focus** — the active result row carries the same 2px aurora left-bar as the sidebar; the signature gesture, everywhere.
7. **The Provenance Masthead** — `Title (Fraunces) · thin rule · AS OF … IST · v · #hash (Geist Mono)`. Converts every screen into an audit record.

---

## 3. The Tailwind v4 `@theme` Token Block

Drop into `src/app/globals.css`, replacing the current `@theme inline` + `:root`/`[data-theme]` blocks. It maps onto the **existing token names** (`--primary`, `--sidebar`, `--success`, `--radius-card`, `--shadow-card`, etc.) so current components keep working; legacy aliases are retained.

```css
@import "tailwindcss";

/* ──────────────────────────────────────────────────────────────
   SENTINEL AURORA — Tailwind v4 @theme tokens
   Light + Dark. Shell constant. Status palette fixed & documented.
   Maps onto existing token names; legacy aliases kept.
   ────────────────────────────────────────────────────────────── */
@theme inline {
  /* surfaces */
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --color-surface-muted: var(--surface-muted);
  --color-card: var(--card);
  --color-card-foreground: var(--card-foreground);
  --color-muted: var(--muted);
  --color-muted-foreground: var(--muted-foreground);

  /* brand */
  --color-primary: var(--primary);
  --color-primary-hover: var(--primary-hover);
  --color-primary-press: var(--primary-press);
  --color-primary-foreground: var(--primary-foreground);
  --color-accent: var(--accent);                 /* indigo tint surface */
  --color-accent-foreground: var(--accent-foreground);
  --color-teal: var(--teal);                     /* SIGNATURE secondary */
  --color-teal-tint: var(--teal-tint);

  /* structure */
  --color-border: var(--border);
  --color-border-strong: var(--border-strong);
  --color-ring: var(--ring);

  /* status — FIXED four-state + info */
  --color-success: var(--success);
  --color-success-tint: var(--success-tint);
  --color-success-border: var(--success-border);
  --color-warning: var(--warning);
  --color-warning-tint: var(--warning-tint);
  --color-warning-border: var(--warning-border);
  --color-danger: var(--danger);
  --color-danger-tint: var(--danger-tint);
  --color-danger-border: var(--danger-border);
  --color-info: var(--info);
  --color-info-tint: var(--info-tint);
  --color-rating: var(--warning);                /* legacy alias → amber */

  /* shell (constant) */
  --color-sidebar: var(--sidebar);
  --color-sidebar-foreground: var(--sidebar-foreground);
  --color-sidebar-muted: var(--sidebar-muted);
  --color-sidebar-active: var(--sidebar-active);
  --color-sidebar-border: var(--sidebar-border);

  /* radii (purposeful, not uniform) */
  --radius-xs: 4px;
  --radius-sm: 6px;     /* buttons, inputs, chips */
  --radius-md: 10px;    /* data cards, tables */
  --radius-lg: 14px;    /* panels, modals, slide-over */
  --radius-pill: 999px;
  --radius-card: var(--radius-md);   /* legacy alias (was 1rem) */
  --radius-btn: var(--radius-sm);    /* legacy alias (was .5rem) */

  /* elevation (purpose-mapped) */
  --shadow-e1: 0 1px 2px rgba(20,24,35,.06), 0 1px 3px rgba(20,24,35,.04);
  --shadow-e2: 0 4px 12px rgba(20,24,35,.08), 0 12px 28px rgba(20,24,35,.06);
  --shadow-e3: 0 8px 24px rgba(20,24,35,.12), 0 24px 56px rgba(20,24,35,.14);
  --shadow-inset: inset 0 1px 0 rgba(255,255,255,.6), inset 0 0 0 1px rgba(53,56,205,.04);
  /* legacy aliases kept for existing components */
  --shadow-card: var(--shadow-e1);
  --shadow-elevated: var(--shadow-e2);
  --shadow-lift: var(--shadow-e3);

  /* signature aurora */
  --aurora: linear-gradient(135deg,#3538CD 0%,#4F46E5 38%,#0E9F8E 100%);
  --aurora-wash:
    radial-gradient(120% 90% at 12% 0%, rgba(79,70,229,.10), transparent 55%),
    radial-gradient(90% 80% at 100% 10%, rgba(14,159,142,.08), transparent 50%);

  /* type + motion */
  --font-display: "Fraunces", Georgia, "Times New Roman", serif;
  --font-sans: var(--font-inter), system-ui, sans-serif;
  --font-mono: var(--font-geist-mono), ui-monospace, monospace;
  --ease-out: cubic-bezier(.2,.8,.2,1);
  --ease-in: cubic-bezier(.4,0,.2,1);
  --dur-micro: 120ms; --dur-std: 180ms; --dur-enter: 220ms;
}

/* LIGHT (default) */
:root, [data-theme="light"] {
  --background:#FAFBFD; --surface-muted:#F4F6FA;
  --foreground:#141823; --card:#FFFFFF; --card-foreground:#141823;
  --muted:#ECEFF4; --muted-foreground:#6B7585;
  --primary:#3538CD; --primary-hover:#2D2FA6; --primary-press:#1F2185;
  --primary-foreground:#FFFFFF; --accent:#EEF0FF; --accent-foreground:#2D2FA6;
  --teal:#0E9F8E; --teal-tint:#E6F7F4;
  --border:#DEE3EB; --border-strong:#CAD2DE; --ring:#3538CD;
  --success:#15A66A; --success-tint:#E7F6EE; --success-border:#BCE6CE;
  --warning:#E08600; --warning-tint:#FDF2DF; --warning-border:#F6DCA8;
  --danger:#E0414B;  --danger-tint:#FCEBEC;  --danger-border:#F6C5C8;
  --info:#2D72D2;    --info-tint:#E8F1FC;
  --sidebar:#0F172A; --sidebar-foreground:#E2E8F0; --sidebar-muted:#8C99AD;
  --sidebar-active:#1B2336; --sidebar-border:#1E293B;
  --sidebar-width:16rem; --topbar-height:3.5rem;
  --notification-unread: var(--danger);
}

/* DARK */
[data-theme="dark"] {
  --background:#141823; --surface-muted:#1B202C;
  --foreground:#ECEFF4; --card:#232733; --card-foreground:#ECEFF4;
  --muted:#2E3442; --muted-foreground:#9AA4B5;
  --primary:#6366F1; --primary-hover:#818CF8; --primary-press:#A5B4FC;
  --primary-foreground:#0B0E16; --accent:#1E1B4B; --accent-foreground:#C7CDF7;
  --teal:#2DD4BF; --teal-tint:#0B3B36;
  --border:#2E3442; --border-strong:#3D4456; --ring:#6366F1;
  --success:#34D399; --success-tint:#0E2A20; --success-border:#1C5A41;
  --warning:#FBBF24; --warning-tint:#33270A; --warning-border:#6B5012;
  --danger:#F87171;  --danger-tint:#34161A;  --danger-border:#6B2A30;
  --info:#60A5FA;    --info-tint:#10243D;
}

/* CONTRAST (AAA) — preserved untouched: black / white / yellow.
   CORPORATE & CALM — light-based neutral variations; shell constant. */
```

> **Migration note:** `--radius-card` shifts from `1rem` → `10px` and `--shadow-card` from the old soft 6px shadow → `e1`. These are intentional de-template moves and will visually retighten every existing card on Day 1 of Phase 1.

---

## 4. Core Component Library

Built on the existing hand-rolled `src/components/ui.tsx` primitives — restyled, not replaced. The no-chart-library constraint holds: SVG primitives (`KPICard`, `StatTrend`, `HeatMap`, `JourneyStepper`, `ReadinessRing`) are restyled in place.

### 4.1 Buttons
Confident variant hierarchy (fixes "primary same weight as secondary"):
- **Primary** — `bg-primary text-primary-foreground`, e1, subtle aurora top-sheen `linear-gradient(180deg, rgba(255,255,255,.14), transparent)`. Hover: `bg-primary-hover` + `translateY(-1px)` + e2. Press: `bg-primary-press` + `translateY(0)` + inset.
- **Secondary (tonal)** — `bg-accent text-accent-foreground` (indigo tint), no border. Hover: deepen tint.
- **Outline** — 1px N200, `text-foreground`; hover → border-primary.
- **Ghost** — transparent; hover `bg-surface-muted`.
- **Danger** — `bg-danger text-white` for destructive confirms only.
- Sizes: sm 32px / md 40px / lg 44px. Radius `--r-sm`. Focus: 2px ring `--ring`, 2px offset. Disabled: opacity 50%, no lift.

### 4.2 Inputs & Forms
1px N200, `bg-background`, radius `--r-sm`, pad `8px 12px`. Focus: 1px primary border + 2px primary/30 ring. Error: danger border + danger/30 ring + caption error text below. Label = label style; required = red asterisk. Hover: subtle `bg-surface-muted`. Chat input is `--r-pill`. Disabled: `bg-surface-muted`, opacity 50%.

### 4.3 Cards
`bg-card`, radius `--r-md`. **Data card** = e0 (1px N200, no shadow). **Standalone stat card** = e1. **Floating** (menus/slide-over) = borderless + e2/e3. `hover` variant: 1px indigo left-edge + N25 bg, 120ms. `inset` variant: e-inset well. Internal rhythm: 14px header→body.

### 4.4 Tables / Registers
e0 container. Header `bg-surface-muted`, label style uppercase, N500. Rows: density-driven 48px/36px, divided by 1px N100. Row hover: N25 bg + 2px indigo left-edge. Sticky thead. Bulk-select → sticky bottom action bar slides up ("N selected · Assign ▾ · Set status ▾ · Export"). Control IDs in mono-id. Mobile: horizontal scroll or label-value card layout.

### 4.5 Tabs
1px N200 bottom hairline. Inactive N500; hover → foreground. Active: `text-primary` + 2px bottom indigo border. 180ms ease-out. Icon (Lucide 20px) + label, 6px gap.

### 4.6 KPI / Stat Console
3px status-toned left stripe · e-inset well · label (label style) · value (Fraunces num-hero, tabular-nums) · delta (▲/▼ in success/danger) · 24px micro-sparkline. Replaces the flat two-line stat tile.

### 4.7 Charts
`ReadinessRing` → aurora-gradient arc + Fraunces numeral + sweep/count-up. `StatTrend` → indigo line + 12% aurora area + hover dots/tooltip. `HeatMap` → heatmap-ramp cells, mono counts, focusable. `JourneyStepper` → seal glyphs + provenance timestamps + aurora connectors. All `role="img"` with `aria-label`.

### 4.8 Badges & Status Pills
**The pill DNA** (universal, colorblind-safe, AA on every variant): tint bg + 1px same-hue hairline border + 8px solid dot + dark text, radius `--r-sm`, pad `4px 8px`, body-strong 13px. Used identically in tables, cards, charts, slide-overs. State change → settle tick. Neutral metadata badges use N100 bg / N200 border / N500 text.

### 4.9 Navigation
Sidebar constant `#0F172A`; active item `bg-sidebar-active` + white + 2px aurora left-bar (animates in 120ms on route). Topbar glass. Active-nav, ⌘K active row, and tab active state all share the aurora-bar gesture.

### 4.10 Modals & Slide-Overs
Slide-over: fixed right, 440px (520px evidence), e3, sticky header + tab bar + sticky footer CTA. Enter 220ms from right, list dims to 96%, footer fades +80ms. Modals (destructive/confirm): centered, e3, `rgba(0,0,0,.4)` backdrop. Mobile: full-width / bottom-sheet.

### 4.11 Toasts
Borderless + e2, slide up + fade (180ms), auto-dismiss 4s, status-toned left accent, dismiss affordance. `role="status"`/`role="alert"`, `aria-live="polite"`.

### 4.12 Empty / Loading / Error States
- **Empty:** muted framework/relevant glyph + one value sentence + exactly one primary CTA. Never a blank table. (e.g. *"Import the DPDP control set to start tracking 0/127 controls" → [Import DPDP controls]*.)
- **Loading:** layout-matched skeleton + 1.4s shimmer. **Never spinners.**
- **Error:** danger-tint card, icon + message + [Retry]; inline field errors in danger caption.

---

## 5. Per-Surface Redesign Specs

The full surface specs follow, lightly edited for consistency and cross-reference. All inherit §2–4: provenance masthead, AI-as-cited-counsel rail, consultant context bar, fixed status-pill DNA, e0/e1/e2/e3 elevation, 120–220ms motion, and the token block of §3.

### 5.1 Marketing & Auth
*Routes: `/`, `/about`, `/features`, `/pricing`, `/case-studies`, `/contact`, `/login`, `/signup`, `/terms`, `/privacy`.*

Three moments: **Consideration** (`/`, `/about`, `/features`, `/pricing`), **Evaluation** (`/case-studies`, `/contact`), **Onboarding** (`/login`, `/signup`), **Legal** (`/terms`, `/privacy`). Mandate: zero generic-SaaS vibes — every pixel says "built by people who understand regulated entities."

- **Navbar:** sticky glass (`bg-card/95` + backdrop-blur), adds `shadow-card` on scroll > 4px. Left = Sentinel scan-line mark + "GovernanceOps" (Fraunces 500). Center = pill search (`--r-pill`, lg only). Right = nav links (active `text-primary`) + auth (`[Log In]` ghost, `[Sign Up]` primary). Mobile = hamburger full-height drawer. `aria-current="page"` on active.
- **Hero (`/`):** 2/3 + 1/3 split. Left: overline eyebrow (`text-primary`), Fraunces display-l/xl headline, body subhead, primary `[Free Compliance Assessment]` + secondary `[Request a Demo]`, framework neutral-badge row, success-dot trust indicators. Right: platform snapshot card (e2) over a ≤6% aurora wash, gradient thumbnail `linear-gradient(135deg, var(--primary), var(--teal))` with the Sentinel mark + optional 4% governance-lattice.
- **Alignment strip:** thin `bg-surface-muted` band, "Aligned with DPDP Act, 2023. Crosswalked to ISO 27701, RBI & SEBI."
- **Feature sections:** `<Section>` wrapper, 64px vertical pad, alternating muted/white. Pattern A (eyebrow+H2+body+CTA+card), Pattern B (centered H2 + 4-col feature grid, `bg-accent` icon wells), Pattern C (numbered step rail). **Stats** (3-col, Fraunces values). **Testimonials** (quote cards). **FAQ** (`<details>` accordion, group-open chevron rotate). **CTA band** (full-width `bg-primary`, card-colored CTA). **Footer** (6-col, `bg-surface-muted`, "Not legal advice" pill, hairline copyright).
- **Login / Signup:** centered Card (max-w-md), Fraunces H1, status messages in status-tint, labeled inputs (focus ring), full-width primary submit, "OR" divider, OAuth outline buttons (Google, Microsoft Entra). Signup adds Individual/Company tonal toggle, conditional org field, password strength caption, consent checkbox + privacy link.
- **Legal:** document-grade `<article>` max-w-720px, Fraunces H1, last-updated caption, `space-y-6` sections, "not legal advice" caption.
- **About / Features / Contact:** centered max-w content; Features = centered H1 + feature grid; Contact = General/Demo tonal toggle + labeled form.
- **A11y/i18n:** semantic landmarks, AA contrast, `aria-hidden` on decorative icons, all copy `useTranslations()` (en/hi), Devanagari rules per §2.3.

### 5.2 Workspace Shell & Navigation
*Routes: `/dashboard`, `/compliance`, `/governance`, `/ai`, `/action-center`, `/reports`, `/academy`, `/approvals`, `/consultant`, `/board`, `/admin`, `/billing`. Components: `WorkspaceShell.tsx`, `CommandPalette.tsx`, `FrameworkSwitcher.tsx`, `QuickCreate.tsx`, `NotificationBell.tsx`, profile dropdown, tenant context bar.*

Persistent two-column shell: constant navy sidebar (16rem, desktop) + main column with sticky 3.5rem glass topbar; consultants get an "Acting as" bar beneath.

- **Sidebar:** `bg-sidebar #0F172A`, 1px `sidebar-border` right edge, independent scroll. Brand lockup top (Sentinel mark in primary tile + "GovernanceOps AI", links `/dashboard`). Nav items: `flex gap-3 rounded-lg px-3 py-2 text-sm`; **active** = `bg-sidebar-active text-white` + 2px aurora `::before` left-bar (animates 120ms on route); hover = `sidebar-active/60`; inactive = `sidebar-muted`. Items: Dashboard, Assessments (`/compliance`), Governance, AI, Action Center, Reports, Academy, then gated Approvals/Consultant/Board/Billing/Admin. Mobile = fixed overlay drawer with close X.
- **Topbar:** sticky `z-40`, glass `bg-card/95` + backdrop-blur(12px), 1px N200 bottom. Zones L→R: hamburger (mobile) · ⌘K trigger (flex-1, max-w-md) · spacer · FrameworkSwitcher (≥sm) · QuickCreate · NotificationBell · profile. All controls `h-9 shrink-0`. **Provenance line** right-aligned where space permits: `AS OF DD MMM YYYY · HH:MM IST · v… · #hash` (Geist Mono 11px, N500).
- **Tenant Context Bar (consultants):** `h-8`, sticky under topbar, 2px aurora top border + 1px N200 bottom, `bg-teal-tint`, "Acting as" (muted) + org name (body-strong). On tenant switch: 180ms aurora wipe. Trust-critical, near-mandatory.
- **Command Palette (⌘K):** trigger pill (`bg-surface-muted` + border + "⌘K" kbd). Modal: `bg-black/40` overlay, e3 card (max-w-lg, `--r-lg`), search input row, Quick Actions group (Sparkles eyebrow), search results group (≥2 chars, debounced 200ms), skeleton shimmer while loading. Active result row carries the **2px aurora left-bar** identical to sidebar. ⌘K toggle, Esc close, ↑↓ navigate (wraps), Enter execute. `role="dialog" aria-modal`.
- **FrameworkSwitcher:** pill button (Layers icon + current + chevron). Menu e2, `role="menuitemradio" aria-checked`; active item `bg-accent text-accent-foreground font-semibold`.
- **QuickCreate:** **primary** pill (Plus + "Create", text hidden < sm). Menu of 6 create routes, consistent icon+label rows.
- **NotificationBell:** `h-9 w-9` outline circle; unread badge `-top-1 -right-1`, `bg-danger`, "9+". Panel w-80, header + max-h-96 list (context icon + title + org·timestamp) or "all caught up!" empty.
- **Profile:** initials avatar (`bg-primary`) + chevron; menu w-56 with name/email header, Account, border-top Logout.
- All dropdowns: fade + scale(.95→1) + translateY 180ms in / 120ms out. i18n keys (Nav/Workspace/Notifications) in en+hi.

### 5.3 Executive Dashboard & Action Center
*Routes: `/dashboard`, `/action-center`.*

- **Dashboard layout (XL):** masthead (Fraunces title-page + provenance line) → conditional Regulatory Watch alert → KPI console row (4-col) → Compliance Journey (full-width) → Trend + Frameworks + HeatMap (3-col) → AI Insights feed (full-width) → Readiness Gauge hero **2/3** + Breach Clock/Training **1/3** → Next Actions + Assigned/Training (2-col). Sections gap 32px, KPI gap 26px. Collapses 4→2→1 across breakpoints.
- **Readiness Gauge hero:** e-inset well, aurora arc + Fraunces num-hero, maturity label, **Aurora Sweep** on load. Empty state: dashed "—" ring + "Run your first assessment…" CTA (KPIs/journey/charts hidden, Training surfaced instead).
- **Breach Clock:** e-inset card, live Geist Mono `47:12:06`, amber < 24h / red < 6h, "DPDP §8(6) notification" caption.
- **KPI consoles:** Readiness (primary), Open Gaps (warning), High Risk (danger), Timeline (neutral) — stripe + delta + sparkline.
- **Compliance Journey:** seal glyphs + timestamps + aurora connectors; current pulses.
- **Framework cards:** custom governance glyph + threshold-toned bar + maturity chip + sparkline; click scopes via `?framework=`.
- **Risk Heat Map:** semantic-tone cells, mono counts, focusable; click → filtered slide-over.
- **AI Insights feed:** ≤6 items, type icons (regulatory/readiness/audit/remediation), timestamps, linkable rows.
- **Action Center:** ListChecks H1; KPI cards Critical/High/Medium; full-width action table (sticky thead, density toggle, priority pill + task + mono control ID + owner + due + status), row hover left-edge, bulk-select sticky footer; empty state + skeleton rows.

### 5.4 Assessment Workspace
*Routes: `/compliance`, `/compliance/new`, `/compliance/[id]`.*

- **List (`/compliance`):** hero (Fraunces title + `[+ New assessment]`); empty state = vault-shield glyph + `[Start an assessment]`; populated = 2-col cards (ReadinessRing 72px + title/industry/framework+role badges/blocked count/progress) with aurora hover.
- **Detail (`/compliance/[id]`) — 3-pane (≥1024px):**
  - **Pane 1 — Category rail (12rem, sticky):** anchor links; active = 2px indigo left-bar + aurora-gradient text + N25 bg + far-right count. Collapses to "Jump to category" dropdown < 1024px.
  - **Pane 2 — Checklist:** section headers (Fraunces h2); **control cards** collapse/expand (180ms, layout-shift-safe) — ChevronDown + title + reference badge + completion %; expanded shows description + risk-weight badge + owner + blocked card + item rows (checkbox + question + helpText + evidence-required pill + inline status select + evidence sub-list with mono file/hash + status pill + actions) + sticky footer (`[+ Add evidence]`, `[AI Suggest]`).
  - **Pane 3 — Slide-over (440px / 520px evidence, e3):** sticky header (mono code + Fraunces title + status pill + owner) → tabs Details | Evidence | Activity | AI → sticky footer `[Mark {status}]`. **AI suggestion block** = aurora-teal 3px rail + "AI suggested" + 3-tick confidence + citation chip (`DPDP §6(4)`, mono, copy-on-click) + Accept/Edit/Dismiss. Evidence tab = drag-drop upload + status pills + verify (role-gated) + "Verified Nd ago by A. Sharma · IST" wax-seal provenance.
- **Wizard (`/compliance/new`):** max-w-720px, step pills (Company/Profile/Scope), ToggleGroups for bands, validation-gated nav, conditional AI Interview card (chat UI, aurora-rail assistant bubbles) if entitled.
- Bulk-select → sticky bottom action bar. Mobile: rail→dropdown, slide-over→bottom-sheet. Print: checklist-only, expanded, mono evidence footnotes.

### 5.5 Governance Suite
*Routes: `/governance`, `/governance/regulatory`, `/compliance/[id]/governance`.*

- **Page header:** Sentinel scan-line + Fraunces title-page + provenance line; per-assessment views show `as of … IST`.
- **Tabs (Aurora):** Hub = Overview/Vendors/Systems/Evidence; Assessment Governance = RoPA/Data flow/Domains/Maturity/Risk heat map; Regulatory Watch = single feed.
- **Registers (Vendors/Systems/Evidence):** e0 table cards, `bg-surface-muted` headers, 48/36px rows, hover indigo left-edge, risk/criticality/status as pill DNA, sticky add-form footer, empty states.
- **RoPA tab:** info bar + `[Generate from scope]` (Sparkles, secondary) → POST + toast; table (Department/Categories/Purpose/Legal basis mono/Retention/Recipients/Cross-border/Delete); row → 520px slide-over.
- **Data flow:** interactive SVG nodes (indigo source/storage, teal processing, neutral external) + aurora-gradient edges (dashed cross-border); hover scale + e2; click → highlight + slide-over.
- **Domains:** responsive grid; per-domain status stacked bar + maturity callout.
- **Maturity:** 3:2 split — Maturity Seal gauge (aurora arc, e-inset, num-hero) + dimensions scorecard with effort estimate.
- **Risk heat map:** 5×5, heatmap ramp cells, mono counts, hairline acceptable-risk diagonal; click → filtered slide-over.
- **Regulatory Watch:** impact banner (warning-tint if re-assess needed) with framework count badges + `[Re-assess →]`; update cards = source/framework/status/ack badges + title/summary + impacted-control chips (in-scope = primary-tinted) + Acknowledge/Snooze▾/Dismiss with optimistic moves + "Show snoozed & dismissed" reveal.
- New components: `ProvenanceLine`, `DataFlowDiagram`, `RiskHeatMapMatrix`, `DensityToggle`.

### 5.6 Insights, Reports & Board Portal
*Routes: `/reports`, `/reports/[id]`, `/reports/[id]/audit`, `/board`.*

- **`/reports` Hub:** "Insights" Fraunces title; report-type chips; assessment cards (ReadinessRing variant + name + `% ready · date` + Executive/Audit/PDF/Excel actions; PDF = primary), aurora row-hover; empty state CTA.
- **`/reports/[id]` Executive:** eyebrow + org title + actions; **provenance masthead** (`COMPLIANCE POSTURE · thin rule · AS OF … IST · v · #hash`). Readiness hero 2/3 (e-inset aurora gauge, Aurora Sweep) + 1/3 (breach clock + KPI consoles). Control-state mix stacked bar (direct labels). Framework scorecards (mini gauge + maturity chip + sparkline). Optional AI summary (aurora-teal left rule). KPI stat grid. Benchmark (k-anonymity ≥5 footnote, review-due). Top Risks + Remediation (status pills, aurora hover).
- **`/reports/[id]/audit`:** header + **density toggle**; control register grouped by category — e0 tables, sticky `bg-surface-muted` thead, Code (mono) / Control / Reference (mono) / Status pill / Score (Fraunces) / Evidence (`12 (8✓)`); 48/36px rows, aurora hover.
- **`/board`:** feature-gated (monitoring); Presentation icon + Fraunces title + `[Board Report PDF]`. KPI hero (Overall Readiness/Maturity/Open Gaps/Regulatory Exposure, stripe + delta + sparkline). 2×2: Readiness Trend (StatTrend) / Framework Scorecards (threshold bars + maturity chips) / Top Risks (penalty notes in lakh/crore) / Regulatory Exposure (Fraunces value). Compliance Journey rail full-width (seal glyphs, aurora connectors, pulsing current).
- PDFs carry the Fraunces+mono masthead, scan-line mark, hash. Numbers Indian-system, dates DD MMM YYYY, IST suffixes, tabular-nums.

### 5.7 Approvals & AI Copilot
*Routes: `/approvals`, `/ai`.*

- **Approvals — maker-checker Kanban:** Fraunces title + filter/density/sort bar; 3 columns (Pending/Approved/Rejected, h2 + count badge), gap 26px. **Cards** (e0, `hover`): kind badge + status pill (amber/green/red DNA) + lock icon when approved; metadata (mono date); **approval chain** = connected step pills (completed success, current primary 1.5px border, future N200) + "→" separators; `[Approve]`/`[Reject]` (pending only); AI-generated requests carry the aurora provenance rail. Drag-to-column = optimistic PATCH + toast; status pill settle tick. Slide-over (440px, e3) = Details/Evidence/Activity/AI tabs + sticky footer. Empty columns = dashed box + 20%-opacity glyph. Bulk-select → sticky footer.
- **AI Copilot (`/ai`) — dual tab:** header greeting + ⌘K hint; sticky tab switcher (Policy Generator / DPO Copilot, content fades 120ms).
  - **Policy Generator:** 2-col (lg) — left controls (2-col Sparkles secondary buttons; loading "{title}…") + generated-policies list (divide-y, title + mono date + PDF/DOCX/Trash); right preview card (max-h-[36rem], whitespace-pre-wrap markdown). Stacks on mobile.
  - **DPO Copilot:** locked → FeatureUpsell; enabled → message area (user bubbles `bg-primary`, assistant `bg-muted` with optional **confidence bar** in sequential aurora ramp + citation chip in mono), quick-action chips when empty, "Thinking…" indicator, `--r-pill` input + Send. `role="log"` conversation.

### 5.8 Consultant Portal
*Routes: `/consultant`, `/consultant/[clientOrgId]`.*

- **Consultant Context Bar (signature safety):** 44px, 3px aurora-teal top accent, 32px teal-tint monogram, "Acting as: <Client>" in Geist Mono body-strong, "Switch ▾"; 180ms aurora wipe on switch. Non-negotiable.
- **Portfolio (`/consultant`):** Fraunces title + subtitle + **provenance rail** (mono `AS OF … IST · v · #hash`). KPI console quartet (Total Clients=indigo / Avg Readiness=teal / Open Gaps=danger / Revenue Pipeline=warning), e-inset wells + 3px stripes + Fraunces values + deltas. Onboarding card (input + `[+ Add client]` → toast). Client grid (3-col, gap 26px): ReadinessRing 56px (or "n/a" placeholder) + name + assessed-date + readiness pill (≥75 green / ≥45 amber / else red) + gap pill + trailing arrow; aurora hover. Empty state CTA.
- **Cockpit (`/consultant/[clientOrgId]`):** breadcrumb `← All clients`; eyebrow + Fraunces org title + `[Run assessment]` / `[White-label report]`. No-assessment = vault-shield glyph + CTA. Summary 3-col: Readiness Seal (gauge 88px + maturity), Estimator (`<dl>` effort/timeline/budget, INR in lakh), Delivery (open gaps/blocked/remediation ratio). Top Risks card (mono IDs + status pills, aurora hover). Assessment history (e0, sticky header, divide-y rows, neutral % badge, mono dates + IST).

### 5.9 Admin Console
*Routes: `/admin` and `/admin/{users, orgs, licenses, content, library, regwatch, payments, analytics, audit}`.*

Master layout: constant navy sidebar (role badge) + glass topbar with **provenance line** + 1280px workspace.

- **Dashboard:** KPI grid (Fraunces values + deltas + sparkline / mini-gauge for health), platform-metric cards, system-status table (status pills), recent audit events.
- **Users:** search/filter bar + `[+ Create User]`; bulk-select bar (Set Role / Assign Org / Revoke / Export); e0 table (checkbox/Name/Email/Role pill/Org/Created mono/⋯); create/edit slide-over (440px) with validation + success toast.
- **Organisations (Super):** search + `[+ Create Organisation]`; org grid (e1 cards); create slide-over (520px); org detail tabs Overview/Users/Licenses/Billing.
- **Licenses:** summary cards + `[+ Buy Seats]`; licenses table; assign-seats slide-over.
- **Content (Super):** tabs Courses/Modules/Lessons/Quizzes/Scenarios/Glossary with filterable tables + create actions.
- **Control Library (Super):** amber warning alert ("changes re-score all future assessments"); tabs Frameworks/Controls/Plans; detail slide-overs (520px) with maturity model, mappings, risk weights, plan features.
- **Regulatory Watch (Super):** publish/edit slide-over (title/source/framework/impacted controls multi-select/summary/date) with live preview; updates table.
- **Payments (Super):** Razorpay LIVE/TEST pill; go-live checklist alert (warning tint); orders table (status pills, INR tabular-nums success); refund slide-over with audit logging.
- **Analytics:** metrics grid (Fraunces + sparklines) + funnel/revenue-trend/course-performance.
- **Audit Log (Super):** filter bar + immutable events table (mono When/Actor/Action code-style/Target/Meta popover); detail slide-over with formatted JSON + linked resources + provenance/hash. No edit/delete.

### 5.10 Academy / LMS
*Routes: `/academy`, `/academy/[moduleId]`, `/assignments`, `/certificates`, `/quiz`, `/scenarios`, `/glossary`.*

Learning as institutional credential; gamification deliberately muted (no stars/leaderboards). One Aurora thread browse → complete → claim.

- **Course cards:** e0, aurora-wash thumbnail + glyph, overline level, h3 title, body summary, meta chips (modules, EN·हिन्दी, certificate), aurora-ramp progress bar (if owned), 14px-padded sticky CTA footer (Start/Continue/price+Buy).
- **Module learn view (`/academy/[moduleId]`):** back link + Fraunces display-l title + framework teal chip + progress text/bar + "Next:" hint; lesson cards (e0, Markdown, aurora-teal code rails); **AI suggestion = provenance rail** (confidence ticks + mono citation + Watch/Dismiss); Previous / Mark Complete.
- **Quiz runner:** sticky progress header + dynamic timer (amber < 5min, red < 2min); option buttons with 2px aurora left-bar on select, success/danger after check; hint block = aurora rail; **result = e-inset well + Fraunces num-hero + pass/fail color + provenance line + missed-question review**.
- **Assignment runner:** brief + tasks cards; Geist Mono textarea + word counter; model answer = teal-tint left-rail card.
- **Scenario player:** situation card (`bg-surface-muted`); decision buttons → outcome badge (✓ success / ⚠ warning / ✗ danger) + feedback + Continue/Review.
- **Certificates gallery:** claimable cards + issued cards (🎓, issue date, **Geist Mono serial**, Download/Verify) — wax-seal "Verified … by GovernanceOps" provenance.
- **Glossary:** centered Fraunces hero + full-width search; 3-col term cards + reference tables (mono amounts, lakh/crore).

---

## 6. Phased Implementation Roadmap

Each phase ships green (build passes, surfaces remain usable) and is independently deployable. The token-first sequence means the de-template uplift lands immediately and every later phase inherits it.

### Phase 0 — Foundations *(tokens, type, motion — the de-template base)*
- Replace `globals.css` `@theme`/themes with the §3 block (legacy aliases keep old components compiling). Wire **Fraunces** (`@font-face`/next-font, `--font-display`); confirm Inter + Geist Mono.
- Add `tabular-nums` globally to figures; add `--aurora`, `--aurora-wash`, glass tokens, `--shadow-inset`, motion vars, `animate-shimmer`, `animate-settle`.
- Restyle `ui.tsx` atoms: Button hierarchy, Inputs (focus ring), Card e0/e1/inset, **status-pill DNA**, Tabs, Badge. Build the Sentinel scan-line mark + 5 governance glyphs.
- **Ships:** every existing screen retightens (10px radii, e1 shadows, indigo primary, Fraunces titles) with no layout changes. *Acceptance:* visual diff only; `prefers-reduced-motion` honored.

### Phase 1 — Shell & Navigation
- `WorkspaceShell`: aurora active-nav bar + animation; glass topbar + **provenance line**; **Tenant Context Bar** (consultant-gated) + aurora wipe.
- `CommandPalette` (aurora active row, quick-actions eyebrow, skeleton), `FrameworkSwitcher` (radio + aurora active), `QuickCreate` (primary), `NotificationBell` (badge/panel), profile menu. i18n keys (en/hi).

### Phase 2 — Dashboards
- `ReadinessGaugeHero`, `KPIConsoleRow`, `TenantContextBar` (reuse), `AIInsightsFeed`. Restyle `ReadinessRing`/`StatTrend`/`JourneyStepper`/`HeatMap`. Aurora Sweep + count-up. Action Center table (sticky thead, density toggle, bulk footer). Regulatory Watch alert.

### Phase 3 — Assessment & Governance
- Assessment list cards + empty states; collapsible `ControlCard`/`ItemRow`/`EvidenceRow`; `DetailSlideOver` (Details/Evidence/Activity/AI) with **AI-as-cited-counsel** block; wizard step progress + AI interview.
- Governance tabs restyle; new `ProvenanceLine`, `DataFlowDiagram`, `RiskHeatMapMatrix`, `DensityToggle`; Regulatory Watch feed (ack/snooze/dismiss).

### Phase 4 — Reports & Board
- Reports hub cards; Executive masthead + aurora gauge hero + control-state mix + scorecards + benchmark; Audit register (density, sticky thead); Board portal 2×2 + journey rail; PDF templates (Fraunces+mono masthead, scan-line, hash).

### Phase 5 — Consultant, Admin & Academy
- Consultant portfolio (KPI quartet, client grid) + cockpit (Readiness Seal, estimator, history) + context bar everywhere.
- Admin master layout + provenance topbar; restyle all 10 admin pages (tables, slide-overs, status pills, refund/library/regwatch flows, immutable audit log).
- Academy: course cards, module learn view + AI rail, quiz runner (e-inset result), assignment/scenario players, certificates (mono serials, wax-seal), glossary.

### Phase 6 — Polish
- Marketing & Auth full Aurora pass (hero snapshot card, sections, CTA band, footer, auth, legal). Motion audit (all signature transitions). Print stylesheets. Empty/loading/error sweep. Cross-theme QA (light/dark/contrast/corporate/calm). Performance (no CLS on gauge load, lazy charts, `React.memo`).

### Accessibility (WCAG 2.1 AA + Contrast Theme)
- **Contrast:** body ≥ 4.5:1, large text ≥ 3:1; status pills carry **dot + text + color** (never color alone); pill values AA on every tint; the repo's **AAA black/yellow contrast theme preserved untouched**.
- **Semantics:** landmarks (`<nav>`/`<main>`/`<article>`/`<aside>`), heading order, `<table>`/`<thead>`/`<th scope>`, `<dl>` for key-value, `role="img"+aria-label` on SVG charts, `role="progressbar"` + `aria-valuenow/min/max` on gauges/bars, `role="dialog" aria-modal` on slide-overs/palette, `role="log"` on chat, `role="status"/alert"` on toasts.
- **Keyboard:** skip-link preserved; visible `focus-visible` ring (2px `--ring`, 2px offset) on all interactives; ⌘K / Esc / ↑↓ / Enter; Tab order topbar → main → sidebar; heat-map cells focusable; touch targets ≥ 44px.
- **Motion:** every signature transition collapses to instant opacity under `prefers-reduced-motion`; gauges/sparklines render at final value.

### Bilingual (en / hi)
- All copy via `next-intl` (`useTranslations()`); en + hi namespaces for Nav, Workspace, Notifications, Dashboard, and each surface.
- **Devanagari typography:** Noto Sans Devanagari fallback for body (line-height **1.7**, tracking **0** — never negative, it breaks conjuncts); **Noto Serif Devanagari 600** for headings to preserve the editorial Fraunces voice in हिन्दी.
- **Numbers/dates:** Indian numbering (lakh/crore) via `toLocaleString('en-IN')`, INR currency formatting, DD MMM YYYY dates, explicit IST suffix, tabular-nums everywhere; `dir="auto"` where needed.
- QA Hindi line-length/wrapping in tables, KPI consoles, journey labels, and the tenant bar (longest-string truncation).

---

*GovernanceOps — Sentinel Aurora. The system of record that looks like one.*