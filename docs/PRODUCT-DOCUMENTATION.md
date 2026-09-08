# Dataspace GovernanceOps AI — Product documentation map

This is the source-of-truth outline for the public documentation portal at `/en/docs`. It is intentionally organized around customer jobs rather than the codebase: understand the scope, assess obligations, operate controls, collect evidence, and prove readiness.

## Product promise

Dataspace GovernanceOps AI is a multi-framework governance, risk, and compliance workspace. It combines a deterministic assessment engine, universal controls, evidence management, governance operations, AI-assisted drafting, audit exports, and consultant delivery in one organization-scoped workspace.

## Documentation map

### 1. Getting started

- Create an account and organization.
- Invite members and assign owners.
- Complete the organization profile: industry, departments, activities, data categories, systems, and third-party types.
- Select DPDP, ISO 27001, SEBI CSCRF, or multiple frameworks.
- Run the first assessment and review readiness, maturity, prioritized gaps, effort, and estimated timeline.

### 2. Assessment engine and controls

- The rules engine selects applicable universal controls from company profile, scope, framework, and applicability rules.
- Every control can be answered, assigned, dated, annotated, and linked to evidence.
- Control status rolls into framework scores, overall readiness, action plans, and remediation tasks.
- Framework mappings and dependencies support cross-framework reuse and sequencing.

### 3. Data governance operations

- RoPA and processing activities.
- Data stores, systems, sources, destinations, and data-flow relationships.
- Consent purposes, consent manager, notices, re-consent, and public/embed consent experiences.
- Data subject requests, grievances, rights workflows, and exports.
- Incidents, breach notices, response timelines, and incident exports.
- Processors, DPAs, vendor register, retention actions, cross-border transfers, personnel, training, and children’s data.

### 4. Framework workspaces

- **DPDP:** privacy profile, obligations, governance assessments, DPR/DPIA, notices, consent, DSRs, and policy generation.
- **ISO 27001:** context, scope, interested parties, roles, assets, risks, SoA, policies, competence, awareness, communications, continuity, supplier controls, vulnerabilities, internal audits, management review, CAPA, certification plan, and trust sharing.
- **SEBI CSCRF:** profile, obligations, policies, tasks, calendar, VAPT, cyber-audit register, supply chain, SOC efficacy, incidents, exceptions, CCI workbook, submissions, and auditor pack.
- **Custom:** administrators can manage frameworks, universal controls, crosswalk mappings, dependencies, and applicability rules.

### 5. AI Copilot

AI is additive and gated by plan. Structured interview inputs can enrich an assessment with guidance, recommendations, priority, effort, timeline, owners, summary, and roadmap. AI can draft policies, DPIAs, DPRs, incident responses, and management-review material. Database-backed sections and penalties remain authoritative; failures fall back to deterministic rule output.

### 6. Evidence, reporting, and sharing

- Upload a file or link external evidence to a control or workflow item.
- Review, verify, reject, and remove evidence according to role.
- Generate executive, detailed, management, ISO workbook, SEBI workbook, DPIA, DPR, incident, processor, and audit-pack exports.
- Schedule audit packs, send them to recipients, share with auditors, and use expiring trust links.

### 7. Teams and delivery

Roles include Member, Organization Admin, Consultant, and Super Admin. The action center centralizes assignments and due dates. Enterprise approvals support maker-checker workflows. Consultant workspaces manage clients, engagements, assessments, reports, and client delivery.

### 8. Integrations and billing

Integrations support OAuth or stored credentials and scheduled connector sync. Billing supports plan entitlements, seats, trials, Cashfree recurring subscriptions, plan changes, invoices, and signature-verified webhooks. Feature-gated endpoints return `503` with an upgrade target so the UI can explain the next plan.

## End-to-end operating model

The product is a continuous operating loop rather than a one-time checklist:

1. **Discover:** create the organization profile and inventory systems, data stores, processing activities, vendors, people, and business context.
2. **Assess:** select frameworks and scope; the rules engine selects applicable controls and calculates a deterministic baseline.
3. **Operate:** assign control owners, answer questions, attach evidence, manage DSRs and consent, maintain risks and obligations, and track incidents or remediation.
4. **Review:** verify evidence, run maker-checker approvals, perform internal or simulated audits, conduct management reviews, and manage CAPA.
5. **Prove:** export reports, workbooks, auditor packs, declarations, or controlled trust links for the next stakeholder.
6. **Improve:** update scope as systems, vendors, regulations, risks, and organizational responsibilities change; rerun assessments and preserve the audit trail.

## Feature usage guide

### Controls: how teams use them

Controls are the operational unit of the platform. A control expresses a practice the organization should implement or demonstrate. A team should use a control to capture the current answer, explain the state, name an accountable owner, set a target date, link prerequisites, and attach evidence. Status changes recalculate readiness and can be promoted into remediation tasks. The universal control model is useful when a single practice supports more than one framework; mappings show where it contributes, while applicability rules prevent irrelevant controls from appearing.

### Governance: how teams use it

Governance modules maintain the living facts behind a privacy and security program. Start with systems, data stores, processing activities, and flows. Add purposes, categories, vendors, processors, retention, locations, and transfers. Use those records to operate consent and notice journeys, DSRs and grievances, DPIAs/DPRs, incidents and breach notices, personnel access, training, and children’s data safeguards. Governance is most valuable when the records are updated as part of normal product, vendor, and incident change management—not only before an audit.

### Evidence: how teams use it

Evidence is the proof attached to an answer or record. Upload the file or link the system of record, then have an authorized reviewer verify or reject it. Prefer specific, current evidence with a clear owner, date, scope, and relationship to the control. When a review or audit begins, generate a scoped pack rather than sending the entire workspace. Use token expiry and revocation for external sharing.

### Frameworks: how teams use them

Use the framework workspace for the vocabulary and artifacts that are unique to that standard or regulation. Use universal controls for reusable implementation work. For example, an access-review practice may be implemented once, mapped to several frameworks, and evidenced once, while ISO SoA decisions, SEBI VAPT registers, or DPDP consent records remain in their specialist workspace.

### AI: how teams use it safely

Give Copilot structured context first. Ask it to explain a gap, suggest an owner or timeline, draft a record, or summarize a roadmap. Compare the result with the underlying facts and evidence, edit it, and record the human decision. Do not treat a generated draft as legal advice, certification evidence, or an automatic compliance decision. When generation fails, use the deterministic result and continue the workflow.

## Role playbook

| Role | Owns | Typical daily work |
|---|---|---|
| Member | Assigned implementation work | Answer controls, upload evidence, update tasks, complete training |
| Organization Admin | Organization program and access | Set scope, invite users, assign owners, verify evidence, manage plans |
| Consultant | Client delivery | Create engagements, run assessments, prepare reports and client packs |
| Super Admin | Platform catalog | Maintain frameworks, controls, mappings, integrations, and regulatory content |

## Rollout recommendation

Begin with one organization, one framework, and one representative product or data flow. Establish the profile, run the baseline, complete the highest-priority controls, and verify the evidence chain. Add governance registers next, then onboard other departments and frameworks. Once ownership and review cadence are stable, enable AI drafting, scheduled audit packs, consultant delivery, approvals, and connector sync.

## API contract

Route handlers live under `src/app/api`. They use Auth.js sessions, organization scoping, ownership checks, Zod validation, audit logging for mutations, idempotency for billing/webhooks, and standard errors: `401` unauthenticated, `403` forbidden, `404` not found, `422` invalid input, `429` rate limited, and `503` feature disabled.

The maintained route inventory is [API-SPEC.md](./API-SPEC.md). When adding a route, update that file and add a user-facing guide or reference entry to the docs portal when the route introduces a new customer capability.

## Maintenance checklist

- Update the relevant guide when a workflow, role, plan gate, or export changes.
- Update `docs/API-SPEC.md` when an API path, method, body, response, auth rule, or rate limit changes.
- Keep screenshots and examples tied to seeded demo accounts where possible.
- Run `npm run lint` and `npm run typecheck` before publishing documentation changes.
