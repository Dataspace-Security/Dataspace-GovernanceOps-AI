# Retail Option B — Multi-entity / Group Add-on (Engineering Spec)

**Companion to:** [RETAIL-DPDP-ROLLOUT-OPTION-A.md](./RETAIL-DPDP-ROLLOUT-OPTION-A.md) · [RETAIL-DPDP-ENABLERS-SPEC.md](./RETAIL-DPDP-ENABLERS-SPEC.md)
**Status:** ✅ **read-only slice BUILT** (2026-06-14) · **Last updated:** 2026-06-14

> **Build note (2026-06-14).** The read-only Group cockpit slice (§1–§5) is shipped.
> Confirmed decisions: **designated DPO via engagements** (Q1 default), **read-only
> oversight** (Q2 default), and **brand group-billing** (Q3 — the brand pays, so a
> provisioned franchise gets an entitled `professional` Subscription, not Free).
> SKU (Q5): `managedEntities` add-on on the **Enterprise** plan (no new tier).
> Code: `src/lib/group/{entitlement,scope-rules,scope,queries}.ts`,
> `src/app/api/group/entities/{route.ts,[orgId]/route.ts}`,
> `src/app/[locale]/group/{page.tsx,GroupOnboard.tsx}`, nav + en/hi i18n key `Nav.group`,
> `managedEntities: 250` on the Enterprise plan in `prisma/seed-data/catalogs.ts`.
> Tests: `src/lib/group/scope.test.ts` (isolation headline). Deferred follow-ups:
> cross-tenant **writes** (Q2 edit path), per-entity drill-in, billing teardown on remove.

> For franchises that are **independent Data Fiduciaries** (their own sub-tenants),
> not processors. A retail brand's HQ DPO oversees many franchise sub-tenant orgs
> from one **Group** cockpit, metered by a `managedEntities` plan limit. This is the
> riskiest item in the roadmap — it introduces **cross-tenant access**, so it is
> spec-first and isolation-first. Build only on sign-off.

---

## 0. What already exists (reuse map — verified)

| Need | Existing primitive | File |
|---|---|---|
| One manager → many client orgs | `ClientEngagement` (`consultantUserId`→`clientOrgId`, unique pair) | `prisma/schema.prisma` |
| Cross-tenant access decision | `canAccessClient(role, engagementOrgIds, clientOrgId)` (CONSULTANT/SUPER_ADMIN only) | `src/lib/consultant-rbac.ts` |
| No-stray-org authorization | `authorizeAssessmentEdit` pattern (resolves engagements, never mints an org) | `src/lib/compliance/edit-access.ts` |
| Portfolio rollup over managed orgs | `getConsultantPortfolio` + `summarizePortfolio` + `sortPortfolio` (`PortfolioRow`) | `src/lib/consultant/portfolio.ts` |
| Capacity cap + onboarding guard | `clientsRemaining` / `canOnboardClient` (`maxClients`) | `src/lib/consultant/capacity.ts` |
| Plan features + gating | `plan.features.*`, `hasFrameworkEntitlement` pattern | `prisma/seed-data/catalogs.ts`, `src/lib/entitlements.ts` |
| Per-org plan resolution | `getOrgPlan` (reads DB Plan.features) | `src/lib/billing.ts` |

**Design principle:** *reuse `ClientEngagement` + the portfolio rollup verbatim* — the brand's designated DPO user holds engagements over the franchise sub-tenant orgs, exactly like a consultant holds client engagements. Option B is mostly a **gating flag + a relabelled cockpit + a generalised access check**, not new aggregation logic.

---

## 1. Core decisions (defaults — confirm in §9)

1. **Manager = a designated user** (the brand's HQ DPO) in the brand org, holding `ClientEngagement` rows over each franchise sub-tenant org. (Reuses everything; no new join model.)
2. **Access = read-only oversight** at launch. The group cockpit *reads* each franchise's posture (trust/readiness); it does **not** let the brand edit a franchise's data. (Defers the dangerous cross-tenant *write* path.)
3. **Metering = `managedEntities` plan flag** (a number). Cap enforced on provisioning, mirroring `maxClients`.
4. **Franchise sub-tenant = a normal Organization** with its own users/plan; provisioned by the brand, linked by an engagement.

---

## 2. Plan flag + gating

```ts
// catalogs.ts — enterprise plan (and a new "enterprise_group" tier or add-on)
features: { …, managedEntities: 250 }   // 0/absent = feature off
```

```ts
// src/lib/group/entitlement.ts  (pure-ish, reads plan)
export async function managedEntityCap(orgId: string): Promise<number> {
  const plan = await getOrgPlan(orgId);
  return Number(plan.features?.managedEntities ?? 0);
}
export const hasGroupOversight = (cap: number) => cap > 0;
```

Gate every Group surface on `managedEntityCap(brandOrgId) > 0` (à la `hasPlanFeature`).

---

## 3. RBAC — the sensitive surface (isolation-first)

Add a **new, narrow** access helper rather than weakening `canAccessClient`:

```ts
// src/lib/group/scope.ts
export type GroupScope =
  | { ok: true; brandOrgId: string; managedOrgIds: string[] }
  | { ok: false; status: number; error: string };

// Server: resolve the signed-in brand manager's managed set (read-only).
export async function requireGroupScope(): Promise<GroupScope & { userId: string }> {
  const user = await requireUser();
  if (!hasRole(user.role, "ADMIN")) return deny(403, "Admins only");
  if (!user.orgId) return deny(403, "No organisation");
  const cap = await managedEntityCap(user.orgId);
  if (cap <= 0) return deny(403, "Group oversight not enabled");
  const managedOrgIds = (await prisma.clientEngagement.findMany({
    where: { consultantUserId: user.id, status: "active" },
    select: { clientOrgId: true },
  })).map(e => e.clientOrgId);
  return { ok: true, brandOrgId: user.orgId, managedOrgIds, userId: user.id };
}

// Pure guard used before reading ANY child-org row.
export function assertManaged(scope: GroupScope, orgId: string): boolean {
  return scope.ok && scope.managedOrgIds.includes(orgId);
}
```

Rules:
- The manager only ever reads orgs in **their own** engagement set → no cross-brand leakage.
- Read-only: no Group route may mutate a child org's data at launch.
- `requireGroupScope` never mints a stray org (mirrors `edit-access.ts`).
- Tests must prove a brand cannot read an org it doesn't manage (the headline isolation test).

---

## 4. Provisioning API (capacity-enforced, audited)

| Route | Method | Auth | Behaviour |
|---|---|---|---|
| `/api/group/entities` | `GET` | brand ADMIN + group | list managed franchise orgs + rollup |
| `/api/group/entities` | `POST` | brand ADMIN + group | register a franchise sub-tenant: create `Organization` (+ optional first admin invite), create `ClientEngagement(brandDpoUserId → newOrgId)`; **enforce cap** via `canOnboardClient({maxClients: cap, current})`; `writeAudit("group.entity.add")` |
| `/api/group/entities/[orgId]` | `DELETE` | brand ADMIN + group | end the engagement (does not delete the franchise org); `assertManaged` first; audited |

Capacity reuse:
```ts
const cap = await managedEntityCap(brandOrgId);
const current = managedOrgIds.length;
if (!canOnboardClient({ maxClients: cap, current })) return 409 "Cap reached";
```

---

## 5. Group cockpit (reuses the portfolio rollup)

- Route `/[locale]/group/page.tsx` (brand ADMIN, gated by `managedEntityCap>0`).
- Data: `getGroupPortfolio(scope)` = thin wrapper over `getConsultantPortfolio` semantics, scoped to `scope.managedOrgIds` → reuse `PortfolioRow` / `summarizePortfolio` / `sortPortfolio` unchanged.
- UI: a table of franchise sub-tenants with trust/readiness/open-items + a capacity meter (`{current}/{cap} entities`) — mirror the consultant cockpit component.
- An "Add franchise entity" action → POST `/api/group/entities` (cap-aware, disables at limit).

> No new aggregation code — the consultant portfolio aggregator already produces exactly this rollup; Option B re-exposes it to an enterprise ADMIN over their managed set.

---

## 6. Test plan (isolation is the headline)

- **Unit:** `assertManaged` (managed → true; unmanaged → false; denied scope → false); `managedEntityCap` parsing; cap math via `canOnboardClient`.
- **Integration:** brand A manages orgs [x,y]; `requireGroupScope` returns only [x,y]; reading org z (managed by brand B) → blocked; provisioning past cap → 409.
- **e2e:** enable `managedEntities` for a brand → add 2 franchise sub-tenants → group cockpit shows both with rollup → a second brand sees only its own → cap enforced.
- **Negative:** non-ADMIN → 403; org with `managedEntities:0` → 403; direct `/api/group/entities/[orgId]` for an unmanaged org → 403.

---

## 7. Build order & effort

```
§2 plan flag + managedEntityCap        [S]
§3 group/scope.ts + tests (isolation)  [M]   ← gate everything on this
§4 provisioning API (+ cap + audit)    [M]
§5 /group cockpit (reuse portfolio)    [M]
```
Land §3 first and test isolation hard before exposing any read. ~1 focused slice.

---

## 8. Cross-cutting
- **Tenant isolation:** every child-org read passes `assertManaged`; never trust an `orgId` from the request without it.
- **Audit:** `writeAudit` on entity add/remove.
- **Gating:** `managedEntities` is plan-metered; the role is the brand's existing ADMIN (no new role).
- **Billing:** out of scope here — see Q3.
- **i18n + verify gate:** en/hi keys; `tsc`/`lint`/`vitest`/`build` green; live isolation walkthrough.

---

## 9. Open questions (decide before build)
1. **Manager identity** — one designated DPO user holds the engagements (spec default), or should *any* brand ADMIN see the group? (Latter = generalise scope to "any ADMIN in the brand org with managedEntities", dropping the per-user engagement and using a new `GroupMembership(brandOrgId→childOrgId)` model instead.)
2. **Read-only vs edit** — launch read-only oversight (default), or also let the brand DPO *edit/run assessments* in a franchise sub-tenant (reuses `authorizeAssessmentEdit`, bigger surface)?
3. **Billing** — does the brand pay for franchise sub-tenants (group billing), or does each franchise hold its own subscription? Drives whether sub-tenants get a real Plan.
4. **Provisioning** — create empty sub-tenant orgs + invite a franchise admin, or link to franchise orgs that already self-signed-up?
5. **SKU** — new `enterprise_group` plan, or a `managedEntities` add-on on the existing Enterprise plan?

---

## 10. Recommendation
Build the **read-only Group cockpit** (decisions §1 defaults: designated-DPO engagements, read-only, `managedEntities` add-on on Enterprise) as the first slice — it delivers the headline ("one brand, many franchise sub-tenants, one rollup, metered") with a contained, testable cross-tenant **read** surface, and defers cross-tenant **writes** and billing to follow-ups. Confirm Q1–Q3 and it's ~one slice.
