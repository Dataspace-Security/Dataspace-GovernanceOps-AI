"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Code2,
  ExternalLink,
  FileCheck2,
  Layers3,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Badge, Button, Card } from "@/components/ui";
import { Link } from "@/i18n/navigation";

type DocSection = {
  id: string;
  label: string;
  icon: typeof BookOpen;
  description: string;
  bullets: string[];
  purpose: string;
  useWhen: string;
  flow: string[];
  outputs: string[];
  roles: string;
};

const sections: DocSection[] = [
  {
    id: "getting-started",
    label: "Getting started",
    icon: BookOpen,
    description:
      "Set up your organization and complete your first readiness assessment.",
    bullets: [
      "Create an organization and invite your team",
      "Choose a framework and define scope",
      "Readiness scores, maturity, and next actions",
    ],
    purpose:
      "Create the shared context that lets the platform select relevant obligations instead of asking your team to work through an irrelevant checklist.",
    useWhen:
      "Use this when onboarding a new organization, launching a new framework, or expanding an existing scope to a department, product, geography, or data category.",
    flow: [
      "Create the workspace and invite admins, members, consultants, or auditors.",
      "Complete the profile with business activities, departments, systems, data categories, and third-party types.",
      "Select one or more frameworks and define the assessment scope.",
      "Review the deterministic readiness baseline, then turn gaps into owned remediation work.",
    ],
    outputs: [
      "Organization profile",
      "Scoped assessment",
      "Readiness and maturity scores",
      "Initial prioritized action plan",
    ],
    roles:
      "Organization Admin starts the setup; Members contribute answers and evidence; Consultants can run client assessments.",
  },
  {
    id: "assessment-engine",
    label: "Assessment engine",
    icon: Layers3,
    description:
      "Turn company context into a prioritized, evidence-backed control plan.",
    bullets: [
      "Company profile and scope builder",
      "Universal controls with framework crosswalks",
      "Owners, target dates, status, and remediation",
    ],
    purpose:
      "Give teams one reusable control model across frameworks, so one piece of evidence or one completed practice can contribute to several compliance outcomes.",
    useWhen:
      "Use it for gap analysis, recurring compliance reviews, audit preparation, or whenever ownership and due dates are unclear.",
    flow: [
      "The rules engine selects applicable universal controls from profile, scope, framework, and applicability rules.",
      "An owner answers each control and records notes, status, target date, and dependencies.",
      "Evidence is attached to the control and can be reviewed or rejected.",
      "Scores recalculate as answers change; accepted action-plan items become remediation tasks.",
    ],
    outputs: [
      "Control coverage and framework scores",
      "Control-level rationale and notes",
      "Prioritized remediation tasks",
      "Cross-framework control reuse",
    ],
    roles:
      "Members answer controls; Organization Admins approve ownership and dates; Consultants can coordinate client work; auditors consume evidence and reports.",
  },
  {
    id: "governance",
    label: "Data governance",
    icon: ShieldCheck,
    description:
      "Operate the governance workflows needed to understand and protect personal data.",
    bullets: [
      "RoPA, data stores, data flows, and processing purposes",
      "Consent, notices, DSRs, grievances, and breach response",
      "Processors, DPAs, retention, transfers, and children’s data",
    ],
    purpose:
      "Move privacy governance from a static policy exercise into an operating record of what data exists, why it is processed, who touches it, and what happens when rights or incidents arise.",
    useWhen:
      "Use it whenever a new product, vendor, processing purpose, data location, consent journey, rights request, or incident needs a traceable owner and outcome.",
    flow: [
      "Inventory systems, stores, vendors, processing activities, data categories, and destinations.",
      "Connect processing activities to data flows, purposes, notices, consent, retention, and transfer decisions.",
      "Run operational workflows for DSRs, grievances, consent changes, incidents, breach notices, and children’s data.",
      "Export the relevant register or evidence pack for internal review, a data principal, auditor, or regulator.",
    ],
    outputs: [
      "RoPA and data-flow records",
      "Consent and notice links",
      "DSR, grievance, and incident case history",
      "Processor, retention, and transfer registers",
    ],
    roles:
      "Privacy or Governance leads own the records; business and system owners provide facts; Organization Admins control access; reviewers verify evidence and decisions.",
  },
  {
    id: "frameworks",
    label: "Compliance frameworks",
    icon: FileCheck2,
    description:
      "Work across DPDP, ISO 27001, SEBI CSCRF, and your own control library.",
    bullets: [
      "DPDP Act and privacy operations",
      "ISO 27001 scope, SoA, risk, audits, and certification planning",
      "SEBI CSCRF obligations, VAPT, CCI, submissions, and audit packs",
    ],
    purpose:
      "Give each framework its own specialist workspace while keeping shared controls, evidence, people, and remediation connected.",
    useWhen:
      "Choose a framework workspace when you need framework-specific obligations, registers, reports, calendars, declarations, or certification/submission preparation.",
    flow: [
      "Configure the framework profile and scope.",
      "Review obligations and map them to universal controls, policies, risks, systems, and evidence.",
      "Operate the framework-specific registers and review cycles.",
      "Generate the workbook, report, declaration, or auditor pack required by the next stakeholder.",
    ],
    outputs: [
      "DPDP privacy operations and assessments",
      "ISO SoA, risk register, audit, CAPA, and certification plan",
      "SEBI CSCRF obligations, VAPT, CCI, submission, and auditor artifacts",
      "Custom framework catalog and crosswalks",
    ],
    roles:
      "Framework owners operate the specialist workspace; Organization Admins manage scope and access; consultants support delivery; auditors receive controlled outputs.",
  },
  {
    id: "ai-copilot",
    label: "AI Copilot",
    icon: Sparkles,
    description:
      "Use structured AI assistance without losing control of the underlying evidence or rules.",
    bullets: [
      "Adaptive assessment interview",
      "Guidance, recommendations, effort, owners, and roadmap",
      "Policy, incident, DPIA, DPR, and management-review drafting",
    ],
    purpose:
      "Reduce the time spent turning structured governance facts into useful guidance and first drafts, while leaving the final decision with the accountable human owner.",
    useWhen:
      "Use Copilot when a team needs help answering an assessment, explaining a gap, drafting a policy or record, or converting evidence into a practical roadmap.",
    flow: [
      "Start with structured profile, scope, control, or workflow data.",
      "Ask the adaptive interview or a context-specific drafting action.",
      "Review the generated rationale, recommendation, owner, timeline, or draft against your facts and evidence.",
      "Accept, edit, reject, or export the result; the rules engine remains the fallback when AI is unavailable.",
    ],
    outputs: [
      "Assessment guidance and recommendations",
      "Priorities, effort, timelines, and roadmap",
      "Draft policies, DPIAs, DPRs, incidents, and management reviews",
      "AI or rule-mode indicator for traceability",
    ],
    roles:
      "Members can provide inputs; Organization Admins approve outputs; consultants use drafts for delivery. AI output is assistive and requires human review.",
  },
  {
    id: "evidence-audit",
    label: "Evidence & audit packs",
    icon: CheckCircle2,
    description:
      "Collect, verify, export, schedule, and share audit-ready evidence.",
    bullets: [
      "Upload files or link external evidence",
      "Generate PDF, XLSX, and shareable audit packs",
      "Auditor and trust-share views with expiry controls",
    ],
    purpose:
      "Create a defensible chain from a control or obligation to the document, link, reviewer, status, and report that proves it.",
    useWhen:
      "Use it during control operation, internal review, customer due diligence, certification, board reporting, or an external audit.",
    flow: [
      "Attach a file or external link to the relevant control, assessment item, or framework record.",
      "A permitted reviewer verifies or rejects the evidence and records the current state.",
      "Generate an executive, detailed, management, workbook, or audit-pack export.",
      "Share through a controlled token, scheduled delivery, auditor view, or trust link with expiry and revocation controls.",
    ],
    outputs: [
      "Verified evidence library",
      "PDF and spreadsheet reports",
      "Scheduled audit packs",
      "Expiring auditor and trust-share links",
    ],
    roles:
      "Members upload evidence; Organization Admins and reviewers verify it; auditors consume scoped packs; consultants prepare client-ready deliveries.",
  },
  {
    id: "teams-consultants",
    label: "Teams & consultants",
    icon: Layers3,
    description:
      "Coordinate internal owners and deliver governance work across client organizations.",
    bullets: [
      "Organization roles: member, admin, consultant, super admin",
      "Assignments, approvals, and action center",
      "Consultant portfolio, client engagements, and delivery",
    ],
    purpose:
      "Make accountability visible: every unresolved control, evidence request, approval, and client deliverable has a person, status, and next action.",
    useWhen:
      "Use it for distributed teams, maker-checker processes, recurring reviews, consultant portfolios, or any program where work crosses departments or organizations.",
    flow: [
      "Invite the right people and assign least-privilege roles.",
      "Create assignments from remediation, assessments, training, reviews, or approvals.",
      "Owners update status and evidence from their action center.",
      "Approvers review high-impact changes; consultants track clients and deliverables from the portfolio.",
    ],
    outputs: [
      "Action center queue",
      "Assignments and due dates",
      "Approval history",
      "Client engagement and delivery records",
    ],
    roles:
      "Members execute work; Organization Admins govern the organization; Consultants work across assigned clients; Super Admins manage the platform catalog.",
  },
  {
    id: "integrations-billing",
    label: "Integrations & billing",
    icon: Code2,
    description:
      "Connect source systems and manage plans, seats, invoices, and subscriptions.",
    bullets: [
      "OAuth and credential-based connectors",
      "Plan entitlements and feature gates",
      "Cashfree recurring billing, invoices, and webhooks",
    ],
    purpose:
      "Keep governance data connected to the systems where work happens and make platform access, pricing, and subscription state predictable.",
    useWhen:
      "Use integrations when evidence or inventory lives in another system; use billing controls when starting a trial, changing plans, managing seats, or reconciling invoices.",
    flow: [
      "Select a connector and authorize it through OAuth or securely stored credentials.",
      "Run or schedule sync and review the imported evidence or inventory context.",
      "Check the organization’s plan, seats, and enabled features before starting gated workflows.",
      "Subscribe or change plan through Cashfree; server-side confirmation and signed webhooks update subscription and invoice state.",
    ],
    outputs: [
      "Synchronized source context",
      "Plan and entitlement state",
      "Subscription and invoice history",
      "Auditable payment events",
    ],
    roles:
      "Organization Admins manage connectors, plans, and billing; Members use connected evidence; platform admins manage catalog and integrations.",
  },
];

function scrollToSection(id: string, after?: () => void) {
  after?.();
  const el = document.getElementById(id);
  if (!el) return;
  el.scrollIntoView({ behavior: "smooth", block: "start" });
  if (typeof window !== "undefined") {
    window.history.replaceState(null, "", `#${id}`);
  }
}

export default function DocsPortal() {
  const [query, setQuery] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);

  // Navbar search lands here as /docs?q=… — seed the filter from it.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("q");
    // One-off read of the URL after hydration (keeps server and client
    // markup identical); not a cascading-render loop.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (q) setQuery(q);
  }, []);

  const scrollToSection = (id: string, onDone?: () => void) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    onDone?.();
  };
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return sections;
    return sections.filter((section) =>
      [section.label, section.description, ...section.bullets]
        .join(" ")
        .toLowerCase()
        .includes(needle),
    );
  }, [query]);

  const navigation = (
    <nav aria-label="Documentation navigation" className="space-y-1">
      <p className="text-text-tertiary mb-3 px-3 text-[11px] font-bold tracking-[0.12em] uppercase">
        Guides
      </p>
      {filtered.map((section) => (
        <button
          key={section.id}
          type="button"
          onClick={() =>
            scrollToSection(section.id, () => setMobileOpen(false))
          }
          className="text-muted-foreground hover:bg-surface-muted hover:text-foreground flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition"
        >
          <section.icon className="h-4 w-4 shrink-0" aria-hidden="true" />
          {section.label}
        </button>
      ))}
      <p className="text-text-tertiary mt-7 mb-3 px-3 text-[11px] font-bold tracking-[0.12em] uppercase">
        Reference
      </p>
      <button
        type="button"
        onClick={() =>
          scrollToSection("functionality-deep-dive", () => setMobileOpen(false))
        }
        className="text-muted-foreground hover:bg-surface-muted hover:text-foreground flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition"
      >
        <Layers3 className="h-4 w-4" />
        Detailed functionality
      </button>
      <Link
        href="/features"
        className="text-muted-foreground hover:bg-surface-muted hover:text-foreground flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition"
      >
        <ExternalLink className="h-4 w-4" />
        Product overview
      </Link>
    </nav>
  );

  return (
    <div className="bg-surface-muted min-h-screen">
      <div className="layout-container grid gap-10 py-10 lg:grid-cols-[240px_minmax(0,1fr)]">
        <aside className="hidden lg:block">
          <div className="sticky top-24">{navigation}</div>
        </aside>
        <main className="min-w-0">
          <section className="border-border bg-card shadow-card relative overflow-hidden rounded-2xl border p-7 md:p-12">
            <div
              className="bg-primary/10 absolute -top-24 -right-20 h-64 w-64 rounded-full blur-3xl"
              aria-hidden="true"
            />
            <Badge variant="default">Product documentation</Badge>
            <h1 className="text-foreground relative mt-5 max-w-3xl text-4xl leading-tight font-bold tracking-tight md:text-5xl">
              Governance work, made operational.
            </h1>
            <p className="text-muted-foreground relative mt-5 max-w-2xl text-lg leading-8">
              Learn how Dataspace GovernanceOps AI helps privacy, security,
              compliance, and consulting teams move from obligations to
              accountable action.
            </p>
            <div className="relative mt-8 flex flex-wrap gap-3">
              <Button href="/signup">
                Create your workspace <ArrowRight className="h-4 w-4" />
              </Button>
              <Button variant="outline" href="/features">
                Explore the platform
              </Button>
            </div>
            <div className="border-border relative mt-10 grid gap-4 border-t pt-6 text-sm sm:grid-cols-3">
              <div>
                <p className="text-foreground font-semibold">4 frameworks</p>
                <p className="text-muted-foreground mt-1">
                  DPDP · ISO · SEBI · custom
                </p>
              </div>
              <div>
                <p className="text-foreground font-semibold">Evidence-first</p>
                <p className="text-muted-foreground mt-1">
                  Every action stays traceable
                </p>
              </div>
              <div>
                <p className="text-foreground font-semibold">Built for teams</p>
                <p className="text-muted-foreground mt-1">
                  Owners, reviewers, auditors
                </p>
              </div>
            </div>
          </section>

          <section className="mt-12" id="quickstart">
            <p className="text-primary text-xs font-bold tracking-[0.12em] uppercase">
              Start here
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight">
              Your first 30 minutes
            </h2>
            <div className="mt-5 grid gap-4 md:grid-cols-3">
              <Card className="p-5">
                <span className="bg-accent text-accent-foreground grid h-8 w-8 place-items-center rounded-lg text-sm font-bold">
                  1
                </span>
                <h3 className="mt-4 font-semibold">Set up context</h3>
                <p className="text-muted-foreground mt-2 text-sm leading-6">
                  Add your organization profile, industry, systems, data
                  categories, and third-party relationships.
                </p>
              </Card>
              <Card className="p-5">
                <span className="bg-accent text-accent-foreground grid h-8 w-8 place-items-center rounded-lg text-sm font-bold">
                  2
                </span>
                <h3 className="mt-4 font-semibold">Run an assessment</h3>
                <p className="text-muted-foreground mt-2 text-sm leading-6">
                  Select one or more frameworks. The rules engine maps your
                  scope to relevant universal controls.
                </p>
              </Card>
              <Card className="p-5">
                <span className="bg-accent text-accent-foreground grid h-8 w-8 place-items-center rounded-lg text-sm font-bold">
                  3
                </span>
                <h3 className="mt-4 font-semibold">Act on the gaps</h3>
                <p className="text-muted-foreground mt-2 text-sm leading-6">
                  Assign owners, attach evidence, accept the action plan, and
                  export a pack for your auditor or board.
                </p>
              </Card>
            </div>
          </section>

          <section className="mt-12" id="operating-model">
            <p className="text-primary text-xs font-bold tracking-[0.12em] uppercase">
              End-to-end operating model
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight">
              From obligation to proof
            </h2>
            <p className="text-muted-foreground mt-2 max-w-3xl text-sm leading-6">
              The platform is designed as a continuous loop. Teams start with
              context, create accountable work, attach proof, review the result,
              and keep the program current as systems, vendors, regulations, and
              risks change.
            </p>
            <div className="border-border bg-card mt-5 overflow-hidden rounded-xl border">
              <div className="grid divide-y md:grid-cols-5 md:divide-x md:divide-y-0">
                {[
                  [
                    "01",
                    "Discover",
                    "Profile systems, data, vendors, people, and business activities.",
                  ],
                  [
                    "02",
                    "Assess",
                    "Select frameworks and calculate applicable controls and gaps.",
                  ],
                  [
                    "03",
                    "Operate",
                    "Assign owners, collect evidence, manage rights, incidents, and risks.",
                  ],
                  [
                    "04",
                    "Review",
                    "Verify evidence, run approvals, audits, management reviews, and CAPA.",
                  ],
                  [
                    "05",
                    "Prove",
                    "Export reports, workbooks, auditor packs, and controlled trust links.",
                  ],
                ].map(([step, title, body]) => (
                  <div key={step} className="p-5">
                    <p className="text-primary text-xs font-bold">{step}</p>
                    <h3 className="mt-3 text-sm font-semibold">{title}</h3>
                    <p className="text-muted-foreground mt-2 text-xs leading-5">
                      {body}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {filtered.length === 0 && (
            <div className="border-border bg-card mt-12 rounded-xl border p-10 text-center">
              <p className="font-semibold">No guides match “{query}”.</p>
              <p className="text-muted-foreground mt-2 text-sm">
                Try a framework, workflow, or feature name.
              </p>
            </div>
          )}
          <div className="mt-12 space-y-5">
            {filtered.map((section) => (
              <GuideSection key={section.id} section={section} />
            ))}
          </div>

          <section id="roles" className="mt-14 scroll-mt-24">
            <p className="text-primary text-xs font-bold tracking-[0.12em] uppercase">
              Operating model
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight">
              Who does what?
            </h2>
            <div className="border-border bg-card mt-5 overflow-x-auto rounded-xl border">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="bg-surface-muted text-text-tertiary text-[11px] tracking-wide uppercase">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Role</th>
                    <th className="px-5 py-3 font-semibold">
                      Primary responsibility
                    </th>
                    <th className="px-5 py-3 font-semibold">Typical actions</th>
                  </tr>
                </thead>
                <tbody className="divide-border divide-y">
                  <tr>
                    <td className="px-5 py-4 font-semibold">Member</td>
                    <td className="text-muted-foreground px-5 py-4">
                      Execute assigned governance work
                    </td>
                    <td className="text-muted-foreground px-5 py-4">
                      Answer controls, upload evidence, update tasks, complete
                      training
                    </td>
                  </tr>
                  <tr>
                    <td className="px-5 py-4 font-semibold">
                      Organization Admin
                    </td>
                    <td className="text-muted-foreground px-5 py-4">
                      Own the organization program
                    </td>
                    <td className="text-muted-foreground px-5 py-4">
                      Set scope, invite users, assign owners, verify evidence,
                      manage billing
                    </td>
                  </tr>
                  <tr>
                    <td className="px-5 py-4 font-semibold">Consultant</td>
                    <td className="text-muted-foreground px-5 py-4">
                      Deliver work across client organizations
                    </td>
                    <td className="text-muted-foreground px-5 py-4">
                      Create engagements, run assessments, prepare reports,
                      deliver client packs
                    </td>
                  </tr>
                  <tr>
                    <td className="px-5 py-4 font-semibold">Super Admin</td>
                    <td className="text-muted-foreground px-5 py-4">
                      Manage the platform catalog
                    </td>
                    <td className="text-muted-foreground px-5 py-4">
                      Maintain frameworks, controls, mappings, integrations,
                      users, and regulatory content
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section id="faq" className="mt-14 scroll-mt-24">
            <p className="text-primary text-xs font-bold tracking-[0.12em] uppercase">
              Common questions
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight">
              Before you roll out
            </h2>
            <div className="mt-5 space-y-3">
              <Faq
                question="Is the readiness score a certification?"
                answer="No. It is a decision-support baseline calculated from your answers, control status, and framework scope. Certification, legal advice, and regulatory filing decisions still require qualified human review."
              />
              <Faq
                question="Can one control support multiple frameworks?"
                answer="Yes. Universal controls and framework mappings are designed to reduce duplicate work. The same practice and evidence can contribute to DPDP, ISO 27001, SEBI CSCRF, or custom frameworks when the mapping and applicability rules allow it."
              />
              <Faq
                question="What happens when AI is unavailable?"
                answer="Assessment generation falls back to deterministic rule output. AI drafts remain assistive, structured, and reviewable; the underlying database-backed framework requirements are authoritative."
              />
              <Faq
                question="How should we use audit packs?"
                answer="Treat an audit pack as a controlled snapshot for a defined audience and purpose. Verify evidence before export, select the appropriate report type, use expiry or revocation controls for sharing, and regenerate when material facts change."
              />
            </div>
          </section>

          <section id="functionality-deep-dive" className="mt-14 scroll-mt-24">
            <p className="text-primary text-xs font-bold tracking-[0.12em] uppercase">
              Detailed guides
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight">
              Every feature, explained
            </h2>
            <p className="text-muted-foreground mt-2 max-w-2xl text-sm leading-6">
              Expand each section for the full purpose, workflow, outputs,
              roles, and screens involved.
            </p>
            <div className="mt-6 space-y-3">
              {sections.map((section) => {
                const Icon = section.icon;
                return (
                  <details
                    key={section.id}
                    className="border-border bg-card group rounded-xl border"
                  >
                    <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-4">
                      <div className="flex items-center gap-3">
                        <span className="bg-accent text-primary grid h-9 w-9 place-items-center rounded-lg">
                          <Icon className="h-4 w-4" />
                        </span>
                        <div>
                          <p className="text-sm font-semibold">
                            {section.label}
                          </p>
                          <p className="text-muted-foreground mt-0.5 text-xs">
                            {section.description}
                          </p>
                        </div>
                      </div>
                      <ChevronRight className="text-muted-foreground h-4 w-4 shrink-0 transition group-open:rotate-90" />
                    </summary>
                    <div className="border-border space-y-5 border-t px-5 py-5">
                      <div className="grid gap-5 md:grid-cols-2">
                        <div>
                          <p className="text-text-tertiary text-[11px] font-bold tracking-[0.1em] uppercase">
                            What it is for
                          </p>
                          <p className="mt-2 text-sm leading-6">
                            {section.purpose}
                          </p>
                        </div>
                        <div>
                          <p className="text-text-tertiary text-[11px] font-bold tracking-[0.1em] uppercase">
                            When to use it
                          </p>
                          <p className="mt-2 text-sm leading-6">
                            {section.useWhen}
                          </p>
                        </div>
                      </div>
                      <div>
                        <p className="text-text-tertiary text-[11px] font-bold tracking-[0.1em] uppercase">
                          How it works
                        </p>
                        <ol className="mt-3 space-y-2.5">
                          {section.flow.map((step, index) => (
                            <li
                              key={step}
                              className="flex gap-3 text-sm leading-6"
                            >
                              <span className="bg-surface-muted text-primary grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-bold">
                                {index + 1}
                              </span>
                              <span>{step}</span>
                            </li>
                          ))}
                        </ol>
                      </div>
                      <div className="grid gap-5 md:grid-cols-2">
                        <div>
                          <p className="text-text-tertiary text-[11px] font-bold tracking-[0.1em] uppercase">
                            What you get
                          </p>
                          <ul className="mt-2 space-y-1.5">
                            {section.outputs.map((output) => (
                              <li key={output} className="flex gap-2 text-sm">
                                <CheckCircle2 className="text-success mt-0.5 h-4 w-4 shrink-0" />
                                <span>{output}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                        <div>
                          <p className="text-text-tertiary text-[11px] font-bold tracking-[0.1em] uppercase">
                            Who operates it
                          </p>
                          <p className="text-muted-foreground mt-2 text-xs leading-5">
                            {section.roles}
                          </p>
                        </div>
                      </div>
                    </div>
                  </details>
                );
              })}
            </div>
          </section>

          <section className="border-border bg-band text-band-foreground mt-14 rounded-2xl p-7 md:p-9">
            <p className="text-band-muted text-xs font-bold tracking-[0.12em] uppercase">
              Need help?
            </p>
            <h2 className="mt-3 text-2xl font-bold">
              Build a governance operating system for your team.
            </h2>
            <p className="text-band-muted mt-3 max-w-xl text-sm leading-6">
              Start with a free workspace, or talk to us about a consultant
              rollout, enterprise approvals, or custom framework mapping.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button
                href="/signup"
                className="bg-white text-[#251f4d] hover:bg-white/90"
              >
                Start free <ArrowRight className="h-4 w-4" />
              </Button>
              <Link
                href="/contact"
                className="rounded-btn border-band-border hover:bg-band-pill inline-flex h-11 items-center gap-2 border px-5 text-sm font-medium"
              >
                Contact sales
              </Link>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}

function GuideSection({ section }: { section: DocSection }) {
  const Icon = section.icon;
  return (
    <section id={section.id} className="scroll-mt-24">
      <Card className="p-6 md:p-8">
        <div className="flex gap-4">
          <span className="bg-accent text-primary grid h-11 w-11 shrink-0 place-items-center rounded-xl">
            <Icon className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-xl font-bold">{section.label}</h2>
            <p className="text-muted-foreground mt-2 max-w-2xl text-sm leading-6">
              {section.description}
            </p>
            <div className="border-border mt-6 grid gap-5 border-y py-5 md:grid-cols-2">
              <div>
                <p className="text-text-tertiary text-[11px] font-bold tracking-[0.1em] uppercase">
                  What it is for
                </p>
                <p className="mt-2 text-sm leading-6">{section.purpose}</p>
              </div>
              <div>
                <p className="text-text-tertiary text-[11px] font-bold tracking-[0.1em] uppercase">
                  When to use it
                </p>
                <p className="mt-2 text-sm leading-6">{section.useWhen}</p>
              </div>
            </div>
            <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
              <div>
                <p className="text-text-tertiary text-[11px] font-bold tracking-[0.1em] uppercase">
                  How it works
                </p>
                <ol className="mt-3 space-y-3">
                  {section.flow.map((step, index) => (
                    <li key={step} className="flex gap-3 text-sm leading-6">
                      <span className="bg-surface-muted text-primary grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-bold">
                        {index + 1}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>
              <div>
                <p className="text-text-tertiary text-[11px] font-bold tracking-[0.1em] uppercase">
                  What you get
                </p>
                <ul className="mt-3 space-y-2">
                  {section.outputs.map((output) => (
                    <li key={output} className="flex gap-2 text-sm">
                      <CheckCircle2 className="text-success mt-0.5 h-4 w-4 shrink-0" />
                      <span>{output}</span>
                    </li>
                  ))}
                </ul>
                <div className="bg-surface-muted mt-5 rounded-lg p-4">
                  <p className="text-text-tertiary text-[11px] font-bold tracking-[0.1em] uppercase">
                    Who operates it
                  </p>
                  <p className="mt-2 text-xs leading-5">{section.roles}</p>
                </div>
              </div>
            </div>
            <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm">
              <span className="text-text-tertiary font-semibold">
                Core capabilities
              </span>
              {section.bullets.map((bullet) => (
                <span key={bullet} className="text-muted-foreground">
                  • {bullet}
                </span>
              ))}
            </div>
          </div>
        </div>
      </Card>
    </section>
  );
}

function Faq({ question, answer }: { question: string; answer: string }) {
  return (
    <details className="border-border bg-card group rounded-xl border">
      <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-4 text-sm font-semibold">
        <span>{question}</span>
        <ChevronRight className="text-muted-foreground h-4 w-4 transition group-open:rotate-90" />
      </summary>
      <p className="border-border text-muted-foreground border-t px-5 py-4 text-sm leading-6">
        {answer}
      </p>
    </details>
  );
}
