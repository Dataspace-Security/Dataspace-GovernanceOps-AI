import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";
import { Section, Button } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import {
  ArrowLeft,
  Check,
  CircleCheck,
  Circle,
  Download,
  Lock,
  RefreshCw,
} from "lucide-react";
import { getIsoWorkspace } from "@/lib/iso/queries";
import { IsoCertificateStep } from "./IsoCertificateStep";
import { IsoCertPlanPanel } from "./IsoCertPlanPanel";

export const dynamic = "force-dynamic";

type Tone = "ok" | "risk" | "bad";
type StepState = "done" | "current" | "upcoming";

const iso = (d: Date | null | undefined) =>
  d ? d.toISOString().slice(0, 10) : "";
const pct = (n: number, d: number) => (d <= 0 ? 0 : Math.round((n / d) * 100));
const pctTone = (p: number): Tone =>
  p >= 80 ? "ok" : p >= 50 ? "risk" : "bad";
const ARC: Record<Tone, string> = {
  ok: "var(--success)",
  risk: "var(--warning)",
  bad: "var(--danger)",
};

type ChecklistItem = {
  key: string;
  label: string;
  status: string;
  fixHref: string;
  fixLabel: string;
};

export default async function IsoCertificationPage() {
  const { orgId } = await requireOrg();
  if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
    return (
      <Section>
        <h1 className="text-3xl font-extrabold tracking-tight">
          Certification
        </h1>
        <p className="text-muted-foreground mt-2">
          ISO/IEC 27001 is not enabled for your organisation.
        </p>
        <Link href="/frameworks" className="mt-4 inline-block">
          <Button>Go to Framework Catalog</Button>
        </Link>
      </Section>
    );
  }

  const [cert, w] = await Promise.all([
    prisma.isoCertification.findUnique({ where: { orgId } }),
    getIsoWorkspace(orgId),
  ]);
  const stage1 = w.stage1;
  const stage2 = w.stage2;
  const fc = w.forecast;
  const stage = cert?.stage ?? "preparation";
  const certified = stage === "certified";

  // Current step: 0 Stage 1 · 1 Stage 2 · 2 Certificate · 3 Surveillance
  const current = certified
    ? 3
    : stage1.ready && stage2.ready
      ? 2
      : stage1.ready
        ? 1
        : 0;
  const stepState = (i: number): StepState =>
    certified || i < current ? "done" : i === current ? "current" : "upcoming";

  return (
    <div className="mx-auto w-full max-w-[72rem] px-4 py-7 sm:px-6">
      <Link
        href="/iso"
        className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 text-sm font-medium"
      >
        <ArrowLeft className="h-4 w-4" /> ISO workspace
      </Link>
      <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">
            Certification path
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            {certified
              ? "Certified — maintaining the surveillance & recertification cycle."
              : `You're on step ${current + 1} of 4 · target certified in ~${fc.certDays} days`}
          </p>
        </div>
        <a href="/api/iso/rtp" target="_blank" rel="noopener noreferrer">
          <Button size="sm" variant="secondary">
            <Download className="mr-1 h-4 w-4" /> Risk Treatment Plan
          </Button>
        </a>
      </div>

      <IsoCertPlanPanel />

      <div className="mt-6 flex flex-col">
        {/* Step 1 — Stage 1 */}
        <StepRow
          badge={stepState(0) === "done" ? <Check className="h-4 w-4" /> : "1"}
          state={stepState(0)}
        >
          <StageCard
            title="Stage 1 audit · documentation"
            subtitle={
              stepState(0) === "current"
                ? `Current step · ~${fc.stage1Days} days`
                : `~${fc.stage1Days} days · ${stage1.passed} / ${stage1.total} gates`
            }
            passed={stage1.passed}
            total={stage1.total}
            ready={stage1.ready}
            state={stepState(0)}
            items={stage1.items}
          />
        </StepRow>

        {/* Step 2 — Stage 2 */}
        <StepRow
          badge={stepState(1) === "done" ? <Check className="h-4 w-4" /> : "2"}
          state={stepState(1)}
        >
          <StageCard
            title="Stage 2 audit · effectiveness"
            subtitle={
              stepState(1) === "current"
                ? `Current step · ~${fc.stage2Days} days`
                : `~${fc.stage2Days} days · ${stage2.passed} / ${stage2.total} gates`
            }
            passed={stage2.passed}
            total={stage2.total}
            ready={stage2.ready}
            state={stepState(1)}
            items={stage2.items}
          />
        </StepRow>

        {/* Step 3 — Certificate */}
        <StepRow
          badge={
            stepState(2) === "done" ? (
              <Check className="h-4 w-4" />
            ) : stepState(2) === "current" ? (
              "3"
            ) : (
              <Lock className="h-3.5 w-3.5" />
            )
          }
          state={stepState(2)}
        >
          <IsoCertificateStep
            certified={certified}
            locked={stepState(2) === "upcoming"}
            initial={{
              stage,
              certBody: cert?.certBody ?? "",
              leadAuditor: cert?.leadAuditor ?? "",
              auditCycle: cert?.auditCycle ?? "",
              certNumber: cert?.certNumber ?? "",
              certifiedAt: iso(cert?.certifiedAt),
              expiresAt: iso(cert?.expiresAt),
              nextAuditDate: iso(cert?.nextAuditDate),
            }}
          />
        </StepRow>

        {/* Step 4 — Surveillance */}
        <StepRow
          badge={<RefreshCw className="h-3.5 w-3.5" />}
          state={certified ? "current" : "upcoming"}
          last
        >
          <div
            className={`rounded-card flex-1 p-4 ${
              certified
                ? "border-border bg-card border"
                : "border-border bg-surface-muted border border-dashed"
            }`}
          >
            <div className="flex items-start gap-3">
              <RefreshCw className="text-text-tertiary mt-0.5 h-5 w-5 shrink-0" />
              <div>
                <div className="font-semibold">
                  Surveillance &amp; recertification
                </div>
                <div className="text-text-tertiary text-xs">
                  Annual surveillance audits; full recertification every 3
                  years.
                  {cert?.nextAuditDate
                    ? ` Next audit ${iso(cert.nextAuditDate)}.`
                    : ""}
                </div>
              </div>
            </div>
          </div>
        </StepRow>
      </div>
    </div>
  );
}

const SPINE: Record<StepState, string> = {
  done: "bg-success/15 text-success",
  current: "bg-primary text-white",
  upcoming: "bg-card border-border text-text-tertiary border-2",
};

function StepRow({
  badge,
  state,
  last,
  children,
}: {
  badge: React.ReactNode;
  state: StepState;
  last?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="flex gap-3.5">
      <div className="flex shrink-0 flex-col items-center">
        <span
          className={`grid h-[30px] w-[30px] place-items-center rounded-full text-[13px] font-semibold ${SPINE[state]}`}
        >
          {badge}
        </span>
        {!last && <div className="bg-border mt-1 w-0.5 flex-1" />}
      </div>
      <div className="flex-1 pb-3.5">{children}</div>
    </div>
  );
}

function StageCard({
  title,
  subtitle,
  passed,
  total,
  ready,
  state,
  items,
}: {
  title: string;
  subtitle: string;
  passed: number;
  total: number;
  ready: boolean;
  state: StepState;
  items: ChecklistItem[];
}) {
  const gatesPct = pct(passed, total);
  const tone: Tone = ready ? "ok" : pctTone(gatesPct);
  const C = 263.9; // 2πr, r=42
  const chip =
    state === "current"
      ? "bg-accent text-accent-foreground"
      : state === "done"
        ? "bg-success-bg text-success"
        : "bg-surface-muted text-muted-foreground";
  const chipLabel =
    state === "done"
      ? "Complete"
      : state === "current"
        ? "In progress"
        : "Upcoming";

  return (
    <div
      className={`rounded-card bg-card p-5 ${state === "current" ? "border-primary border" : "border-border border"}`}
    >
      <div className="flex items-center gap-3">
        <svg viewBox="0 0 100 100" width="48" height="48" className="shrink-0">
          <circle
            cx="50"
            cy="50"
            r="42"
            fill="none"
            stroke="var(--surface-muted)"
            strokeWidth="13"
          />
          <circle
            cx="50"
            cy="50"
            r="42"
            fill="none"
            stroke={ARC[tone]}
            strokeWidth="13"
            strokeLinecap="round"
            strokeDasharray={`${(gatesPct / 100) * C} ${C}`}
            transform="rotate(-90 50 50)"
          />
          <text
            x="50"
            y="57"
            textAnchor="middle"
            className="fill-foreground"
            fontSize="20"
            fontWeight="700"
          >
            {gatesPct}
          </text>
        </svg>
        <div className="min-w-0 flex-1">
          <div className="font-semibold">{title}</div>
          <div className="text-muted-foreground text-xs">{subtitle}</div>
        </div>
        <span
          className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium ${chip}`}
        >
          {chipLabel}
        </span>
      </div>

      <div className="mt-4 flex flex-col gap-2.5">
        {items.map((it) => {
          const pass = it.status === "pass";
          return (
            <div key={it.key} className="flex items-center gap-2.5">
              {pass ? (
                <CircleCheck className="text-success h-[18px] w-[18px] shrink-0" />
              ) : (
                <Circle className="text-text-tertiary h-[18px] w-[18px] shrink-0" />
              )}
              <span className="min-w-0 flex-1 text-sm">{it.label}</span>
              {!pass && (
                <Link href={it.fixHref} className="shrink-0">
                  <Button size="sm" variant="secondary">
                    {it.fixLabel}
                  </Button>
                </Link>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
