# Implementation Backlog — Jira Ticket Reference

> Generated from full-stack feature audit (4 roles × 40+ pages × 93 API routes).
> Each section below maps to one or more Jira tickets. Copy a section → paste into Jira → set priority.

---

## P0 — CRITICAL (Frontend-Breaking)

### [P0-1] Build 4 missing admin sub-pages

4 sidebar links in Admin → 404. Need page.tsx + data-fetching components.

| Jira Summary | Route | Notes |
|---|---|---|
| Build Admin Analytics page | `/en/admin/analytics` | Framework usage metrics, org activity trends |
| Build Admin Payments page | `/en/admin/payments` | Transaction list, Razorpay order lookup |
| Build Admin Content page | `/en/admin/content` | CMS entry point — list + CRUD for courses/modules/lessons |
| Build Admin Licenses page | `/en/admin/licenses` | License inventory, expiry tracking |

**Depends on:** P0-2 (content API routes)

---

### [P0-2] Create 7 missing content management API routes

`src/lib/contentClient.ts` calls these endpoints but they return 404.

| Method | Route | Entity |
|---|---|---|
| POST | `/api/admin/content/course` | Create course |
| PATCH | `/api/admin/content/course` | Update course |
| DELETE | `/api/admin/content/course` | Delete course |
| POST | `/api/admin/content/module` | Create module |
| POST | `/api/admin/content/lesson` | Create lesson |
| POST | `/api/admin/content/quiz` | Create quiz |
| POST | `/api/admin/content/question` | Create question |
| POST | `/api/admin/content/scenario` | Create scenario |
| POST | `/api/admin/content/term` | Create glossary term |

Each needs: Prisma schema model (if not exists), route handler with auth + Zod validation + audit log.

---

### [P0-3] Add missing ISO collection routes

ISO sub-pages have `[id]` PATCH/DELETE handlers but no way to **create or list** records.

| Route | Required Methods | Affected Pages |
|---|---|---|
| `/api/iso/controls` | GET, POST, PATCH, DELETE | ISO Controls console |
| `/api/iso/risks` | GET, POST | ISO Risk Register |
| `/api/iso/objectives` | GET, POST | ISO Objectives |
| `/api/iso/obligations` | GET, POST | ISO Obligations |
| `/api/iso/vulnerabilities` | GET, POST | ISO Vulnerability Register |

**Depends on:** Prisma models for each entity (if not already in schema).

---

## P1 — HIGH (Functional but Incomplete)

### [P1-1] Add GET handlers to 14 write-only ISO routes

These routes accept POST (create) but have no GET (list). List pages get 405.

| Route | Current | Needed |
|---|---|---|
| `/api/iso/audits` | POST only | + GET |
| `/api/iso/context` | POST only | + GET |
| `/api/iso/legal` | POST only | + GET |
| `/api/iso/improvements` | POST only | + GET |
| `/api/iso/continuity` | POST only | + GET |
| `/api/iso/competence` | POST only | + GET |
| `/api/iso/suppliers` | POST only | + GET |
| `/api/iso/access-reviews` | POST only | + GET |
| `/api/iso/changes` | POST only | + GET |
| `/api/iso/awareness` | POST only | + GET |

---

### [P1-2] Add GET handlers to 4 write-only SEBI routes

| Route | Current | Needed |
|---|---|---|
| `/api/sebi/obligations` | POST only | + GET |
| `/api/sebi/exceptions` | POST only | + GET |
| `/api/sebi/cyber-audit` | POST only | + GET |
| `/api/sebi/vapt` | POST only | + GET |

---

### [P1-3] Add assessment DELETE endpoint

- **Current:** No `DELETE /api/compliance/assessment/[id]`
- **Needed:** Soft-delete or hard-delete with cascade to assessment items + evidence
- **UI:** Add "Delete assessment" button on assessment detail page with confirmation dialog

---

### [P1-4] Wire Razorpay checkout widget + build subscription management UI

| Task | Details |
|---|---|
| Client-side Razorpay checkout | Import `RazorpayCheckout`, open on Buy/Trial click from `/en/frameworks` |
| Subscription management page | `/en/billing` — show current plan, usage, upgrade/downgrade, cancel |
| Invoice/receipt UI | List past payments, download receipts |
| Webhook testing | Verify `/api/billing/webhook` handles all Razorpay events |

**Current state:** Backend webhook + plan activation exist. Frontend checkout widget is never invoked (`shortUrl` always null).

---

### [P1-5] Add team invitation emails

- **Current:** `GroupOnboard.tsx:155` — comment says "No email is sent — the brand hands these to the franchise out-of-band."
- **Needed:** Trigger Resend email when admin invites a team member
- **Templates:** Invitation email with accept link, welcome email on first login

---

### [P1-6] Add persistent framework preference

- **Current:** Active framework derived from URL path only
- **Needed:** User-level default framework setting in DB (`User.preferredFramework`)
- **UI:** Framework quick-switch dropdown in workspace header

---

### [P1-7] Fix `/api/compliance/dpia` — add list/get endpoint

- **Current:** POST only (create DPIA)
- **Needed:** GET handler to list DPIAs for the org

---

## P2 — MEDIUM (Feature Completeness)

### [P2-1] Build notification email templates

| Template | Trigger |
|---|---|
| Welcome email | After email verification |
| Password reset | On "forgot password" request |
| Assessment complete | When assessment is finalized |
| Action plan accepted | When a remediation item is accepted |
| Approval required | When item enters approval queue |
| Regulatory update | When new regulator update impacts org's controls |
| Team invite | When admin adds a team member |

---

### [P2-2] Build notification persistence + real-time

| Task | Details |
|---|---|
| Read/unread tracking | Store per-user read state; `unread` should not always equal `items.length` |
| Real-time updates | WebSocket or polling for live notification bell |
| Notification preferences | Let users opt in/out per notification type |

---

### [P2-3] Build standalone evidence library/gallery

- **Current:** Evidence only visible inline within assessment checklist
- **Needed:** `/en/governance/evidence` page with grouped evidence gallery, search, filter by control/framework/date
- **Bulk ops:** Bulk upload, bulk verify/reject

---

### [P2-4] Add assessment versioning

- Snapshot assessment state before edits
- Ability to compare versions
- Restore to previous version

---

### [P2-5] Add assessment DELETE for profiles

- `DELETE /api/compliance/profile/[id]` (currently only evidence can be deleted)
- Cascade delete assessment + all items + evidence

---

## P3 — LOW (Polish / Cleanup)

### [P3-1] Extract shared admin guard helper

4 route files define local `requireAdminOrg()` instead of importing from a shared module.

**Files to fix:**
- `src/app/api/data-stores/route.ts`
- `src/app/api/personnel/route.ts`
- `src/app/api/governance/breach/route.ts`
- `src/app/api/governance/sdf/route.ts`

**Action:** Create `src/lib/compliance/adminOrg.ts`, export `requireAdminOrg`, update all 4 files to import.

---

### [P3-2] Remove dead code

| File | Issue |
|---|---|
| `src/components/PagePlaceholder.tsx` | Never imported — dead component |
| `src/lib/compliance/registers.ts` | No imports found — dead module |

---

### [P3-3] Fix email error handling

All email sends use `.catch(() => null)` or `.catch(console.error)`. Failures are silently swallowed.

**Action:** Add retry logic (exponential backoff, 3 attempts), log failures to audit log, alert on persistent failure.

---

### [P3-4] Document intentional auth patterns

| Route | Current | Action |
|---|---|---|
| `/api/frameworks` | Uses `requireUser()` without org gate | Document as intentional (global lookup data) |
| `/api/compliance/dpia` | Uses `requireUser()` + inline org check | Document as intentional (different pattern) |

---

### [P3-5] Sync COMPLIANCE-TASKS.md with reality

Task doc references files that don't exist (`src/lib/compliance/rules.ts`, `score.ts`, `risk.ts`, `ai.ts`). Actual implementation uses `src/lib/assessment/` + `engine.ts`. Update or archive the task doc.

---

### [P3-6] Increase test coverage

| Current | Target |
|---|---|
| `assessment.test.ts` + few SEBI/ISO tests | 80%+ across core paths |
| **Untested:** `engine.ts`, `item/route.ts`, all evidence routes, billing webhook | Write unit + integration tests |

---

## Quick-Copy Jira Summary Lines

Copy any of these into Jira's "Summary" field:

```
[P0] Build Admin Analytics, Payments, Content, Licenses pages (4 x 404)
[P0] Create 7 missing content management API routes (course/module/lesson/quiz/question/scenario/term)
[P0] Add ISO collection routes (controls, risks, objectives, obligations, vulnerabilities)
[P1] Add GET handlers to 14 write-only ISO routes
[P1] Add GET handlers to 4 write-only SEBI routes
[P1] Add assessment DELETE endpoint with cascade
[P1] Wire Razorpay checkout widget + build billing management UI
[P1] Add team invitation email triggers
[P1] Add persistent framework preference + quick-switch
[P1] Add DPIA list/get endpoint
[P2] Build notification email templates (8 templates)
[P2] Build notification persistence + read/unread + real-time
[P2] Build standalone evidence library/gallery with search
[P2] Add assessment versioning/snapshot
[P2] Add assessment profile DELETE endpoint
[P3] Extract shared requireAdminOrg helper (4 routes)
[P3] Remove dead code (PagePlaceholder, registers.ts)
[P3] Add retry logic to email sends
[P3] Document intentional auth pattern differences
[P3] Sync COMPLIANCE-TASKS.md with actual codebase structure
[P3] Increase test coverage to 80%+ on core paths
```

---

## Ticket Count Summary

| Priority | Count | Description |
|---|---|---|
| P0 | 3 tickets | 4 pages + 7 API routes + 5 ISO collection routes |
| P1 | 7 tickets | Read-only gaps, billing, emails, preferences |
| P2 | 5 tickets | Notification system, evidence library, versioning |
| P3 | 6 tickets | Cleanup, dead code, test coverage |
| **Total** | **21 tickets** | |
