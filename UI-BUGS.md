# UI Bug List — post-redesign audit

> Found by walking the app in the preview (desktop 1280 + mobile 375, logged in
> as `learner@dpdp.test`), inspecting computed styles and the browser console.
> Severity: 🔴 high (clearly visible / broken) · 🟠 medium · 🟢 low / polish.
>
> ## ✅ STATUS: all fixed (verified in preview) — 2026-06-06
> - **#1 / #5 link colours** — `a {color:inherit}` moved into `@layer base`; verified
>   "Browse courses" = white, "Start free preview" / "View course" = violet.
> - **#2 quiz/scenario width** — layout helpers moved into `@layer components`;
>   verified quiz reading column is now 672px (was full-width).
> - **#3 console script error** — removed the bootstrap `<script>` entirely; theme
>   is now read from a **cookie** server-side and set on `<html>` during SSR
>   (no flash, no warning). Verified zero inline app scripts in the HTML.
> - **#4 switcher emoji** — replaced 🎨 with the lucide `Palette` icon + restyled panel.
> - **#6 spacing** — hero mobile padding reduced (`py-12 sm:py-16 lg:py-24`).
>
> Gate after fixes: format · lint · typecheck · 31 tests · build all green.
> Details of each issue (root cause + fix) below.

---

## 🔴 1. Primary & link buttons show dark text on violet (should be white)

**Symptom:** Every button rendered as a link (`<Button href>` → `<a>`) and every
coloured text-link shows ink-dark text (`#1c1d1f`) instead of its intended
colour. Verified via computed style: the hero **"Browse courses"** button is
`color: rgb(28,29,31)` on `rgb(86,36,208)`.

**Where it shows:** hero "Browse courses", dashboard "Continue" / "Open",
"View course →", course-card CTAs, nav **active** link (should be violet),
footer/links, and `secondary` buttons (should be violet text).
`<button>` elements are **not** affected (e.g. "Buy this course", "Check answer",
"Save profile" are correctly white) — which is the tell.

**Root cause:** `globals.css` has an **unlayered** rule `a { color: inherit; }`.
In Tailwind v4, utilities live in `@layer utilities`; **unlayered CSS beats any
layered rule regardless of specificity**, so `a {color:inherit}` overrides
`text-primary-foreground` / `text-primary` on every `<a>`.

**Fix:** wrap it in the base layer → `@layer base { a { color: inherit; } }`.

---

## 🔴 2. Quiz / scenario reading column is full-width

**Symptom:** The quiz card and options stretch the full container (~1280px)
instead of the intended `max-w-2xl` (~672px) reading width.

**Root cause:** same class — `.layout-container { max-width: var(--content-max) }`
is **unlayered** in `globals.css`, so it overrides the Tailwind `max-w-2xl`
utility on `<div class="layout-container max-w-2xl">`.

**Fix:** move the layout helpers (`.layout-container`, `.layout-grid`,
`.section-pad`, `.card-hover`, `.thumb-gradient`, `.skip-link`, `.markdown`)
into `@layer components` so utilities can override them. (Same root family as #1.)

---

## 🟠 3. Console error spam: "Encountered a script tag while rendering React component"

**Symptom:** 8× React error in the console (preview flags "2 Issues") from the
no-flash `<AppearanceScript>` `<script>` rendered inside `<head>` in the locale
layout. The script **does** run in the initial SSR HTML (so theming works), but
React warns on every client render.

**Fix:** inject the no-flash script without putting a `<script>` element in the
React render tree (e.g. write it in the root `<head>` via a non-React string, or
accept the warning). Functional impact: none; console hygiene only.

---

## 🟢 4. Floating theme/layout switcher still uses an emoji (🎨)

The redesign replaced emoji with lucide icons in the chrome, but the floating
appearance switcher button (bottom-right) and its panel weren't updated — still
emoji + pre-redesign styling. Swap to a lucide icon (e.g. `Palette` /
`SlidersHorizontal`) and restyle the panel with the new tokens.

---

## 🟢 5. Secondary buttons lose their violet text

Specific instance of #1: `Button variant="secondary"` (white bg, violet border)
renders **dark** text instead of violet when it's a link (e.g. hero
"Start free preview", pricing "Create a company account"). Fixed automatically by #1.

---

## 🟢 6. Minor spacing

- Hero trust-ticks wrap onto an uneven second row on mobile (cosmetic).
- Logged-out hero has a tall gap between navbar and eyebrow on mobile (the
  `py-16` reads as slightly too much with the empty right column collapsed).

---

## Not yet visually inspected (but affected by #1/#2)
Scenario player, glossary, certificates, account data-rights, and all `/admin/*`
pages share the same primitives, so the link-colour (#1) and any
`layout-container + max-w-*` (#2) issues apply there too. Worth a second pass
after the root fixes land.

---

### Suggested fix order
1. #1 + #2 — one `globals.css` change (wrap rules in `@layer base`/`components`).
   This single edit resolves the most visible problems app-wide.
2. #3 — script warning.
3. #4 — switcher icon/restyle.
4. Re-screenshot all pages to confirm + catch anything the root fixes reveal.
