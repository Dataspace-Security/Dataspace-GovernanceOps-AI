"use client";

import { useEffect, useId, useState } from "react";
import { useRouter } from "@/i18n/navigation";
import toast from "react-hot-toast";
import {
  ArrowRight,
  ShieldCheck,
  LockKeyhole,
  ChartNoAxesCombined,
  Phone,
  Layers3,
  Cog,
  UsersRound,
  BarChart3,
  type LucideIcon,
} from "lucide-react";

import { Button } from "@/components/ui";
import {
  formatPriceInr,
  frameworkWorkspacePath,
} from "@/lib/framework-catalog";
import { cn } from "@/lib/utils";
import { csrfHeaders } from "@/lib/csrf";
import { triggerCashfreeCheckout } from "@/lib/payments/cashfree-checkout";

type Product = {
  key: string;
  name: string;
  description: string;
  whoMustComply: string[];
  controls: number;
  effortDays: number;
  readinessDays: number;
  priceInr: number;
  trialDays: number;
  planGranted?: boolean;
};

/** Per-framework visual identity. All values are static class names for Tailwind. */
const META: Record<
  string,
  {
    Icon: LucideIcon;
    badge: string;
    button: string;
  }
> = {
  dpdp: {
    Icon: LockKeyhole,
    badge:
      "bg-violet-100 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300",
    button:
      "bg-gradient-to-r from-violet-600 to-indigo-500 hover:from-violet-700 hover:to-indigo-600",
  },
  sebi_cscrf: {
    Icon: ChartNoAxesCombined,
    badge:
      "bg-amber-100 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300",
    button:
      "bg-gradient-to-r from-amber-500 to-orange-400 hover:from-amber-600 hover:to-orange-500",
  },
  iso_27001: {
    Icon: ShieldCheck,
    badge:
      "bg-indigo-100 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300",
    button:
      "bg-gradient-to-r from-indigo-600 to-violet-500 hover:from-indigo-700 hover:to-violet-600",
  },
};
const FALLBACK = {
  Icon: ShieldCheck,
  badge: "bg-accent text-primary",
  button: "bg-primary hover:bg-primary-hover",
};

function IconBadge({ frameworkKey }: { frameworkKey: string }) {
  const { Icon, badge } = META[frameworkKey] ?? FALLBACK;
  return (
    <span
      className={`grid h-14 w-14 shrink-0 place-items-center rounded-xl ${badge}`}
    >
      <Icon className="h-7 w-7" aria-hidden />
    </span>
  );
}

export function FrameworkCatalog({
  products,
  entitled,
  canBuy,
}: {
  products: Product[];
  entitled: string[];
  canBuy: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [showPhoneDialog, setShowPhoneDialog] = useState(false);
  const [phoneInput, setPhoneInput] = useState("");
  const [pendingCheckout, setPendingCheckout] = useState<{
    frameworkKey: string;
    mode: "buy" | "trial";
  } | null>(null);
  const dialogTitleId = useId();
  const phoneInputId = useId();

  const ownedSet = new Set(entitled);

  const isOpen = (p: Product) => ownedSet.has(p.key) || Boolean(p.planGranted);
  const rows = products;
  const activeCount = rows.filter(isOpen).length;
  const controlsLive = rows
    .filter(isOpen)
    .reduce((sum, product) => sum + product.controls, 0);
  const ownedPercent =
    rows.length > 0 ? Math.round((activeCount / rows.length) * 100) : 0;

  useEffect(() => {
    if (!showPhoneDialog) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) {
        setShowPhoneDialog(false);
        setPendingCheckout(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showPhoneDialog, busy]);

  async function checkout(
    frameworkKey: string,
    mode: "buy" | "trial",
    providedPhone?: string,
  ) {
    setBusy(`${mode}:${frameworkKey}`);
    try {
      const res = await fetch("/api/frameworks/checkout", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          frameworkKey,
          mode,
          customerPhone: providedPhone ?? (phoneInput ? phoneInput : undefined),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (
          res.status === 422 &&
          (data.error?.toLowerCase().includes("phone") ||
            data.code === "PHONE_REQUIRED")
        ) {
          setPendingCheckout({ frameworkKey, mode });
          setShowPhoneDialog(true);
          return;
        }
        throw new Error(data.error ?? "Failed");
      }
      setShowPhoneDialog(false);

      if (data.devActivated || !data.orderId) {
        toast.success(
          mode === "trial"
            ? "Trial started"
            : "Framework added — access granted",
        );
        router.refresh();
        return;
      }

      toast.success("Opening Cashfree checkout...");
      await triggerCashfreeCheckout({
        paymentSessionId: data.checkoutData?.paymentSessionId,
        redirectTarget: "_self",
      });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="mt-7 space-y-5">
      {/* Portfolio summary */}
      <section
        aria-label="Framework portfolio summary"
        className="border-border bg-card shadow-card grid overflow-hidden rounded-2xl border sm:grid-cols-3"
      >
        <SummaryMetric
          icon={Layers3}
          value={activeCount}
          label="Active frameworks"
          tone="violet"
        />
        <SummaryMetric
          icon={Cog}
          value={controlsLive}
          label="Live controls"
          tone="blue"
        />
        <SummaryMetric
          icon={ShieldCheck}
          value={`${ownedPercent}%`}
          label="Owned by your organisation"
          tone="green"
        />
      </section>

      {/* Framework workspace cards */}
      <section
        aria-label="Framework workspaces"
        className="grid gap-5 md:grid-cols-2 xl:grid-cols-3"
      >
        {rows.map((p) => {
          const open = isOpen(p);
          const meta = META[p.key] ?? FALLBACK;
          return (
            <article
              key={p.key}
              id={p.key}
              className="border-border bg-card shadow-card hover:shadow-lift flex min-h-[330px] scroll-mt-24 flex-col rounded-2xl border p-5 transition duration-200 sm:p-6"
            >
              <div className="flex items-start justify-between gap-4">
                <IconBadge frameworkKey={p.key} />
                <StatusTag active={open} />
              </div>

              <div className="mt-5">
                <h2 className="text-xl font-extrabold tracking-tight">
                  {p.name}
                </h2>
                <p className="text-muted-foreground mt-2 line-clamp-3 min-h-[3.75rem] text-sm leading-5">
                  {p.whoMustComply.join(" · ")}
                </p>
              </div>

              <dl className="border-border mt-4 grid grid-cols-3 border-y py-4">
                <FrameworkMetric value={String(p.controls)} label="Controls" />
                <FrameworkMetric
                  value={`~${p.readinessDays} days`}
                  label="Readiness"
                  bordered
                />
                <FrameworkMetric
                  value={open ? "Owned" : formatPriceInr(p.priceInr)}
                  label="Status"
                  success={open}
                  bordered
                />
              </dl>

              <div className="mt-auto pt-5">
                {open ? (
                  <button
                    type="button"
                    onClick={() => router.push(frameworkWorkspacePath(p.key))}
                    className={cn(
                      "focus-visible:outline-ring flex h-11 w-full items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold text-white shadow-sm transition focus-visible:outline-2 focus-visible:outline-offset-2",
                      meta.button,
                    )}
                    aria-label={`Open ${p.name} workspace`}
                  >
                    Open workspace
                    <ArrowRight className="h-4 w-4" aria-hidden />
                  </button>
                ) : !canBuy ? (
                  <div className="border-border text-muted-foreground flex h-11 items-center justify-center rounded-lg border text-sm">
                    Ask an administrator to add
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    {p.trialDays > 0 && (
                      <Button
                        variant="secondary"
                        onClick={() => {
                          setPendingCheckout({
                            frameworkKey: p.key,
                            mode: "trial",
                          });
                          setShowPhoneDialog(true);
                        }}
                        disabled={busy !== null}
                      >
                        Start trial
                      </Button>
                    )}
                    <Button
                      className={p.trialDays <= 0 ? "col-span-2" : undefined}
                      onClick={() => {
                        setPendingCheckout({
                          frameworkKey: p.key,
                          mode: "buy",
                        });
                        setShowPhoneDialog(true);
                      }}
                      disabled={busy !== null}
                    >
                      Add framework
                    </Button>
                  </div>
                )}
              </div>
            </article>
          );
        })}
      </section>

      {/* Why it matters */}
      <section className="border-border bg-card shadow-card grid overflow-hidden rounded-2xl border lg:grid-cols-[1.15fr_1fr_1fr_1fr]">
        <div className="px-5 py-6 sm:px-6">
          <p className="text-primary text-[11px] font-bold tracking-wider uppercase">
            Why it matters
          </p>
          <h2 className="mt-2 max-w-xs text-xl leading-tight font-extrabold tracking-tight">
            Build a stronger,
            <br />
            more compliant organisation.
          </h2>
        </div>
        <Benefit
          icon={ShieldCheck}
          title="Reduce risk"
          description="Identify and address compliance gaps early."
        />
        <Benefit
          icon={UsersRound}
          title="Build trust"
          description="Show your commitment to security and privacy."
        />
        <Benefit
          icon={BarChart3}
          title="Drive growth"
          description="Turn compliance into a competitive advantage."
        />
      </section>

      {showPhoneDialog && (
        <div
          className="animate-in fade-in fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm duration-200"
          role="dialog"
          aria-modal="true"
          aria-labelledby={dialogTitleId}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !busy) {
              setShowPhoneDialog(false);
              setPendingCheckout(null);
            }
          }}
        >
          <div className="bg-card border-border w-full max-w-md space-y-4 rounded-xl border p-6 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="bg-primary/10 text-primary shrink-0 rounded-lg p-2.5">
                <Phone className="h-5 w-5" aria-hidden />
              </div>
              <div className="space-y-1">
                <h3
                  id={dialogTitleId}
                  className="text-foreground text-base font-bold"
                >
                  Phone Number Required
                </h3>
                <p className="text-muted-foreground text-xs leading-relaxed">
                  Cashfree Payment Gateway requires a valid contact number to
                  send SMS payment receipts and transaction updates.
                </p>
              </div>
            </div>

            <div className="space-y-2 pt-2">
              <label
                htmlFor={phoneInputId}
                className="text-foreground text-xs font-semibold"
              >
                Mobile Phone Number
              </label>
              <input
                id={phoneInputId}
                type="tel"
                placeholder="+91 98765 43210"
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                onKeyDown={(e) => {
                  if (
                    e.key === "Enter" &&
                    phoneInput.trim() &&
                    pendingCheckout
                  ) {
                    e.preventDefault();
                    e.stopPropagation();
                    checkout(
                      pendingCheckout.frameworkKey,
                      pendingCheckout.mode,
                      phoneInput.trim(),
                    );
                  }
                }}
                className="border-border bg-background text-foreground focus:ring-primary/50 w-full rounded-lg border px-3.5 py-2.5 text-sm transition-all focus:ring-2 focus:outline-none"
                autoFocus
              />
              <p className="text-muted-foreground text-[11px]">
                Format: +91 9876543210 or 10-digit mobile number
              </p>
            </div>

            <div className="border-border flex items-center justify-end gap-2 border-t pt-3">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setShowPhoneDialog(false);
                  setPendingCheckout(null);
                }}
              >
                Cancel
              </Button>
              <Button
                size="sm"
                disabled={!phoneInput.trim() || Boolean(busy)}
                onClick={() => {
                  if (pendingCheckout) {
                    checkout(
                      pendingCheckout.frameworkKey,
                      pendingCheckout.mode,
                      phoneInput.trim(),
                    );
                  }
                }}
              >
                Proceed to Checkout
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function FrameworkMetric({
  value,
  label,
  success = false,
  bordered = false,
}: {
  value: string;
  label: string;
  success?: boolean;
  bordered?: boolean;
}) {
  return (
    <div
      className={cn(
        "min-w-0 px-2 first:pl-0 last:pr-0",
        bordered && "border-border border-l pl-4",
      )}
    >
      <dt
        className={cn(
          "truncate text-sm font-bold tabular-nums",
          success && "text-success",
        )}
        title={value}
      >
        {value}
      </dt>
      <dd className="text-text-tertiary mt-0.5 text-[11px]">{label}</dd>
    </div>
  );
}

function StatusTag({ active }: { active: boolean }) {
  return active ? (
    <span className="bg-success-bg text-success inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold">
      <span className="bg-success h-1.5 w-1.5 rounded-full" aria-hidden />
      Active
    </span>
  ) : (
    <span className="border-border text-muted-foreground rounded-full border px-2.5 py-1 text-[11px] font-semibold">
      Available
    </span>
  );
}

const SUMMARY_TONE = {
  violet:
    "bg-violet-100 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300",
  blue: "bg-blue-100 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300",
  green:
    "bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300",
} as const;

function SummaryMetric({
  icon: Icon,
  value,
  label,
  tone,
}: {
  icon: LucideIcon;
  value: string | number;
  label: string;
  tone: keyof typeof SUMMARY_TONE;
}) {
  return (
    <div className="border-border flex min-h-24 items-center gap-4 border-b px-5 py-4 last:border-b-0 sm:border-r sm:border-b-0 sm:px-6 sm:last:border-r-0">
      <span
        className={cn(
          "grid h-12 w-12 shrink-0 place-items-center rounded-xl",
          SUMMARY_TONE[tone],
        )}
      >
        <Icon className="h-6 w-6" aria-hidden />
      </span>
      <div>
        <p className="text-2xl font-extrabold tracking-tight tabular-nums">
          {value}
        </p>
        <p className="text-muted-foreground mt-0.5 text-xs">{label}</p>
      </div>
    </div>
  );
}

function Benefit({
  icon: Icon,
  title,
  description,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
}) {
  return (
    <div className="border-border flex gap-3 border-t px-5 py-6 lg:border-t-0 lg:border-l lg:px-6">
      <span className="bg-primary/8 text-primary grid h-10 w-10 shrink-0 place-items-center rounded-full">
        <Icon className="h-5 w-5" aria-hidden />
      </span>
      <div>
        <h3 className="text-sm font-bold">{title}</h3>
        <p className="text-muted-foreground mt-1 text-xs leading-5">
          {description}
        </p>
      </div>
    </div>
  );
}
