# Sprint 31 — AI Operational Assist

> **Thesis:** the operational consoles (S25–S28) ship with **static** templates —
> the DPB breach notice, affected-principal notice, and DPR response templates
> are fixed boilerplate. Sprint 31 makes them **AI-drafted** and grounded in the
> actual record (this incident's data, this request's details), while keeping
> the platform's hard rule from Sprint 5: **AI is optional**. Every helper is
> schema-validated and **null-safe** — with no API key it falls back to the exact
> static template that ships today. Nothing is ever auto-sent; the human edits
> and approves every draft.

**Builds on:** `lib/ai` (`aiEnabled`, `llmJson(prompt, schema)` — validated JSON
or null), the S5 "hybrid + rule fallback" pattern, and the incident/DPR
workflows that already have the static templates this sprint upgrades.

---

## What it delivers

| Capability | Detail |
| ---------- | ------ |
| **AI breach notices** | "AI draft" on an incident generates a DPB notification + affected-principal notice grounded in the incident's type/severity/data-categories/affected-count — editable before recording. Falls back to the static template. |
| **AI DPR responses** | Suggests a response for a Data Principal Request from its type + details — editable before resolving. Falls back to the static per-type template. |
| **Severity suggestion** | On incident report, AI suggests a severity (low/med/high/critical) from the description — advisory only, the user confirms. |
| **Null-safe** | With no `OPENAI_API_KEY`, every helper returns the deterministic rule/template output. Identical UX, no errors. |

---

## Architecture

`src/lib/ai/operational.ts` — each function: build a grounded prompt → `llmJson`
with a Zod schema → on null (no key / invalid), return the **rule/template
fallback**. Pure fallback helpers are exported + unit-tested (the AI path needs a
key; the fallback path is deterministic and is what CI verifies).

- `draftBreachNotice(incident, audience: "board" | "principals")` → `{ text }`
- `suggestIncidentSeverity(description)` → `{ severity, rationale }`
- `draftDsrResponse(type, details)` → `{ text }`

API routes call these server-side and return the draft to the client to edit;
**no auto-send, no auto-state-change** — the existing record/resolve actions
(S25/S26) still require an explicit human click.

---

## Phases & tasks

### P0 — AI lib

**S31-1 — `lib/ai/operational.ts` + schemas + tests.**
The three helpers above, each AI-backed via `llmJson` with a deterministic
rule/template fallback (reusing the current static templates as the fallback
body). Zod schemas for each. Vitest tests assert the **fallback** output (no key)
is correct + stable, mirroring the S5 "without key" discipline.

### P1 — Wire into workflows

**S31-2 — AI-draft endpoints + workflow buttons.**
`POST /api/incident/[id]/ai-draft` (board|principals) and
`POST /api/dpr-manage/[id]/ai-draft`, Admin-gated, returning a draft. Add an
"AI draft" action to the incident + DPR workflow panels that fills the note/
template textarea with the returned draft (user edits, then records/resolves as
today). Incident report form gets an optional AI severity hint.

### P2 — Verify

**S31-3 — Verify (with & without key).**
`format` · `ci` · `build` · `e2e` green. Unit tests cover the no-key fallback.
New e2e: the incident/DPR "AI draft" button fills the textarea (in CI, no key →
returns the template draft); record/resolve still works. en/hi parity.

---

## Sequencing

```
S31-1 ─► S31-2 ─► S31-3 (verify)
```

## Open decisions (flag before build)

1. **Scope** — breach notices + DPR responses + severity hint (default) vs also
   AI consent/DPA posture summaries. Default: the three drafting helpers.
2. **Human-in-the-loop** — AI only ever **drafts into an editable field**; the
   record/notify/resolve actions stay explicit human clicks (default, matches
   DPDP accountability). Confirm — no auto-send.
3. **Higher-value alternative** — after 8 feature sprints, a **hardening pass**
   (connector auto-status-flip, token encryption, inline Control Ownership
   editor, integration tests for the new aggregators) may beat adding AI surface.
   Flagging so you can redirect Sprint 31 to hardening if preferred.

_Status: planning artifact only. No implementation has started — build kicks off
on explicit go-ahead._
