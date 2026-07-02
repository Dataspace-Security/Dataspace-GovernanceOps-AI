# New Paid Course — "DPDP AI Checklist Implementation" (Workflow / Spec)

> Status: **BUILT & VERIFIED** (2026-06-06) — live, hybrid path confirmed against OpenAI.
> Locked decisions: **price ₹1,999** · **completion = framing lessons done + a
> plan generated + all high-priority items done** · **hybrid** (rule engine +
> LLM, with rule-only fallback) · **LLM provider = OpenAI** (`OPENAI_API_KEY`).
> The AI layer is written **provider-agnostic** behind a small adapter, so the
> provider can be swapped later without touching the rest.

A third, **paid** course that is *practical*: the learner enters their company
profile and gets a **personalised DPDP implementation checklist** (a "readiness
plan") they can work through, track, and export — "implementation for your
company." Generation is **hybrid**: a deterministic rule engine guarantees the
right obligations, and an **LLM (OpenAI)** personalises and sequences them.

---

## 1. Course shape
Unlike the lesson-heavy courses, this one is **tool-centred**, with short framing
lessons around the generator:

1. **How this works & scoping your organisation** (lesson)
2. **Build your company profile** (the form — the tool)
3. **Generate & review your checklist** (the generator output)
4. **Work the plan** (themed tracker, 90-day phasing)
5. **Export & maintain** (PDF readiness plan + review cadence)

The deliverable is the learner's own **DPDP Readiness Plan**.

---

## 2. The hybrid generator (core idea)
```
Company profile ──▶ [1] RULE ENGINE ──▶ applicable obligations (mandatory coverage)
                          │                     │
                          ▼                     ▼
                    [2] OpenAI (grounded in the 44-section content + the rule items)
                          │  personalises wording, prioritises, phases (Phase 1/2/3),
                          │  adds company-specific notes, drafts starter artefacts
                          ▼
                    Validated JSON checklist ──▶ saved plan + items ──▶ tracker + PDF
```
- **[1] Rule engine = source of truth for *which* obligations apply.** Pure
  function of the answers (e.g. *processes children → add s.9 items*; *uses
  vendors → s.8(2) DPA items*; *SDF → s.10 DPO/audit/DPIA*; *cross-border →
  s.16*; *marketing → separate-consent items*; always: notice, consent,
  security, retention, rights, breach plan). Deterministic, free, auditable.
- **[2] OpenAI = personalisation layer.** Given the profile + the selected items
  + grounding from our **existing 44-section content**, it: rewrites items in the
  company's voice, **prioritises & sequences** into a 90-day plan, flags
  company-specific risks, and can draft **starter artefacts** (privacy-notice
  skeleton, RoPA seed). Output is **constrained to a JSON schema** (OpenAI
  structured outputs / `response_format`) and validated server-side.
- **Provider-agnostic:** the call sits behind a tiny `llm` adapter
  (`src/lib/checklist/ai.ts`), so OpenAI today, another provider later, with no
  changes to the rule engine, APIs or UI.
- **Guardrails:** the rule engine guarantees mandatory items can't be dropped;
  the LLM only enriches. **Grounded** in our section text so penalties/sections
  aren't hallucinated. **Fallback:** no API key / AI error → ship the pure
  rule-based plan (the course still fully works, like our email/payments fallbacks).

---

## 3. Data model (new)
- `CompanyProfile { id, userId, companyName, industry, market(B2C|B2B|both), dataTypes[] (health/financial/children/biometric/contact…), volumeBand, usesProcessors, crossBorder, doesMarketing, processesEmployees, likelySDF, notes, createdAt }`
- `ChecklistPlan { id, userId, companyProfileId, courseId, mode(rule|hybrid), summary, generatedAt }`
- `ChecklistItem { id, planId, theme, title, detail, sections[] (e.g. "s.8(5)"), priority(high|med|low), phase(1|2|3), status(todo|doing|done), aiGenerated, order }`

One current plan per profile; **regenerate** creates a fresh plan. Progress = % of
items done (weight high-priority more).

---

## 4. APIs
- `POST /api/checklist/profile` — save/update the company profile.
- `POST /api/checklist/generate` — rule-select → (if `OPENAI_API_KEY` set) OpenAI enrich → validate → persist plan+items. Rate-limited; entitlement-gated.
- `PATCH /api/checklist/item` — toggle item status (tracker).
- `GET /api/checklist/[planId]/pdf` — export the "DPDP Readiness Plan" PDF (pdf-lib, like invoices/certificates).

---

## 5. UI flow (gated to this course's entitlement)
1. **Profile form** — ~10 questions (multi-step), with a clear "we minimise & you can delete this" note.
2. **Generating…** state → **results**.
3. **Checklist view** — grouped by **theme** and **phase**, progress bar, toggle each item, links from each item to the relevant **lesson/section**, **Regenerate**, **Export PDF**.
4. Saved to the account; profile + plan are **exportable/deletable** (the tool practises DPDP on the learner's own data).

---

## 6. Pricing / catalogue
- Add to `src/lib/catalog.ts` as a **third paid course** (entitlement-gated like the flagship).
- Price: **₹1,999** (entry price; upsell from the free course). _(locked)_
- Appears on `/pricing`, `/learn` catalogue, dashboard; **Buy** via the existing Razorpay flow (so it also exercises payments when keys are in).

---

## 7. Completion / certificate _(locked)_
Certificate when **(a)** the framing lessons are done, **(b)** a plan has been
generated, and **(c)** all **high-priority** items are marked done — i.e. the
learner has actually produced and worked their readiness plan.

---

## 8. What I need from you
- ✅ **Price** — ₹1,999 _(locked, §6)_
- ✅ **Completion rule** — lessons + plan + high-priority done _(locked, §7)_
- ⏳ **`OPENAI_API_KEY`** (for the OpenAI enrichment layer). Without it, the course
  still ships and generates **rule-based** plans; the AI personalisation lights up
  automatically when the key is added to `.env`. Optional: `OPENAI_MODEL`
  (defaults to a cost-efficient model, e.g. `gpt-4o-mini`).

Only the key is outstanding — and the course works (rule-based) without it.

## 9. DPDP & cost guardrails (built in)
- Send OpenAI the **structured profile + rule items only** — not raw sensitive PII.
- **"Awareness, not legal advice"** disclaimer on the plan + PDF.
- Cache the plan; **regenerate is explicit** (cost control); cap output tokens; JSON-schema-validated; prompt-injection-safe (own input, constrained output).
- Company data is the learner's own → **export/delete** supported (ties into existing data-rights).

---

## 10. Build phases (the workflow — once approved)
1. **Schema** — `CompanyProfile`, `ChecklistPlan`, `ChecklistItem`; `db push`.
2. **Rule engine + item library** — `src/lib/checklist/rules.ts` (answers → obligations, each section-mapped). Pure, unit-tested.
3. **AI layer** — `src/lib/checklist/ai.ts` (provider-agnostic OpenAI call, grounded, JSON-schema output, graceful fallback to rule-only).
4. **APIs** — profile, generate, item-toggle, PDF.
5. **Course + catalogue** — add the paid course (lessons + the tool), seed it, pricing/learn integration.
6. **UI** — profile form → generating → tracker → export; account export/delete hook.
7. **Verify** — unit tests (rules), end-to-end with/without API key, lint·typecheck·tests·build, screenshots.

Price and completion are locked. Drop the **`OPENAI_API_KEY`** in `.env` (or say
"build it now" and I'll ship the rule-based course first, with the AI layer
lighting up the moment the key lands) and I'll build it in the order above.
