"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import {
  ArrowLeft,
  Play,
  FileText,
  AlertTriangle,
  PencilLine,
  Landmark,
  ShieldCheck,
  Plus,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  StatusChip,
  Progress,
  JourneyStepper,
} from "@/components/ui";
import { Link, useRouter } from "@/i18n/navigation";
import { getFrameworkProduct, formatPriceInr } from "@/lib/framework-catalog";
import { csrfHeaders } from "@/lib/csrf";
import { ReadinessRing } from "../../compliance/ReadinessRing";

type AssessmentRef = {
  id: string;
  framework: string;
  readiness: number;
  createdAt: string;
};
type Sebi = {
  entitled: boolean;
  reTypes: { key: string; label: string }[];
  profile: { reType: string; reCategory: string; categoryLabel: string } | null;
};
type Summary = {
  readiness: number;
  maturity: string;
  openGaps: number;
  blocked: number;
  effort: string | null;
  estimatedDays: number | null;
  budgetBand: string | null;
  topRisks: { control: string; rating: string }[];
  remediationOpen: number;
  remediationTotal: number;
} | null;

const RATING_VARIANT = {
  high: "danger",
  med: "warning",
  low: "neutral",
} as const;

type FrameworkOption = {
  key: string;
  seatsLeft: number;
  assigned: boolean;
};

type FrameworkKey = "dpdp" | "sebi_cscrf";
type FrameworkStatus = {
  exists: boolean;
  assessmentId: string | null;
  readinessScore: number | null;
};
type FrameworkState = Record<FrameworkKey, FrameworkStatus>;

/**
 * White-label report download for a specific framework's assessment. Styled to
 * match Button size="sm" height; it's a plain <a> (API download route), not an
 * in-app Link.
 */
function ReportLink({
  clientOrgId,
  assessmentId,
}: {
  clientOrgId: string;
  assessmentId: string;
}) {
  return (
    <a
      href={`/api/consultant/clients/${clientOrgId}/report?assessmentId=${assessmentId}`}
      className="rounded-btn border-border hover:bg-surface-muted inline-flex h-9 items-center gap-1.5 border px-3.5 text-sm font-medium"
    >
      <FileText className="h-4 w-4" /> Report
    </a>
  );
}

/**
 * One framework tile in the picker (S43). DPDP and SEBI CSCRF render as two
 * distinct peer tiles; selecting a framework opens its individual assessment
 * (existing → link to the editor; none yet → create + open). DPDP is always
 * available; SEBI surfaces its prerequisite chain (assign license → RE profile
 * → run) inline via a JourneyStepper.
 */
function FrameworkTile({
  fwKey,
  clientOrgId,
  sebi,
  frameworks,
  state,
  busy,
  reType,
  reCategory,
  setReType,
  setReCategory,
  runAssessment,
  saveSebiProfile,
  toggleFramework,
}: {
  fwKey: FrameworkKey;
  clientOrgId: string;
  sebi: Sebi;
  frameworks: FrameworkOption[];
  state: FrameworkStatus;
  busy: boolean;
  reType: string;
  reCategory: string;
  setReType: (v: string) => void;
  setReCategory: (v: string) => void;
  runAssessment: (framework: FrameworkKey) => void;
  saveSebiProfile: () => void;
  toggleFramework: (fw: FrameworkOption) => void;
}) {
  const product = getFrameworkProduct(fwKey);
  if (!product) return null;
  const score = state.readinessScore ?? 0;
  const tone = score >= 80 ? "ok" : score >= 45 ? "risk" : "bad";
  const isDpdp = fwKey === "dpdp";

  // The consultant's SEBI license seat (undefined → they hold no SEBI license at
  // all, so they cannot self-assign).
  const sebiFw = frameworks.find((f) => f.key === "sebi_cscrf");

  // An existing assessment means the chain was completed — show every step done
  // even if the license later lapsed (the assessment + profile survive a revoke).
  const sebiSteps: { label: string; state: "done" | "current" | "todo" }[] = [
    {
      label: "Assign license",
      state: sebi.entitled || state.exists ? "done" : "current",
    },
    {
      label: "RE profile",
      state: state.exists
        ? "done"
        : !sebi.entitled
          ? "todo"
          : sebi.profile
            ? "done"
            : "current",
    },
    {
      label: "Run assessment",
      state: state.exists
        ? "done"
        : sebi.entitled && sebi.profile
          ? "current"
          : "todo",
    },
  ];

  // Status chip. An existing assessment always shows its readiness (even if the
  // SEBI license later lapsed); otherwise SEBI's gated states drive the chip.
  const chip =
    !isDpdp && state.exists && !sebi.entitled ? (
      <StatusChip tone="idle">License lapsed · {score}%</StatusChip>
    ) : state.exists ? (
      <StatusChip tone={score >= 80 ? "ok" : "risk"}>
        {score >= 80 ? `Ready · ${score}%` : `In progress · ${score}%`}
      </StatusChip>
    ) : !isDpdp && !sebi.entitled ? (
      <StatusChip tone="idle">Not licensed</StatusChip>
    ) : !isDpdp && !sebi.profile ? (
      <StatusChip tone="idle">Setup needed</StatusChip>
    ) : (
      <StatusChip tone="idle">Not started</StatusChip>
    );

  return (
    <Card className="flex min-h-[19rem] flex-col">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="bg-accent text-primary grid h-10 w-10 shrink-0 place-items-center rounded-lg">
            {isDpdp ? (
              <ShieldCheck className="h-5 w-5" />
            ) : (
              <Landmark className="h-5 w-5" />
            )}
          </span>
          <div>
            <h2 className="text-base leading-tight font-bold">
              {product.name}
            </h2>
            <p className="text-muted-foreground mt-0.5 text-xs">
              {product.whoMustComply[0]}
            </p>
          </div>
        </div>
        {chip}
      </div>

      <div className="text-text-tertiary mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
        <span>{product.controls} controls</span>
        <span aria-hidden>·</span>
        <span>~{product.readinessDays}-day readiness</span>
        <Badge variant={isDpdp ? "success" : "neutral"}>
          {formatPriceInr(product.priceInr)}
        </Badge>
      </div>

      {state.exists && (
        <div className="mt-4">
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="text-muted-foreground font-medium">Readiness</span>
            <span className="font-bold tabular-nums">{score}%</span>
          </div>
          <Progress
            value={score}
            tone={tone}
            label={`${product.name} readiness`}
          />
        </div>
      )}

      {isDpdp ? (
        <p className="text-muted-foreground mt-3 text-sm">
          Always available on the base plan. Open it to answer controls, attach
          evidence and track readiness.
        </p>
      ) : (
        <>
          <div className="mt-4">
            <JourneyStepper steps={sebiSteps} />
          </div>
          {state.exists ? (
            sebi.profile ? (
              <p className="text-muted-foreground mt-3 text-sm">
                <span className="text-foreground font-semibold">
                  {sebi.profile.categoryLabel}
                </span>{" "}
                · self-declared
                {!sebi.entitled && " · license lapsed"}
              </p>
            ) : null
          ) : !sebi.entitled ? (
            <div className="border-border bg-surface-muted rounded-card mt-4 border p-3">
              <p className="text-muted-foreground text-sm">
                {sebiFw
                  ? "SEBI CSCRF isn’t licensed for this client yet — assign a seat to begin."
                  : "SEBI CSCRF isn’t in your license pool. Ask your administrator to issue a SEBI license."}
              </p>
            </div>
          ) : !sebi.profile ? (
            <div className="border-border bg-surface-muted rounded-card mt-4 border p-3">
              <p className="text-muted-foreground mb-2 text-sm">
                Set the client&apos;s regulated-entity profile — its CSCRF
                category drives the graded scope of standards.
              </p>
              <div className="flex flex-col gap-3">
                <label className="text-text-tertiary flex flex-col gap-1 text-xs">
                  RE type
                  <select
                    value={reType}
                    onChange={(e) => setReType(e.target.value)}
                    className="border-border bg-card w-full rounded-md border px-3 py-2 text-sm"
                  >
                    <option value="">Select…</option>
                    {sebi.reTypes.map((t) => (
                      <option key={t.key} value={t.key}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-text-tertiary flex flex-col gap-1 text-xs">
                  CSCRF category
                  <select
                    value={reCategory}
                    onChange={(e) => setReCategory(e.target.value)}
                    className="border-border bg-card w-full rounded-md border px-3 py-2 text-sm"
                  >
                    <option value="">Select…</option>
                    <option value="mii">
                      Market Infrastructure Institution
                    </option>
                    <option value="qualified">Qualified RE</option>
                    <option value="mid_size">Mid-size RE</option>
                    <option value="small_size">Small-size RE</option>
                    <option value="self_certification">
                      Self-certification RE
                    </option>
                  </select>
                </label>
              </div>
              <p
                id="sebi-profile-hint"
                className="text-text-tertiary mt-2 text-xs"
              >
                Select RE type and category to continue.
              </p>
            </div>
          ) : (
            <p className="text-muted-foreground mt-3 text-sm">
              <span className="text-foreground font-semibold">
                {sebi.profile.categoryLabel}
              </span>{" "}
              · self-declared
            </p>
          )}
        </>
      )}

      <div className="mt-auto flex flex-wrap gap-2 pt-4">
        {isDpdp ? (
          state.exists && state.assessmentId ? (
            <>
              <Button
                href={`/consultant/${clientOrgId}/assessment/${state.assessmentId}`}
                variant="primary"
                size="sm"
              >
                <PencilLine className="h-4 w-4" /> Open assessment
              </Button>
              <ReportLink
                clientOrgId={clientOrgId}
                assessmentId={state.assessmentId}
              />
            </>
          ) : (
            <Button
              variant="primary"
              size="sm"
              disabled={busy}
              onClick={() => runAssessment("dpdp")}
            >
              <Play className="h-4 w-4" />{" "}
              {busy ? "Starting…" : "Start assessment"}
            </Button>
          )
        ) : state.exists && state.assessmentId ? (
          // An assessment exists → always openable, even if the license lapsed.
          <>
            <Button
              href={`/consultant/${clientOrgId}/assessment/${state.assessmentId}`}
              variant="primary"
              size="sm"
            >
              <PencilLine className="h-4 w-4" /> Open assessment
            </Button>
            <ReportLink
              clientOrgId={clientOrgId}
              assessmentId={state.assessmentId}
            />
          </>
        ) : !sebi.entitled ? (
          sebiFw && sebiFw.seatsLeft > 0 ? (
            <Button
              variant="secondary"
              size="sm"
              disabled={busy}
              onClick={() => toggleFramework(sebiFw)}
            >
              <Plus className="h-4 w-4" /> Assign SEBI license
            </Button>
          ) : (
            <Button variant="secondary" size="sm" disabled>
              <Plus className="h-4 w-4" />{" "}
              {sebiFw ? "No seats available" : "Awaiting SEBI license"}
            </Button>
          )
        ) : !sebi.profile ? (
          <Button
            variant="secondary"
            size="sm"
            disabled={busy || !reType || !reCategory}
            onClick={saveSebiProfile}
            aria-describedby="sebi-profile-hint"
          >
            Save RE profile
          </Button>
        ) : (
          <Button
            variant="primary"
            size="sm"
            disabled={busy}
            onClick={() => runAssessment("sebi_cscrf")}
          >
            <Play className="h-4 w-4" />{" "}
            {busy ? "Starting…" : "Start assessment"}
          </Button>
        )}
      </div>
    </Card>
  );
}

export function ClientDelivery({
  clientOrgId,
  clientName,
  consultantUserId,
  frameworks,
  sebi,
  frameworkState,
  assessments,
  summary,
}: {
  clientOrgId: string;
  clientName: string;
  consultantUserId: string;
  frameworks: FrameworkOption[];
  sebi: Sebi;
  frameworkState: FrameworkState;
  assessments: AssessmentRef[];
  summary: Summary;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [reType, setReType] = useState(sebi.profile?.reType ?? "");
  const [reCategory, setReCategory] = useState(sebi.profile?.reCategory ?? "");

  // Assign or revoke a framework license for this client. The picker only
  // surfaces the assign (POST) path today — there's no revoke affordance on the
  // delivery page (revoke lives in the admin license manager) — but the handler
  // stays generic so a future revoke control can reuse it.
  async function toggleFramework(fw: FrameworkOption) {
    setBusy(true);
    try {
      const res = await fetch("/api/consultant/assign", {
        method: fw.assigned ? "DELETE" : "POST",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        credentials: "include",
        body: JSON.stringify({
          consultantUserId,
          clientOrgId,
          frameworkKey: fw.key,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Failed");
      toast.success(fw.assigned ? "Framework revoked" : "Framework assigned");
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function runAssessment(framework: "dpdp" | "sebi_cscrf") {
    setBusy(true);
    try {
      const res = await fetch(`/api/consultant/clients/${clientOrgId}/assess`, {
        method: "POST",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        credentials: "include",
        body: JSON.stringify({
          framework,
          industrySector: "Financial services",
          likelySDF: true,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Failed");
      toast.success("Assessment created for client");
      if (data.assessmentId) {
        router.push(
          `/consultant/${clientOrgId}/assessment/${data.assessmentId}`,
        );
      } else {
        router.refresh();
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not run assessment.");
    } finally {
      setBusy(false);
    }
  }

  async function saveSebiProfile() {
    if (!reType || !reCategory) return;
    setBusy(true);
    try {
      const res = await fetch(
        `/api/consultant/clients/${clientOrgId}/sebi-profile`,
        {
          method: "POST",
          headers: { "content-type": "application/json", ...csrfHeaders() },
          credentials: "include",
          body: JSON.stringify({ reType, reCategory }),
        },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Failed");
      toast.success("SEBI RE profile saved");
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  // Shared props for both framework tiles (handlers + form state live here).
  const tileShared = {
    clientOrgId,
    sebi,
    frameworks,
    busy,
    reType,
    reCategory,
    setReType,
    setReCategory,
    runAssessment,
    saveSebiProfile,
    toggleFramework,
  };

  return (
    <div>
      <Link
        href="/consultant"
        className="text-muted-foreground hover:text-foreground mb-4 inline-flex items-center gap-1.5 text-sm"
      >
        <ArrowLeft className="h-4 w-4" /> All clients
      </Link>

      <div>
        <p className="text-muted-foreground text-xs font-bold tracking-wide uppercase">
          Client delivery
        </p>
        <h1 className="text-3xl font-extrabold tracking-tight">{clientName}</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Choose a framework to open its assessment.
        </p>
      </div>

      {/* Framework picker (S43) — DPDP + SEBI CSCRF as two distinct tiles;
          selecting one opens that framework's individual assessment. */}
      <div className="mt-6 grid gap-5 md:grid-cols-2">
        <FrameworkTile
          fwKey="dpdp"
          state={frameworkState.dpdp}
          {...tileShared}
        />
        <FrameworkTile
          fwKey="sebi_cscrf"
          state={frameworkState.sebi_cscrf}
          {...tileShared}
        />
      </div>

      {!summary ? (
        <Card className="mt-6 text-center">
          <p className="text-muted-foreground">
            No assessment yet. Run one to generate this client&apos;s readiness,
            gaps and remediation plan.
          </p>
        </Card>
      ) : (
        <>
          <div className="mt-6 grid gap-5 lg:grid-cols-3">
            <Card className="flex items-center gap-5">
              <ReadinessRing value={summary.readiness} size={88} />
              <div>
                <p className="text-muted-foreground text-xs font-bold tracking-wide uppercase">
                  Readiness
                </p>
                <p className="text-3xl font-extrabold">{summary.readiness}%</p>
                <p className="text-muted-foreground text-sm">
                  {summary.maturity}
                </p>
              </div>
            </Card>
            <Card>
              <p className="text-muted-foreground text-xs font-bold tracking-wide uppercase">
                Estimator
              </p>
              <dl className="mt-3 space-y-2 text-sm">
                <Row k="Effort" v={summary.effort ?? "—"} />
                <Row
                  k="Timeline"
                  v={
                    summary.estimatedDays
                      ? `${summary.estimatedDays} days`
                      : "—"
                  }
                />
                <Row k="Budget" v={summary.budgetBand ?? "—"} />
              </dl>
            </Card>
            <Card>
              <p className="text-muted-foreground text-xs font-bold tracking-wide uppercase">
                Delivery
              </p>
              <dl className="mt-3 space-y-2 text-sm">
                <Row k="Open gaps" v={String(summary.openGaps)} />
                <Row k="Blocked" v={String(summary.blocked)} />
                <Row
                  k="Remediation"
                  v={`${summary.remediationTotal - summary.remediationOpen}/${summary.remediationTotal} closed`}
                />
              </dl>
            </Card>
          </div>

          <Card className="mt-5">
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <AlertTriangle className="h-5 w-5" /> Top risks
            </h2>
            {summary.topRisks.length === 0 ? (
              <p className="text-muted-foreground mt-3 text-sm">
                None open. 🎉
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {summary.topRisks.map((r) => (
                  <li
                    key={r.control}
                    className="flex items-center justify-between gap-3 text-sm"
                  >
                    <span className="min-w-0 truncate">{r.control}</span>
                    <Badge
                      variant={
                        RATING_VARIANT[r.rating as keyof typeof RATING_VARIANT]
                      }
                    >
                      {r.rating.toUpperCase()}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </>
      )}

      <Card className="mt-5" padded={false}>
        <div className="border-border border-b px-5 py-3 text-sm font-semibold">
          Assessments ({assessments.length})
        </div>
        {assessments.length === 0 ? (
          <p className="text-muted-foreground px-5 py-4 text-sm">None yet.</p>
        ) : (
          <ul className="divide-border divide-y">
            {assessments.map((a) => (
              <li
                key={a.id}
                className="flex items-center justify-between gap-3 px-5 py-3 text-sm"
              >
                <span className="min-w-0">
                  <Badge variant="neutral">{a.framework}</Badge>{" "}
                  <span className="text-muted-foreground">· {a.createdAt}</span>
                </span>
                <span className="flex items-center gap-3">
                  <Badge variant="neutral">{a.readiness}%</Badge>
                  <Link
                    href={`/consultant/${clientOrgId}/assessment/${a.id}`}
                    className="text-primary inline-flex items-center gap-1 font-semibold"
                  >
                    <PencilLine className="h-3.5 w-3.5" /> Fill
                  </Link>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between">
      <dt className="text-muted-foreground">{k}</dt>
      <dd className="font-semibold capitalize">{v}</dd>
    </div>
  );
}
