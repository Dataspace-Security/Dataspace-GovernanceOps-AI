# DPDP Academy — Visual Redesign Spec ("Udemy-clean, professional")

> Status: **proposal for review.** Nothing is coded yet. Review the choices
> below (especially §2 colour + §3 type), tell me what to change, and I'll
> implement against the existing token system in `src/app/globals.css`.

---

## 1. Goals & principles

The current UI reads "dull" because it leans on flat slate-grey cards, thin
borders, uniform weights and little hierarchy. The redesign keeps the same
information architecture but adopts the qualities that make Udemy feel clean
and trustworthy:

1. **Strong typographic hierarchy** — big, tight, bold headings vs. calm body text.
2. **Generous whitespace** — fewer borders, more breathing room; let spacing do the grouping.
3. **Content-first cards** — thumbnails, ratings, badges, clear price/CTA.
4. **One confident accent colour** used sparingly for actions, not everywhere.
5. **Soft elevation over hard borders** — subtle shadows + hover lift.
6. **Professional, not playful** — restrained palette, crisp corners, no gradient soup.

Design keywords: **crisp · confident · spacious · credible.**

> All of this is applied through the existing CSS-variable token system, so the
> 5 themes and 4 layouts keep working — we're refining tokens + components, not
> rebuilding the architecture.

---

## 2. Colour

Udemy's signature is a **violet primary on near-black ink over white**, with a
warm gold for ratings and a few greys. I'm proposing a slightly more corporate
violet (this is compliance training, not consumer ed) but the Udemy feel.

### Proposed light theme (the new default) — tokens in `globals.css`

| Token | Now | **Proposed** | Role |
| --- | --- | --- | --- |
| `--background` | `#f8fafc` | `#ffffff` | page base = pure white |
| `--surface-muted` (new) | — | `#f7f9fa` | alternating section bg |
| `--foreground` | `#0f172a` | `#1c1d1f` | ink (near-black, Udemy) |
| `--muted-foreground` | `#64748b` | `#6a6f73` | secondary text |
| `--card` | `#ffffff` | `#ffffff` | card surface |
| `--border` | `#e2e8f0` | `#d1d7dc` | hairline borders |
| `--primary` | `#4f46e5` | `#5624d0` | violet primary (CTAs, links) |
| `--primary-hover` (new) | — | `#401b9c` | button hover |
| `--primary-foreground` | `#fff` | `#ffffff` | text on primary |
| `--accent` | `#e0e7ff` | `#f3eefc` | tint chips/highlights |
| `--accent-foreground` | `#3730a3` | `#5624d0` | text on accent |
| `--rating` (new) | — | `#b4690e` | star/rating gold |
| `--badge-bestseller` (new) | — | `#eceb98` | "Popular/Bestseller" pill bg |
| `--success` | `#16a34a` | `#1e7e34` | pass / compliant |
| `--warning` | `#d97706` | `#b4690e` | risky / preview |
| `--danger` | `#dc2626` | `#c0392b` | wrong / destructive |
| `--ring` | `#6366f1` | `#5624d0` | focus ring |

> **Decision for you:** keep this corporate-violet `#5624d0`, or go truer to
> Udemy's brighter `#A435F0`, or stay in the current indigo family? My
> recommendation: `#5624d0` — credible for a compliance audience, still violet.

### Other themes
- **dark** — refresh to a neutral near-black (`#1c1d1f` surfaces, `#f7f9fa` ink) with the same violet; less "blue slate", more Udemy-dark.
- **corporate / calm / contrast** — keep as alternates, re-tuned to the new neutrals so switching feels consistent. (High-contrast stays WCAG-AAA.)

### Elevation (new shadow tokens)
```
--shadow-sm:  0 1px 2px rgba(20,23,28,.06);
--shadow-md:  0 2px 8px  rgba(20,23,28,.08);
--shadow-lg:  0 8px 24px rgba(20,23,28,.12);   /* hover lift / sticky cards */
```
Cards use a hairline border at rest and lift to `--shadow-lg` on hover.

---

## 3. Typography

Udemy uses a bespoke "Udemy Sans"; the closest free, professional match is
**Inter** (or keep **Geist**, which is also clean). Proposal: switch body +
headings to **Inter** for that familiar, neutral, screen-optimised feel;
keep Geist Mono for code/serials.

### Type scale (desktop)
| Token / use | Size / line-height / weight | Notes |
| --- | --- | --- |
| Display (hero h1) | 56 / 1.1 / 800 | tight tracking `-0.02em` |
| H1 (page title) | 36 / 1.15 / 700 | |
| H2 (section) | 28 / 1.2 / 700 | |
| H3 (card/sub) | 20 / 1.3 / 700 | |
| Body-lg (lead) | 19 / 1.6 / 400 | hero subtext, intros |
| Body | 16 / 1.6 / 400 | default |
| Small | 14 / 1.5 / 400 | meta, captions |
| Overline | 12 / 1.4 / 700, uppercase, `+0.06em` | eyebrows/badges |

Headings drop ~10–20% on mobile. Body never below 14px. Max readable measure
~70ch for prose (lessons, legal).

---

## 4. Shape, spacing, density

- **Radius:** buttons & inputs `8px`; cards `12px`; pills/badges `full`. (Udemy
  is squarer at 4px — I went a touch rounder for a modern, less "boxy" feel.
  Say the word if you want true 4px.)
- **Spacing scale:** 4 · 8 · 12 · 16 · 24 · 32 · 48 · 64 · 96.
- **Container:** max-width **1280px**, 24px gutters (Udemy ≈1340). The existing
  `layout-container` + the 4 layout modes keep driving width/columns.
- **Section rhythm:** 80–96px vertical padding on marketing; 48–64px in-app.
- **Borders:** use sparingly — prefer whitespace + shadow to divide content.

---

## 5. Core components (anatomy)

### Buttons (`components/ui.tsx` → extend)
Add **sizes** (sm/md/lg) and tighten variants:
- **Primary** — solid violet, white text, bold, `--shadow-sm`, hover `--primary-hover` + slight lift. Rectangular-ish (8px).
- **Secondary** — white bg, `1.5px` violet border, violet text (Udemy's signature outline button).
- **Ghost** — transparent, ink text, hover `--surface-muted`.
- **Destructive** — danger bg.
- Large CTAs are full-width on mobile; min height 44px (a11y).

### Course card (the hero of the catalogue) — **new component**
```
┌─────────────────────────────┐
│  [ 16:9 thumbnail / gradient ]   ← module icon or course art
├─────────────────────────────┤
│  Course title (700, 2-line clamp)
│  DPDP Academy · Practitioner       ← provider/level, muted sm
│  ★ 4.8  (1,240)   ⟵ gold rating + bold score + count
│  🟡 Popular   8 modules · 4–6h     ← badges + meta
│  ₹4,999   ̶₹̶7̶,̶9̶9̶9̶                  ← bold price (+ optional strike)
└─────────────────────────────┘
```
Hairline border, hover → `--shadow-lg` + border darkens. Thumbnail uses a
tasteful violet→indigo gradient with the module emoji/icon when there's no art.

### Other components to standardise
- **Inputs** — 44px tall, `1.5px` border, violet focus ring, clear labels.
- **Search field** — pill, leading magnifier icon, in the navbar (marketing).
- **Badges/pills** — Popular (gold-green), Free preview (violet tint), New, role tags.
- **Rating stars** — gold, half-star support, with numeric score.
- **Progress bar** — slimmer (6px), rounded, violet fill, % label.
- **Tabs** — underline-style (Udemy course page), violet active underline.
- **Accordion** — for curriculum + FAQ: chevron, divider rows, expand animation.
- **Stat tile** — big number + label, used on dashboards.
- **Avatar / initials** — for nav account + instructor.

---

## 6. Page-by-page redesign

### 6.1 Global navigation (marketing)
Sticky, white, `--shadow-sm` on scroll.
```
[◆ DPDP Academy]   [ 🔎 Search courses…              ]   Pricing  Business  | EN/हि 🌓 | Log in  [Sign up]
```
- Prominent rounded **search** (placeholder for now; wired later).
- "Business" entry point for B2B. Compact account menu (avatar) when logged in.
- Mobile: logo + hamburger; search collapses into a full-width row.

### 6.2 Landing / hero
Udemy-style **split hero**: punchy copy left, visual right.
```
┌───────────────────────────── hero (surface white) ─────────────────────────┐
│  Overline: DPDP ACT, 2023 · INDIA                                           │
│  H1: Master India's data-protection law — with confidence                   │
│  Lead: Reference-grade lessons, quizzes, scenarios & certificates…          │
│  [ Browse courses ]  [ Start free preview ]                                 │
│  ✓ 8 modules  ✓ EN + हिन्दी  ✓ Verifiable certificate                        │   ← trust ticks
│                                                  [ illustration / course art ]│
└─────────────────────────────────────────────────────────────────────────────┘
  ── trust bar: "Built for teams that must comply · penalties up to ₹250 cr" ──
```
Then: **Featured course card** → Why DPDP (stat band) → Features (icon grid,
lighter) → How it works (3 steps) → Testimonials (quote cards) → FAQ (accordion)
→ CTA band (violet, full-width) → Footer.

### 6.3 Pricing / catalogue
Switch from text-list cards to the **course-card grid** (§5). Keep the B2C card
+ the B2B "Teams" card, but as polished pricing panels: the recommended plan
gets a violet ring + "Most popular" pill. Feature checklists with violet ticks.

### 6.4 Course detail (new emphasis) — `/learn/[course]` style
Adopt Udemy's **two-column course landing**:
- Left: title, rating, "what you'll learn" grid, **curriculum accordion**
  (modules → lessons with durations + free-preview tags), description.
- Right: **sticky purchase card** (thumbnail, price, Buy/Enroll, "includes:
  8 modules · quizzes · certificate · EN/हि").
- (Our app currently jumps straight into a module; I'll add this as the course
  overview the catalogue links to.)

### 6.5 Learner dashboard
"**My learning**" header → grid of enrolled course cards with **progress ring/bar**,
"Continue" CTA on the in-progress one, then stat tiles (courses, avg progress,
certificates), then a "Recommended / catalogue" row.

### 6.6 Lesson player (the big one) — `/learn/[moduleId]`
Move from the current single-column stepper to a **course-player layout**:
```
┌──────────────────────────── top bar: course title · progress 42% ───────────┐
│ ┌── content (reading pane) ───────────────┐  ┌── curriculum sidebar ──────┐ │
│ │  Module / lesson title                  │  │ ▸ M1 Introduction  ✓ ✓ ○  │ │
│ │  ──────────────────────────────         │  │ ▾ M4 Rights                │ │
│ │  Markdown lesson body (max 70ch)        │  │    ✓ The four rights       │ │
│ │  [ Key points callout ]                 │  │    ○ Access & correction   │ │
│ │  [ Example callout ]                     │  │    ○ Grievance & duties    │ │
│ │  ‹ Prev   ●●○○   Mark complete ›         │  │ ▸ M5 Obligations           │ │
│ └─────────────────────────────────────────┘  └────────────────────────────┘ │
└──────────────────────────────────────────────────────────────────────────────┘
```
- Persistent **curriculum sidebar** with per-lesson completion ticks (collapsible on mobile → bottom sheet / drawer).
- Reading pane with refined typographic lesson styling, sticky lesson header,
  nicer **callouts** for Key points (violet-tint) and Example (left-border card).
- Cleaner stepper controls; quiz CTA promoted at module end.

### 6.7 Quiz & scenarios
- Quiz: card-centred, big question type, option rows as selectable tiles
  (hover + checked states), result screen with a **score ring** (violet/green/red),
  review accordion. Same logic, far nicer skin.
- Scenario: "situation" as a readable brief card, choices as tiles, verdict as a
  coloured result banner (compliant/risky/wrong).

### 6.8 Glossary, certificates, account, admin
- **Glossary** — search bar hero + term cards in a tidy grid; reference tables styled as clean striped tables.
- **Certificates** — certificate cards with a mini-preview thumbnail, download + verify; claim card highlighted.
- **Account** — sectioned settings cards with better inputs and the appearance/theme picker as swatch chips.
- **Admin** — keep the sidebar shell but apply the new tables, buttons, stat tiles, and spacing so it reads as a clean console (lower priority than the public/learner surface).

---

## 7. Iconography & imagery
- **Icons:** adopt a single line-icon set (**lucide-react**) instead of emoji in
  chrome (emoji stay only inside authored content where intentional). Consistent
  1.5px stroke.
- **Course/module art:** generated **gradient thumbnails** (violet→indigo) with
  the module glyph — no stock-photo dependency, looks deliberate.
- **Illustration:** one tasteful hero illustration/SVG (abstract "data/shield").

---

## 8. Motion
- Hover: 150ms ease — card lift, button shade, link underline.
- Page/section reveals: subtle fade-up (respecting `prefers-reduced-motion`, already wired).
- Accordions/drawers: 200ms height/transform.
- No bouncy/whimsical motion — keep it composed.

---

## 9. Accessibility (kept intact)
- Contrast: ink `#1c1d1f` on white ≈ 16:1; violet `#5624d0` on white ≈ 7:1 (AA for text, AAA large). Rating gold used with text, not as sole signal.
- Focus-visible ring on everything (already global); 44px targets; ARIA on tabs/accordions/sidebar.

---

## 10. Proposed implementation plan (after you approve)

1. **Tokens & primitives** — rewrite `globals.css` light theme + new tokens (shadows, surface-muted, rating, badges); add Inter; retune dark/others. Extend `ui.tsx` (Button sizes/variants, Card, Badge, Input, Stars, Stat, Tabs, Accordion). Add `lucide-react`.
2. **Marketing** — navbar (search + account menu), hero, pricing/catalogue cards, landing sections, footer.
3. **Course card + course detail page** — the reusable card + the new course overview layout.
4. **Lesson player** — curriculum sidebar + reading pane + callouts.
5. **Quiz / scenario / dashboard / glossary / certificates / account** — reskin.
6. **Admin** — apply primitives.
7. **Polish & verify** — responsive pass, a11y check, lint/typecheck/tests/build, screenshots.

Each step keeps the app green (lint · typecheck · tests · build) and the
existing 5-theme / 4-layout / EN-हि systems intact.

---

## 11. Decisions I need from you
1. **Primary colour:** `#5624d0` corporate-violet (my pick) · brighter Udemy `#A435F0` · keep indigo `#4f46e5`?
2. **Font:** switch to **Inter** · keep **Geist**?
3. **Corner style:** modern 8/12px (my pick) · true-Udemy squarer 4px?
4. **Scope/priority:** redesign everything, or start with **marketing + learner app** and treat **admin** as a later pass?
5. **Icons:** OK to add **lucide-react** and replace emoji in the chrome?
6. Anything that should look *different* from Udemy (brand personality, more "enterprise/compliance" tone)?
```
```
