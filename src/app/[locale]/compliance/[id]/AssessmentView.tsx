"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import toast from "react-hot-toast";
import {
  ShieldCheck,
  ClipboardList,
  ScrollText,
  Paperclip,
  Link2,
  Check,
  X,
  Trash2,
  Ban,
  ChevronDown,
  Sparkles,
  ArrowRight,
  Route,
  Grid3x3,
  Search,
  FileDown,
  User,
} from "lucide-react";
import { Badge, Button, Card, Progress, StatusChip } from "@/components/ui";
import { GaugeRing, StatRibbon } from "@/components/ui-kit";
import { MasterDetail } from "@/components/MasterDetail";
import { EvidenceLinkModal } from "@/components/EvidenceLinkModal";
import { Link, useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { csrfHeaders } from "@/lib/csrf";
import { ControlsBoard } from "../../controls/ControlsBoard";
import type { ControlCard } from "@/lib/program/queries";

type AssessmentTab =
  "checklist" | "plan" | "classification" | "roadmap" | "matrix";

type EvidenceVM = {
  id: string;
  kind: string;
  url: string | null;
  fileName: string | null;
  status: string;
};
type ItemVM = {
  id: string;
  text: string;
  helpText: string | null;
  evidenceRequired: boolean;
  status: string;
  /** False until someone records a status — the default is not an answer. */
  answered: boolean;
  notes: string | null;
  evidence: EvidenceVM[];
};
type ControlVM = {
  id: string;
  code: string;
  title: string;
  description: string;
  riskWeight: number;
  owner: string | null;
  reference: string | null;
  penalty: string | null;
  blocked: boolean;
  blockedBy: string[];
  recommendation: string | null;
  guidance: string | null;
  items: ItemVM[];
};
type CategoryVM = { name: string; controls: ControlVM[] };
type RoadmapPhase = {
  phase: number;
  title: string;
  focus: string;
  controlCodes: string[];
};
type ActionEntry = {
  controlId: string;
  controlCode: string;
  activity: string;
  priority: string;
  ownerRole: string | null;
  dueInDays: number;
  blocked: boolean;
  accepted: boolean;
};
export type AssessmentVM = {
  id: string;
  readinessScore: number;
  overall: number;
  maturityLevel: string;
  blockedCount: number;
  estimatedDays: number | null;
  effortLevel: string | null;
  budgetBand: string | null;
  aiGenerated: boolean;
  executiveSummary: string | null;
  roadmap: RoadmapPhase[] | null;
  aiEntitled: boolean;
  approvalsEntitled: boolean;
  companyName: string;
  classification: { role: string; rationale: string } | null;
  scope: {
    departments: string[];
    dataCategories: string[];
    processingActivities: string[];
    thirdPartyTypes: string[];
  } | null;
  frameworks: {
    key: string;
    name: string;
    score: number;
    maturityLevel: string;
  }[];
  categories: CategoryVM[];
  actionPlan: ActionEntry[];
};

const STATUSES = [
  { key: "implemented", label: "Implemented" },
  { key: "partial", label: "Partial" },
  { key: "not_implemented", label: "Not impl." },
  { key: "na", label: "N/A" },
] as const;

const ROLE_LABEL: Record<string, string> = {
  data_fiduciary: "Data Fiduciary",
  significant_data_fiduciary: "Significant Data Fiduciary",
  data_processor: "Data Processor",
  govt_entity: "Government Entity",
  exempt: "Exempt",
};
const MATURITY_LABEL: Record<string, string> = {
  L1_ad_hoc: "L1 · Ad hoc",
  L2_developing: "L2 · Developing",
  L3_managed: "L3 · Managed",
  L4_measured: "L4 · Measured",
  L5_optimized: "L5 · Optimized",
};
const PRIORITY_VARIANT: Record<
  string,
  "danger" | "warning" | "default" | "neutral"
> = {
  critical: "danger",
  high: "warning",
  med: "default",
  low: "neutral",
};

/** Framework-specific classification content (e.g. SEBI's RE category +
 * graded scope) shown on the Classification tab instead of the DPDP
 * fiduciary classification. */
export type ClassificationPanel = {
  title: string;
  label: string;
  note?: string;
  rows: { label: string; value: string }[];
};

export function AssessmentView({
  view,
  hideProgramLinks = false,
  eyebrow,
  taskCenterHref = "/action-center",
  classificationPanel,
  hideActionPlan = false,
  checklistLayout = "accordion",
  hideHeaderActions = false,
  checklistTabLabel = "Checklist",
  controlCards,
  canEditControls = false,
  controlsFramework = "dpdp",
}: {
  view: AssessmentVM;
  /** Hide the DPDP-workspace Reports link (e.g. inside SEBI). */
  hideProgramLinks?: boolean;
  /** Small overline above the entity name (e.g. "SEBI CSCRF · Assessment").
   * Lets the host page give framework context without a competing heading. */
  eyebrow?: string;
  /** Where accepted action-plan tasks live (SEBI passes /sebi/tasks). */
  taskCenterHref?: string;
  classificationPanel?: ClassificationPanel;
  /** Hide the Action plan tab. ISO conformance hides it — remediation there is
   * driven by the dedicated CAPA / nonconformity flow, not the platform
   * Action Center (whose link would leak into the DPDP workspace). */
  hideActionPlan?: boolean;
  /** Checklist presentation. "accordion" = the classic category-rail + stacked
   * expandable cards (DPDP/SEBI). "master-detail" = searchable clause list +
   * live detail pane (ISO conformance, matching the SoA/Risk explorers). */
  checklistLayout?: "accordion" | "master-detail";
  /** Hide the "Submit for approval" + "Enhance with AI" header buttons. ISO
   * conformance hides them — sign-off lives in Management Review (clause 9.3)
   * and AI enrichment is a DPDP-style add-on not core to ISO conformance. */
  hideHeaderActions?: boolean;
  /** Label for the controls/checklist tab. ISO uses "Clause". When the DPDP
   * control library is present we default the chrome to "Controls". */
  checklistTabLabel?: string;
  /** When set, Roadmap + Coverage matrix join the tab strip; Checklist becomes
   * the merged Controls workspace (filters + inline answers). */
  controlCards?: ControlCard[];
  canEditControls?: boolean;
  controlsFramework?: string;
}) {
  const router = useRouter();
  const showControls = Boolean(controlCards && controlCards.length > 0);
  const controlsTabLabel = showControls
    ? checklistTabLabel === "Checklist"
      ? "Controls"
      : checklistTabLabel
    : checklistTabLabel;
  const [tab, setTab] = useState<AssessmentTab>(
    showControls ? "roadmap" : "checklist",
  );
  const [, startTransition] = useTransition();
  const [busy, setBusy] = useState(false);

  /** Runs a mutation, toasts the outcome and refreshes the server view. Resolves `true` on success. */
  async function mutate(
    fn: () => Promise<Response>,
    okMsg?: string,
  ): Promise<boolean> {
    setBusy(true);
    try {
      const res = await fn();
      if (!res.ok) {
        // Surface the server's specific reason (e.g. invalid URL, unsupported
        // file type, too large) instead of a generic failure — otherwise a
        // rejected evidence attach looks like it silently "didn't save".
        const body = await res.json().catch(() => null);
        throw new Error(body?.error || `Request failed (${res.status})`);
      }
      if (okMsg) toast.success(okMsg);
      startTransition(() => router.refresh());
      return true;
    } catch (e) {
      toast.error(
        e instanceof Error && e.message
          ? e.message
          : "Action failed. Please try again.",
      );
      return false;
    } finally {
      setBusy(false);
    }
  }

  const setStatus = (itemId: string, status: string) =>
    mutate(() =>
      fetch("/api/compliance/item", {
        method: "PATCH",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ itemId, status }),
      }),
    );

  const enhance = () =>
    mutate(
      () =>
        fetch(`/api/compliance/assessment/${view.id}/generate`, {
          method: "POST",
          credentials: "include",
          headers: { ...csrfHeaders() },
        }),
      "AI enrichment generated",
    );

  const submitForApproval = () =>
    mutate(
      () =>
        fetch(`/api/approvals`, {
          method: "POST",
          headers: { "content-type": "application/json", ...csrfHeaders() },
          body: JSON.stringify({
            kind: "assessment",
            targetType: "assessment",
            targetId: view.id,
          }),
        }),
      "Submitted for approval",
    );

  return (
    <div>
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <span
            aria-hidden
            className="bg-accent text-primary mt-0.5 grid h-11 w-11 shrink-0 place-items-center rounded-xl"
          >
            <ShieldCheck className="h-5 w-5" />
          </span>
          <div>
            {eyebrow && (
              <p className="text-primary text-xs font-bold tracking-[0.08em] uppercase">
                {eyebrow}
              </p>
            )}
            <h1 className="mt-1 text-3xl font-extrabold tracking-tight">
              {view.companyName}
            </h1>
            <div className="text-muted-foreground mt-2 flex flex-wrap items-center gap-2 text-sm">
              <span>
                {view.classification
                  ? ROLE_LABEL[view.classification.role]
                  : `${view.frameworks[0]?.name ?? "Compliance"} assessment`}
              </span>
              <span aria-hidden className="text-text-tertiary">
                ·
              </span>
              <span>{MATURITY_LABEL[view.maturityLevel]}</span>
              {view.blockedCount > 0 && (
                <StatusChip tone="risk" icon={<Ban />}>
                  {view.blockedCount} awaiting prerequisites
                </StatusChip>
              )}
              {view.aiGenerated ? (
                <StatusChip tone="ok" icon={<Sparkles />}>
                  AI-enhanced
                </StatusChip>
              ) : (
                <StatusChip tone="idle">Rule-based</StatusChip>
              )}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {!hideProgramLinks && (
            <Link
              href={`/reports/${view.id}`}
              className="rounded-btn border-border hover:bg-surface-muted inline-flex items-center gap-1.5 border px-3 py-2 text-sm font-semibold"
            >
              <ScrollText className="h-4 w-4" /> Reports
            </Link>
          )}
          {!hideHeaderActions && view.approvalsEntitled && (
            <Button
              onClick={submitForApproval}
              disabled={busy}
              variant="outline"
            >
              <Check className="h-4 w-4" /> Submit for approval
            </Button>
          )}
          {!hideHeaderActions && view.aiEntitled && (
            <Button onClick={enhance} disabled={busy} variant="secondary">
              <Sparkles className="h-4 w-4" />
              {view.aiGenerated ? "Regenerate with AI" : "Enhance with AI"}
            </Button>
          )}
        </div>
      </header>

      <Overview view={view} />

      {view.executiveSummary && (
        <Card className="border-primary/30 bg-accent/20 mt-6">
          <p className="text-muted-foreground text-xs font-bold tracking-wide uppercase">
            <Sparkles className="mr-1 inline h-3.5 w-3.5" /> Executive summary
          </p>
          <p className="mt-2 text-sm leading-relaxed">
            {view.executiveSummary}
          </p>
          {view.roadmap && view.roadmap.length > 0 && (
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {view.roadmap.map((p, i) => (
                <div
                  key={`${p.phase}-${i}`}
                  className="border-border bg-card rounded-lg border p-3.5"
                >
                  <span className="bg-primary/10 text-primary inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-bold">
                    Phase {p.phase}
                  </span>
                  <p className="mt-2 text-sm font-semibold">{p.title}</p>
                  <p className="text-muted-foreground mt-1 text-xs">
                    {p.focus}
                  </p>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* Sticky under WorkspaceHubTabs (outside the scroll pane). */}
      <div className="border-border bg-surface-muted sticky top-0 z-30 -mx-1 mt-8 border-b px-1">
        <div className="flex flex-wrap gap-1">
          {showControls && (
            <Tab active={tab === "roadmap"} onClick={() => setTab("roadmap")}>
              <Route className="h-4 w-4" /> Roadmap
            </Tab>
          )}
          <Tab active={tab === "checklist"} onClick={() => setTab("checklist")}>
            <ClipboardList className="h-4 w-4" /> {controlsTabLabel}
          </Tab>
          {showControls && (
            <Tab active={tab === "matrix"} onClick={() => setTab("matrix")}>
              <Grid3x3 className="h-4 w-4" /> Coverage matrix
            </Tab>
          )}
          {!hideActionPlan && (
            <Tab active={tab === "plan"} onClick={() => setTab("plan")}>
              <ScrollText className="h-4 w-4" /> Action plan
              {view.actionPlan.filter((e) => !e.accepted).length > 0 && (
                <span className="bg-danger/10 text-danger rounded-full px-1.5 py-0.5 text-[11px] font-bold tabular-nums">
                  {view.actionPlan.filter((e) => !e.accepted).length}
                </span>
              )}
            </Tab>
          )}
          <Tab
            active={tab === "classification"}
            onClick={() => setTab("classification")}
          >
            <ShieldCheck className="h-4 w-4" /> Classification
          </Tab>
        </div>
      </div>

      <div className="mt-6">
        {tab === "checklist" &&
          (checklistLayout === "master-detail" ? (
            <ChecklistMasterDetail
              view={view}
              onSetStatus={setStatus}
              mutate={mutate}
              busy={busy}
            />
          ) : (
            <Checklist
              view={view}
              onSetStatus={setStatus}
              mutate={mutate}
              busy={busy}
              framework={controlsFramework}
              showRegisterTools={showControls}
            />
          ))}
        {tab === "plan" && !hideActionPlan && (
          <ActionPlan
            view={view}
            mutate={mutate}
            busy={busy}
            taskCenterHref={taskCenterHref}
          />
        )}
        {tab === "classification" && (
          <Classification view={view} panel={classificationPanel} />
        )}
        {showControls &&
          controlCards &&
          (tab === "roadmap" || tab === "matrix") && (
            <ControlsBoard
              cards={controlCards}
              assessmentId={view.id}
              canEdit={canEditControls}
              framework={controlsFramework}
              embedded
              activeView={tab}
              hideViewToggle
            />
          )}
      </div>
    </div>
  );
}

function scoreBand(score: number): "ok" | "risk" | "bad" {
  if (score >= 70) return "ok";
  if (score >= 40) return "risk";
  return "bad";
}
const BAND_TEXT = {
  ok: "text-success",
  risk: "text-warning",
  bad: "text-danger",
};

function Overview({ view }: { view: AssessmentVM }) {
  const items = view.categories.flatMap((c) =>
    c.controls.flatMap((k) => k.items),
  );
  const answered = items.filter((i) => i.answered).length;
  const total = items.length;
  const answeredPct = total ? Math.round((answered / total) * 100) : 0;
  const band = scoreBand(view.readinessScore);
  const arc =
    band === "ok"
      ? "var(--success)"
      : band === "risk"
        ? "var(--warning)"
        : "var(--danger)";

  return (
    <StatRibbon
      className="mt-6"
      lead={
        <>
          <GaugeRing
            pct={view.readinessScore}
            size={92}
            thickness={0.12}
            arc={arc}
          >
            <span
              className={cn("text-xl font-bold tabular-nums", BAND_TEXT[band])}
            >
              {view.readinessScore}%
            </span>
          </GaugeRing>
          <div>
            <p className="text-text-tertiary text-[10px] font-semibold tracking-wide uppercase">
              Readiness
            </p>
            <p className="mt-0.5 text-sm font-semibold">
              {MATURITY_LABEL[view.maturityLevel]}
            </p>
          </div>
        </>
      }
      cells={[
        {
          label: "Questions answered",
          value: (
            <>
              {answered}
              <span className="text-muted-foreground text-base font-semibold">
                /{total}
              </span>
            </>
          ),
          delta: (
            <span className="text-text-tertiary text-xs font-medium">
              {answeredPct}% complete
            </span>
          ),
        },
        { label: "Effort", value: cap(view.effortLevel) },
        {
          label: "Timeline",
          value: view.estimatedDays ? `${view.estimatedDays} days` : "—",
        },
        { label: "Budget", value: view.budgetBand ?? "—" },
      ]}
    />
  );
}

function controlRollupStatus(
  items: ItemVM[],
): "implemented" | "in_progress" | "not_started" {
  if (items.length === 0) return "not_started";
  const done = items.filter(
    (i) => i.status === "implemented" || i.status === "na",
  ).length;
  if (done === items.length) return "implemented";
  const anyProgress = items.some((i) => i.status !== "not_implemented");
  return anyProgress ? "in_progress" : "not_started";
}

function Checklist({
  view,
  onSetStatus,
  mutate,
  busy,
  framework = "dpdp",
  showRegisterTools = false,
}: {
  view: AssessmentVM;
  onSetStatus: (itemId: string, status: string) => Promise<boolean>;
  mutate: (fn: () => Promise<Response>, okMsg?: string) => Promise<boolean>;
  busy: boolean;
  framework?: string;
  /** Search / status / evidence filters + CSV — from the former All controls tab. */
  showRegisterTools?: boolean;
}) {
  const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "implemented" | "in_progress" | "not_started" | "blocked"
  >("all");
  const [evidenceFilter, setEvidenceFilter] = useState<
    "all" | "has" | "missing"
  >("all");
  const [activeCat, setActiveCat] = useState<string | null>(null);

  const q = query.trim().toLowerCase();

  const filteredCategories = useMemo(() => {
    return view.categories
      .map((cat) => {
        const controls = cat.controls.filter((c) => {
          const rollup = controlRollupStatus(c.items);
          const hasEvidence = c.items.some((i) => i.evidence.length > 0);
          if (statusFilter === "blocked" && !c.blocked) return false;
          if (
            statusFilter !== "all" &&
            statusFilter !== "blocked" &&
            rollup !== statusFilter
          )
            return false;
          if (evidenceFilter === "has" && !hasEvidence) return false;
          if (evidenceFilter === "missing" && hasEvidence) return false;
          if (
            q &&
            !c.code.toLowerCase().includes(q) &&
            !c.title.toLowerCase().includes(q) &&
            !cat.name.toLowerCase().includes(q)
          )
            return false;
          return true;
        });
        return { ...cat, controls };
      })
      .filter((cat) => cat.controls.length > 0);
  }, [view.categories, q, statusFilter, evidenceFilter]);

  const totalControls = view.categories.reduce(
    (n, c) => n + c.controls.length,
    0,
  );
  const visibleControls = filteredCategories.reduce(
    (n, c) => n + c.controls.length,
    0,
  );

  const categoriesForRail = view.categories;

  // Sticky offsets: assessment hub tabs sit at top-0 of the page scroll pane
  // (~2.75rem). Toolbar sticks under them; category rail under the toolbar.
  const tabsH = "2.75rem";
  const toolbarTop = tabsH;
  const railTop = showRegisterTools ? `calc(${tabsH} + 3.5rem)` : tabsH;

  return (
    <div className="space-y-4">
      {showRegisterTools && (
        <div
          className="bg-surface-muted border-border/60 sticky z-20 -mx-1 space-y-3 border-b px-1 py-3"
          style={{ top: toolbarTop }}
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <div className="relative min-w-0 flex-1 sm:max-w-xs">
              <Search
                className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 h-4 w-4 -translate-y-1/2"
                aria-hidden
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search controls…"
                aria-label="Search controls"
                className="border-border bg-card rounded-btn h-9 w-full border pr-3 pl-8 text-sm font-medium"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(
                  e.target.value as
                    | "all"
                    | "implemented"
                    | "in_progress"
                    | "not_started"
                    | "blocked",
                )
              }
              aria-label="Filter by status"
              className="border-border bg-card rounded-btn h-9 border px-3 text-sm font-medium"
            >
              <option value="all">All statuses</option>
              <option value="implemented">Implemented</option>
              <option value="in_progress">In progress</option>
              <option value="not_started">Not started</option>
              <option value="blocked">Awaiting prerequisites</option>
            </select>
            <select
              value={evidenceFilter}
              onChange={(e) =>
                setEvidenceFilter(e.target.value as "all" | "has" | "missing")
              }
              aria-label="Filter by evidence"
              className="border-border bg-card rounded-btn h-9 border px-3 text-sm font-medium"
            >
              <option value="all">Any evidence</option>
              <option value="has">Has evidence</option>
              <option value="missing">Missing evidence</option>
            </select>
            <span className="text-muted-foreground text-sm sm:ml-auto">
              {visibleControls} of {totalControls}
            </span>
            <a
              href={`/api/controls-export?framework=${encodeURIComponent(framework)}`}
              className="border-border hover:bg-surface-muted bg-card inline-flex items-center justify-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-semibold"
            >
              <FileDown className="h-4 w-4" aria-hidden />
              Export CSV
            </a>
          </div>

          {/* Mobile category chips — stick with the toolbar */}
          <div className="flex gap-2 overflow-x-auto pb-0.5 lg:hidden">
            <button
              type="button"
              onClick={() => setActiveCat(null)}
              className={cn(
                "rounded-full border px-3 py-1 text-xs font-semibold whitespace-nowrap",
                activeCat === null
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border bg-card text-muted-foreground",
              )}
            >
              All
            </button>
            {categoriesForRail.map((cat) => {
              const items = cat.controls.flatMap((c) => c.items);
              const done = items.filter(
                (i) => i.status !== "not_implemented",
              ).length;
              return (
                <a
                  key={cat.name}
                  href={`#cat-${slug(cat.name)}`}
                  onClick={() => setActiveCat(cat.name)}
                  className={cn(
                    "rounded-full border px-3 py-1 text-xs font-semibold whitespace-nowrap",
                    activeCat === cat.name
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border bg-card text-muted-foreground",
                  )}
                >
                  {cat.name} · {done}/{items.length}
                </a>
              );
            })}
          </div>
        </div>
      )}

      <div className="lg:grid lg:grid-cols-[13rem_1fr] lg:gap-8">
        <nav
          className="bg-surface-muted mb-6 hidden lg:sticky lg:mb-0 lg:block lg:self-start lg:pb-4"
          style={{ top: railTop }}
        >
          <p className="text-muted-foreground mb-2 text-xs font-bold tracking-wide uppercase">
            Categories
          </p>
          <ul className="max-h-[calc(100dvh-12rem)] space-y-1 overflow-y-auto pr-1">
            {categoriesForRail.map((cat) => {
              const items = cat.controls.flatMap((c) => c.items);
              const done = items.filter(
                (i) => i.status !== "not_implemented",
              ).length;
              const pct = items.length
                ? Math.round((done / items.length) * 100)
                : 0;
              const visible = filteredCategories.some(
                (f) => f.name === cat.name,
              );
              return (
                <li key={cat.name}>
                  <a
                    href={`#cat-${slug(cat.name)}`}
                    className={cn(
                      "hover:bg-surface-muted block rounded-md px-2.5 py-1.5",
                      !visible && showRegisterTools && "opacity-40",
                    )}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="text-muted-foreground hover:text-foreground min-w-0 truncate text-sm">
                        {cat.name}
                      </span>
                      <span
                        className={cn(
                          "text-[11px] font-semibold tabular-nums",
                          pct === 100 ? "text-success" : "text-text-tertiary",
                        )}
                      >
                        {done}/{items.length}
                      </span>
                    </span>
                    <span className="bg-muted mt-1.5 block h-1 overflow-hidden rounded-full">
                      <span
                        className={cn(
                          "block h-full rounded-full transition-all",
                          pct === 100 ? "bg-success" : "bg-primary",
                        )}
                        style={{
                          width: `${Math.max(pct > 0 ? 4 : 0, pct)}%`,
                        }}
                      />
                    </span>
                  </a>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="space-y-8">
          {filteredCategories.length === 0 ? (
            <Card padded>
              <p className="text-muted-foreground text-sm">
                No controls match these filters.
              </p>
            </Card>
          ) : (
            filteredCategories.map((cat) => (
              <section
                key={cat.name}
                id={`cat-${slug(cat.name)}`}
                className="scroll-mt-36"
              >
                <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="text-lg font-bold">{cat.name}</h2>
                  <span className="text-text-tertiary text-xs font-medium tabular-nums">
                    {
                      cat.controls
                        .flatMap((c) => c.items)
                        .filter((i) => i.answered).length
                    }{" "}
                    of {cat.controls.flatMap((c) => c.items).length} answered ·{" "}
                    {cat.controls.length} control
                    {cat.controls.length === 1 ? "" : "s"}
                  </span>
                </div>
                <div className="space-y-3">
                  {cat.controls.map((c) => (
                    <div
                      key={c.id}
                      id={`ctrl-${c.code}`}
                      className="scroll-mt-36"
                    >
                      <ControlCard
                        control={c}
                        onSetStatus={onSetStatus}
                        mutate={mutate}
                        busy={busy}
                      />
                    </div>
                  ))}
                </div>
              </section>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

/** ISO/IEC 27001:2022 top-level management-system clause titles (clauses 4–10).
 *  The seeded category is generic ("ISO Clause N — Management System"); derive
 *  the real clause name from the control code (e.g. ISO-CL.10.1 → clause 10). */
const ISO_CLAUSE_TITLES: Record<number, string> = {
  4: "Context of the organization",
  5: "Leadership",
  6: "Planning",
  7: "Support",
  8: "Operation",
  9: "Performance evaluation",
  10: "Improvement",
};
function clauseGroup(
  code: string,
  fallback: string,
): { key: string; label: string } {
  const m = code.match(/CL\.(\d+)/i);
  const n = m ? Number(m[1]) : NaN;
  if (Number.isFinite(n) && ISO_CLAUSE_TITLES[n]) {
    return { key: `cl-${n}`, label: `Clause ${n} · ${ISO_CLAUSE_TITLES[n]}` };
  }
  return { key: fallback, label: fallback };
}

/** Premium master–detail checklist: searchable clause list on the left, the
 *  selected clause's questions + evidence on the right. Used by ISO conformance
 *  (matches the SoA / Risk explorers); reuses the same status/evidence handlers
 *  as the accordion layout. */
function ChecklistMasterDetail({
  view,
  onSetStatus,
  mutate,
  busy,
}: {
  view: AssessmentVM;
  onSetStatus: (itemId: string, status: string) => Promise<boolean>;
  mutate: (fn: () => Promise<Response>, okMsg?: string) => Promise<boolean>;
  busy: boolean;
}) {
  type Row = { control: ControlVM; category: string };
  const rows: Row[] = view.categories.flatMap((c) =>
    c.controls.map((control) => ({ control, category: c.name })),
  );
  const prog = (c: ControlVM) => {
    const done = c.items.filter(
      (i) => i.status === "implemented" || i.status === "na",
    ).length;
    const total = c.items.length;
    return { done, total, pct: total ? Math.round((done / total) * 100) : 0 };
  };

  return (
    <MasterDetail<Row>
      items={rows}
      getId={(r) => r.control.id}
      group={(r) => clauseGroup(r.control.code, r.category)}
      search={(r, q) =>
        r.control.code.toLowerCase().includes(q) ||
        r.control.title.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q)
      }
      searchPlaceholder="Search clauses…"
      renderRow={(r, active) => {
        const p = prog(r.control);
        const bar =
          p.pct >= 100
            ? "bg-success"
            : r.control.blocked || p.pct > 0
              ? "bg-warning"
              : "bg-border-strong";
        return (
          <div>
            <div className="flex items-center justify-between gap-2">
              <span
                className={cn(
                  "font-mono text-xs font-semibold",
                  active ? "text-primary" : "text-muted-foreground",
                )}
              >
                {r.control.code}
              </span>
              <span
                className={cn(
                  "text-[11px] font-semibold tabular-nums",
                  p.pct === 100 ? "text-success" : "text-text-tertiary",
                )}
              >
                {p.done}/{p.total}
              </span>
            </div>
            <p className="mt-0.5 line-clamp-2 text-sm font-medium">
              {r.control.title}
            </p>
            <span className="bg-muted mt-1.5 block h-1 overflow-hidden rounded-full">
              <span
                className={cn("block h-full rounded-full transition-all", bar)}
                style={{ width: `${Math.max(p.pct > 0 ? 6 : 0, p.pct)}%` }}
              />
            </span>
          </div>
        );
      }}
      renderDetail={(r) => {
        const c = r.control;
        const p = prog(c);
        return (
          <div className="space-y-5 p-6">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-primary font-mono text-xs font-semibold">
                  {c.code}
                </span>
                {c.reference && <Badge variant="neutral">{c.reference}</Badge>}
                {c.blocked && (
                  <Badge variant="warning">
                    <Ban className="h-3 w-3" /> blocked by{" "}
                    {c.blockedBy.join(", ")}
                  </Badge>
                )}
                <span
                  className={cn(
                    "ml-auto text-xs font-semibold tabular-nums",
                    p.pct === 100 ? "text-success" : "text-text-tertiary",
                  )}
                >
                  {p.pct}%
                </span>
              </div>
              <h3 className="mt-1.5 text-lg font-bold tracking-tight">
                {c.title}
              </h3>
              <p className="text-text-tertiary mt-1 text-xs">
                {clauseGroup(c.code, r.category).label} · {c.items.length}{" "}
                question
                {c.items.length === 1 ? "" : "s"} · weight {c.riskWeight}
              </p>
              {c.description && (
                <p className="text-muted-foreground mt-3 text-sm leading-relaxed">
                  {c.description}
                </p>
              )}
            </div>
            {c.recommendation && (
              <div className="border-primary/30 bg-accent/20 rounded-lg border p-3.5">
                <p className="text-primary text-xs font-bold tracking-wide uppercase">
                  <Sparkles className="mr-1 inline h-3 w-3" /> Recommendation
                </p>
                <p className="mt-1 text-sm">{c.recommendation}</p>
                {c.guidance && (
                  <p className="text-muted-foreground mt-2 text-xs leading-relaxed">
                    {c.guidance}
                  </p>
                )}
              </div>
            )}
            <div className="space-y-3">
              {c.items.map((item) => (
                <ItemRow
                  key={item.id}
                  item={item}
                  blocked={c.blocked}
                  onSetStatus={onSetStatus}
                  mutate={mutate}
                  busy={busy}
                />
              ))}
            </div>
          </div>
        );
      }}
      emptyDetail={
        <div className="text-muted-foreground grid h-full place-items-center text-sm">
          Select a clause to assess its requirements.
        </div>
      }
    />
  );
}

function ControlCard({
  control,
  onSetStatus,
  mutate,
  busy,
}: {
  control: ControlVM;
  onSetStatus: (itemId: string, status: string) => Promise<boolean>;
  mutate: (fn: () => Promise<Response>, okMsg?: string) => Promise<boolean>;
  busy: boolean;
}) {
  const [open, setOpen] = useState(false);
  const answered = control.items.filter((i) => i.answered).length;
  const done = control.items.filter(
    (i) => i.status === "implemented" || i.status === "na",
  ).length;
  const pct = control.items.length
    ? Math.round((done / control.items.length) * 100)
    : 0;
  const evidenceCount = control.items.reduce(
    (n, i) => n + i.evidence.length,
    0,
  );
  const rollup = controlRollupStatus(control.items);
  const statusTone =
    rollup === "implemented" ? "ok" : rollup === "in_progress" ? "risk" : "bad";
  const statusLabel =
    rollup === "implemented"
      ? "Implemented"
      : rollup === "in_progress"
        ? "In progress"
        : "Not started";

  const pctTone: "ok" | "risk" | "primary" =
    pct >= 100 ? "ok" : pct > 0 ? "risk" : "primary";
  const railClass =
    pct >= 100
      ? "bg-success"
      : control.blocked
        ? "bg-warning"
        : pct > 0
          ? "bg-warning"
          : "bg-border-strong";

  return (
    <Card padded={false} className="relative overflow-hidden pl-1.5">
      <span
        aria-hidden
        className={cn("absolute top-0 bottom-0 left-0 w-1.5", railClass)}
      />
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="hover:bg-surface-muted flex w-full items-center gap-3 px-4 py-3.5 text-left sm:px-5 sm:py-4"
      >
        <ChevronDown
          className={cn(
            "text-muted-foreground h-4 w-4 shrink-0 transition",
            open && "rotate-180",
          )}
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-text-tertiary text-[11px] font-semibold tracking-wide uppercase">
              {control.code}
            </span>
            <span className="font-semibold">{control.title}</span>
            {control.reference && (
              <Badge variant="neutral">{control.reference}</Badge>
            )}
            {control.blocked && (
              <Badge variant="warning">
                <Ban className="h-3 w-3" /> blocked by{" "}
                {control.blockedBy.join(", ")}
              </Badge>
            )}
          </div>
          <p className="text-muted-foreground mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
            <span>
              {answered}/{control.items.length} answered
            </span>
            <span className="inline-flex items-center gap-1">
              <Paperclip className="h-3 w-3" aria-hidden />
              {evidenceCount} evidence
            </span>
            {control.owner && (
              <span className="inline-flex items-center gap-1">
                <User className="h-3 w-3" aria-hidden />
                {control.owner}
              </span>
            )}
            <span>weight {control.riskWeight}</span>
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-2 sm:flex-row sm:items-center sm:gap-3">
          <StatusChip tone={statusTone} className="hidden sm:inline-flex">
            {statusLabel}
          </StatusChip>
          <div className="hidden items-center gap-2 md:flex">
            <span className="text-muted-foreground w-9 text-right text-xs font-semibold tabular-nums">
              {pct}%
            </span>
            <div className="w-20">
              <Progress value={pct} tone={pctTone} />
            </div>
          </div>
        </div>
      </button>

      {open && (
        <div className="border-border space-y-5 border-t px-4 py-4 sm:px-5">
          <div className="flex flex-wrap items-center gap-2 sm:hidden">
            <StatusChip tone={statusTone}>{statusLabel}</StatusChip>
          </div>
          <p className="text-muted-foreground text-sm">{control.description}</p>
          {control.recommendation && (
            <div className="border-primary/30 bg-accent/20 rounded-lg border p-3.5">
              <p className="text-primary text-xs font-bold tracking-wide uppercase">
                <Sparkles className="mr-1 inline h-3 w-3" /> Recommendation
              </p>
              <p className="mt-1 text-sm">{control.recommendation}</p>
              {control.guidance && (
                <p className="text-muted-foreground mt-2 text-xs leading-relaxed">
                  {control.guidance}
                </p>
              )}
            </div>
          )}
          {control.items.map((item) => (
            <ItemRow
              key={item.id}
              item={item}
              blocked={control.blocked}
              onSetStatus={onSetStatus}
              mutate={mutate}
              busy={busy}
            />
          ))}
        </div>
      )}
    </Card>
  );
}

function ItemRow({
  item,
  blocked,
  onSetStatus,
  mutate,
  busy,
}: {
  item: ItemVM;
  blocked: boolean;
  onSetStatus: (itemId: string, status: string) => Promise<boolean>;
  mutate: (fn: () => Promise<Response>, okMsg?: string) => Promise<boolean>;
  busy: boolean;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [linkOpen, setLinkOpen] = useState(false);

  // Optimistic status: the server view only catches up after a full
  // router.refresh() of the whole assessment, which can take seconds on a
  // large framework — without this the click looks like it did nothing.
  // `base` remembers the server status the optimistic value was chosen
  // against; once the refreshed props move on, the optimistic value expires.
  const [pending, setPending] = useState<{
    status: string;
    base: string;
  } | null>(null);
  // No pill is highlighted until the question has actually been answered —
  // the default status is not an answer.
  const shownStatus =
    pending && pending.base === item.status
      ? pending.status
      : item.answered
        ? item.status
        : null;
  const chooseStatus = async (status: string) => {
    if (status === shownStatus) return;
    setPending({ status, base: item.status });
    const ok = await onSetStatus(item.id, status);
    if (!ok) setPending(null);
  };

  const submitLink = async (url: string) => {
    let succeeded = false;
    await mutate(async () => {
      const res = await fetch(`/api/compliance/item/${item.id}/evidence`, {
        method: "POST",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ kind: "link", url }),
      });
      if (res.ok) succeeded = true;
      return res;
    }, "Evidence linked");
    if (succeeded) setLinkOpen(false);
  };

  const addFile = (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    mutate(
      () =>
        fetch(`/api/compliance/item/${item.id}/evidence`, {
          method: "POST",
          headers: { ...csrfHeaders() },
          body: fd,
        }),
      "Evidence attached",
    );
  };

  return (
    <div className="border-border bg-surface-muted/40 rounded-lg border p-3.5">
      <p className="text-sm font-medium">
        {item.text}
        {item.evidenceRequired && (
          <span
            className="text-primary ml-1.5 text-xs"
            title="Evidence expected"
          >
            ★
          </span>
        )}
      </p>
      {item.helpText && (
        <p className="text-muted-foreground mt-1 text-xs">{item.helpText}</p>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {STATUSES.map((s) => (
          <button
            key={s.key}
            type="button"
            disabled={busy}
            aria-pressed={shownStatus === s.key}
            onClick={() => void chooseStatus(s.key)}
            className={cn(
              "rounded-full border px-3 py-1 text-xs font-semibold transition disabled:opacity-50",
              shownStatus === s.key
                ? statusActiveClass(s.key)
                : "border-border hover:bg-surface-muted",
            )}
          >
            {s.label}
          </button>
        ))}
        {blocked && (
          <span
            className="text-warning inline-flex items-center gap-1 text-xs"
            title="A prerequisite control is not yet in place. You can still answer this question."
          >
            <Ban className="h-3 w-3" /> prerequisite pending
          </span>
        )}
        {!item.answered && !pending && (
          <span className="text-muted-foreground text-xs">
            Not answered yet
          </span>
        )}
      </div>

      {/* Evidence */}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {item.evidence.map((e) => (
          <EvidenceChip key={e.id} evidence={e} mutate={mutate} busy={busy} />
        ))}
        <button
          type="button"
          onClick={() => setLinkOpen(true)}
          disabled={busy}
          className="border-border hover:bg-surface-muted inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs disabled:opacity-50"
        >
          <Link2 className="h-3 w-3" /> Add link
        </button>
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={busy}
          className="border-border hover:bg-surface-muted inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs disabled:opacity-50"
        >
          <Paperclip className="h-3 w-3" /> Attach file
        </button>
        <input
          ref={fileRef}
          type="file"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) addFile(f);
            e.target.value = "";
          }}
        />
      </div>

      <EvidenceLinkModal
        open={linkOpen}
        busy={busy}
        onClose={() => setLinkOpen(false)}
        onSubmit={submitLink}
      />
    </div>
  );
}

function EvidenceChip({
  evidence,
  mutate,
  busy,
}: {
  evidence: EvidenceVM;
  mutate: (fn: () => Promise<Response>, okMsg?: string) => Promise<boolean>;
  busy: boolean;
}) {
  const tone =
    evidence.status === "verified"
      ? "bg-success/12 text-success"
      : evidence.status === "rejected"
        ? "bg-danger/12 text-danger"
        : "bg-surface-muted text-muted-foreground";
  const label = evidence.fileName ?? evidence.url ?? "evidence";
  const setStatus = (status: string) =>
    mutate(
      () =>
        fetch(`/api/compliance/evidence/${evidence.id}`, {
          method: "PATCH",
          headers: { "content-type": "application/json", ...csrfHeaders() },
          body: JSON.stringify({ status }),
        }),
      `Evidence ${status}`,
    );
  const remove = () =>
    mutate(
      () =>
        fetch(`/api/compliance/evidence/${evidence.id}`, {
          method: "DELETE",
          headers: csrfHeaders(),
        }),
      "Evidence removed",
    );

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs",
        tone,
      )}
    >
      {evidence.kind === "link" ? (
        <Link2 className="h-3 w-3" />
      ) : (
        <Paperclip className="h-3 w-3" />
      )}
      <a
        href={
          evidence.kind === "link"
            ? (evidence.url ?? "#")
            : `/api/compliance/evidence/${evidence.id}/file`
        }
        target="_blank"
        rel="noopener noreferrer"
        className="max-w-[12rem] truncate underline-offset-2 hover:underline"
      >
        {label}
      </a>
      <span className="opacity-70">· {evidence.status}</span>
      <button
        type="button"
        title="Verify"
        disabled={busy}
        onClick={() => setStatus("verified")}
        className="hover:text-success"
      >
        <Check className="h-3 w-3" />
      </button>
      <button
        type="button"
        title="Reject"
        disabled={busy}
        onClick={() => setStatus("rejected")}
        className="hover:text-danger"
      >
        <X className="h-3 w-3" />
      </button>
      <button
        type="button"
        title="Remove"
        disabled={busy}
        onClick={remove}
        className="hover:text-danger"
      >
        <Trash2 className="h-3 w-3" />
      </button>
    </span>
  );
}

function ActionPlan({
  view,
  mutate,
  busy,
  taskCenterHref,
}: {
  view: AssessmentVM;
  mutate: (fn: () => Promise<Response>, okMsg?: string) => Promise<boolean>;
  busy: boolean;
  taskCenterHref: string;
}) {
  const [selected, setSelected] = useState<string[]>([]);
  const pending = view.actionPlan.filter((e) => !e.accepted);

  const toggle = (id: string) =>
    setSelected((s) =>
      s.includes(id) ? s.filter((x) => x !== id) : [...s, id],
    );

  const accept = (controlIds: string[]) => {
    if (!controlIds.length) return;
    mutate(
      () =>
        fetch(`/api/compliance/assessment/${view.id}/action-plan/accept`, {
          method: "POST",
          headers: { "content-type": "application/json", ...csrfHeaders() },
          body: JSON.stringify({ controlIds }),
        }),
      "Remediation tasks created",
    ).then(() => setSelected([]));
  };

  if (view.actionPlan.length === 0) {
    return (
      <Card className="flex flex-col items-center gap-2 py-12 text-center">
        <span className="bg-success/12 text-success grid h-12 w-12 place-items-center rounded-full text-xl">
          ✓
        </span>
        <p className="font-semibold">No open gaps</p>
        <p className="text-muted-foreground text-sm">
          Every in-scope control is implemented — nothing to action.
        </p>
      </Card>
    );
  }

  const highCount = pending.filter((e) => e.priority === "high").length;
  const blockedCount = pending.filter((e) => e.blocked).length;
  const acceptedCount = view.actionPlan.length - pending.length;

  return (
    <Card padded={false} className="overflow-hidden">
      <div className="border-border flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm font-semibold">Management action plan</p>
          <StatusChip tone={pending.length ? "risk" : "ok"}>
            {pending.length} open
          </StatusChip>
          {highCount > 0 && (
            <StatusChip tone="bad">{highCount} high priority</StatusChip>
          )}
          {blockedCount > 0 && (
            <StatusChip tone="risk">{blockedCount} blocked</StatusChip>
          )}
          {acceptedCount > 0 && (
            <StatusChip tone="ok">{acceptedCount} tasked</StatusChip>
          )}
          <Link
            href={taskCenterHref}
            className="text-primary inline-flex items-center gap-1 text-sm font-semibold hover:underline"
          >
            View tasks <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="secondary"
            disabled={busy || !selected.length}
            onClick={() => accept(selected)}
          >
            Accept selected
          </Button>
          <Button
            size="sm"
            disabled={busy || !pending.length}
            onClick={() => accept(pending.map((e) => e.controlId))}
          >
            Accept all → tasks
          </Button>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-muted-foreground bg-surface-muted text-left text-xs uppercase">
            <tr>
              <th className="w-8 px-4 py-2" />
              <th className="px-2 py-2">Priority</th>
              <th className="px-2 py-2">Activity</th>
              <th className="px-2 py-2">Owner</th>
              <th className="px-2 py-2">Due</th>
              <th className="px-4 py-2">Status</th>
            </tr>
          </thead>
          <tbody>
            {view.actionPlan.map((e) => (
              <tr
                key={e.controlId}
                className={cn(
                  "border-border hover:bg-surface-muted/60 border-t transition-colors",
                  e.accepted && "bg-success/[0.04]",
                )}
              >
                <td className="px-4 py-2.5">
                  <input
                    type="checkbox"
                    className="h-4 w-4"
                    disabled={e.accepted || busy}
                    checked={selected.includes(e.controlId)}
                    onChange={() => toggle(e.controlId)}
                  />
                </td>
                <td className="px-2 py-2.5">
                  <Badge variant={PRIORITY_VARIANT[e.priority]}>
                    {cap(e.priority)}
                  </Badge>
                </td>
                <td className="px-2 py-2.5 font-medium">
                  {e.activity}
                  {e.blocked && (
                    <span className="text-warning ml-2 text-xs">
                      ⛔ blocked
                    </span>
                  )}
                </td>
                <td className="text-muted-foreground px-2 py-2.5">
                  {e.ownerRole ?? "—"}
                </td>
                <td className="text-muted-foreground px-2 py-2.5 tabular-nums">
                  {e.dueInDays} days
                </td>
                <td className="px-4 py-2.5">
                  {e.accepted ? (
                    <span className="text-success inline-flex items-center gap-1 text-xs font-semibold">
                      <Check className="h-3 w-3" /> task created
                    </span>
                  ) : (
                    <span className="text-muted-foreground text-xs">open</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function Classification({
  view,
  panel,
}: {
  view: AssessmentVM;
  panel?: ClassificationPanel;
}) {
  // Framework-provided classification (e.g. SEBI RE category + graded scope)
  // replaces the DPDP fiduciary layout entirely.
  if (panel) {
    return (
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="relative overflow-hidden pl-7">
          <span
            aria-hidden
            className="bg-primary absolute top-0 bottom-0 left-0 w-1.5"
          />
          <p className="text-muted-foreground text-xs font-bold tracking-wide uppercase">
            {panel.title}
          </p>
          <p className="mt-2 text-xl font-bold">{panel.label}</p>
          {panel.note && (
            <p className="text-muted-foreground mt-3 text-sm leading-relaxed">
              {panel.note}
            </p>
          )}
        </Card>
        <Card>
          <p className="text-muted-foreground text-xs font-bold tracking-wide uppercase">
            Scope
          </p>
          <dl className="mt-3 space-y-2 text-sm">
            {panel.rows.map((r) => (
              <Row key={r.label} label={r.label} value={r.value} />
            ))}
          </dl>
        </Card>
      </div>
    );
  }

  const hasScope =
    view.scope &&
    (view.scope.departments.length > 0 ||
      view.scope.dataCategories.length > 0 ||
      view.scope.processingActivities.length > 0 ||
      view.scope.thirdPartyTypes.length > 0);

  // Frameworks without a fiduciary role (e.g. SEBI CSCRF) leave this empty —
  // show a graceful explanation rather than a bare "Not classified" card.
  if (!view.classification && !hasScope) {
    return (
      <Card className="flex flex-col items-center gap-2 py-12 text-center">
        <ShieldCheck className="text-muted-foreground h-8 w-8" />
        <p className="font-semibold">No entity classification</p>
        <p className="text-muted-foreground max-w-md text-sm">
          {view.frameworks[0]?.name ?? "This framework"} is scoped by your
          regulated-entity profile rather than a data-fiduciary role, so there
          is no classification to show here.
        </p>
      </Card>
    );
  }

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Card className="relative overflow-hidden pl-7">
        <span
          aria-hidden
          className="bg-primary absolute top-0 bottom-0 left-0 w-1.5"
        />
        <p className="text-muted-foreground text-xs font-bold tracking-wide uppercase">
          Entity classification
        </p>
        <p className="mt-2 text-xl font-bold">
          {view.classification
            ? ROLE_LABEL[view.classification.role]
            : "Not classified"}
        </p>
        {view.classification?.rationale && (
          <p className="text-muted-foreground mt-3 text-sm leading-relaxed">
            {view.classification.rationale}
          </p>
        )}
      </Card>
      {hasScope && view.scope && (
        <Card>
          <p className="text-muted-foreground text-xs font-bold tracking-wide uppercase">
            Scope
          </p>
          <ScopeList label="Departments" items={view.scope.departments} />
          <ScopeList
            label="Data categories"
            items={view.scope.dataCategories}
          />
          <ScopeList
            label="Processing activities"
            items={view.scope.processingActivities}
          />
          <ScopeList label="Third parties" items={view.scope.thirdPartyTypes} />
        </Card>
      )}
    </div>
  );
}

// ── small presentational helpers ─────────────────────────────
function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-semibold">{value}</dd>
    </div>
  );
}
function Tab({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1.5 border-b-2 px-4 py-2.5 text-sm font-semibold transition",
        active
          ? "border-primary text-primary"
          : "text-muted-foreground hover:text-foreground border-transparent",
      )}
    >
      {children}
    </button>
  );
}
function ScopeList({ label, items }: { label: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <div className="mt-3">
      <p className="text-sm font-semibold">{label}</p>
      <div className="mt-1 flex flex-wrap gap-1.5">
        {items.map((i) => (
          <span
            key={i}
            className="bg-surface-muted text-muted-foreground rounded-full px-2.5 py-0.5 text-xs"
          >
            {i}
          </span>
        ))}
      </div>
    </div>
  );
}
function statusActiveClass(status: string) {
  switch (status) {
    case "implemented":
      return "border-success bg-success/12 text-success";
    case "partial":
      return "border-warning bg-warning/12 text-warning";
    case "not_implemented":
      return "border-danger bg-danger/12 text-danger";
    default:
      return "border-border bg-surface-muted text-muted-foreground";
  }
}
function cap(s: string | null) {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : "—";
}
