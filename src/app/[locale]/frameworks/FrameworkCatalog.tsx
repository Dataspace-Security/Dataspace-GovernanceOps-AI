"use client";

import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import toast from "react-hot-toast";
import {
  ArrowRight,
  ShieldCheck,
  Lock,
  LineChart,
  Info,
  Phone,
  type LucideIcon,
} from "lucide-react";

import { Button } from "@/components/ui";
import {
  formatPriceInr,
  frameworkWorkspacePath,
} from "@/lib/framework-catalog";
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

/** Per-framework branding: a distinct icon + accent tint for the badge. */
const META: Record<string, { Icon: LucideIcon; badge: string }> = {
  dpdp: {
    Icon: Lock,
    badge: "bg-blue-500/12 text-blue-600 dark:text-blue-400",
  },
  sebi_cscrf: {
    Icon: LineChart,
    badge: "bg-amber-500/12 text-amber-600 dark:text-amber-400",
  },
};
const FALLBACK = { Icon: ShieldCheck, badge: "bg-accent text-primary" };

function IconBadge({ frameworkKey }: { frameworkKey: string }) {
  const { Icon, badge } = META[frameworkKey] ?? FALLBACK;
  return (
    <span
      className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${badge}`}
    >
      <Icon className="h-[18px] w-[18px]" />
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

  const ownedSet = new Set(entitled);

  const isOpen = (p: Product) => ownedSet.has(p.key) || Boolean(p.planGranted);
  // Owned (open) frameworks first, then the marketplace ones — catalog order within.
  const rows = [...products].sort(
    (a, b) => Number(isOpen(b)) - Number(isOpen(a)),
  );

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
    <div className="mt-6">
      <div className="rounded-card border-border bg-card overflow-hidden border shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-surface-muted/60 border-border text-text-tertiary border-b text-left text-[11px] tracking-wide uppercase">
              <tr>
                <th className="px-4 py-3 font-semibold">Framework</th>
                <th className="px-4 py-3 text-center font-semibold">
                  Controls
                </th>
                <th className="px-4 py-3 text-center font-semibold">
                  Readiness
                </th>
                <th className="px-4 py-3 font-semibold">Price / yr</th>
                <th className="px-4 py-3 text-right font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-border divide-y">
              {rows.map((p) => {
                const entitledHere = ownedSet.has(p.key);
                const open = isOpen(p);
                return (
                  <tr
                    key={p.key}
                    className={`transition ${open ? "hover:bg-surface-muted/50" : "bg-surface-muted/40"}`}
                  >
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-3">
                        <IconBadge frameworkKey={p.key} />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold">{p.name}</span>
                            <StatusTag
                              entitled={entitledHere}
                              planGranted={Boolean(p.planGranted)}
                            />
                          </div>
                          <p className="text-text-tertiary mt-0.5 max-w-[24rem] truncate text-xs">
                            {p.whoMustComply.join(" · ")}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="text-muted-foreground px-4 py-3.5 text-center tabular-nums">
                      {p.controls}
                    </td>
                    <td className="text-muted-foreground px-4 py-3.5 text-center whitespace-nowrap">
                      ~{p.readinessDays} d
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      {entitledHere ? (
                        <span className="text-success font-medium">Owned</span>
                      ) : p.planGranted ? (
                        <span className="text-success font-medium">
                          Included
                        </span>
                      ) : (
                        <span className="font-semibold">
                          {formatPriceInr(p.priceInr)}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      {open ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() =>
                            router.push(frameworkWorkspacePath(p.key))
                          }
                        >
                          Open <ArrowRight className="ml-1 h-3.5 w-3.5" />
                        </Button>
                      ) : !canBuy ? (
                        <span className="text-text-tertiary text-xs">
                          Ask an admin
                        </span>
                      ) : (
                        <div className="flex items-center justify-end gap-2">
                          {p.trialDays > 0 && (
                            <Button
                              size="sm"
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
                              Trial
                            </Button>
                          )}
                          <Button
                            size="sm"
                            onClick={() => {
                              setPendingCheckout({
                                frameworkKey: p.key,
                                mode: "buy",
                              });
                              setShowPhoneDialog(true);
                            }}
                            disabled={busy !== null}
                          >
                            Buy
                          </Button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <p className="text-text-tertiary mt-3 flex items-center gap-1.5 text-xs">
        <Info className="h-3.5 w-3.5 shrink-0" />
        Owned frameworks open their workspace; available ones can be bought or
        trialed by an admin.
      </p>

      {showPhoneDialog && (
        <div className="animate-in fade-in fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm duration-200">
          <div className="bg-card border-border w-full max-w-md space-y-4 rounded-xl border p-6 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="bg-primary/10 text-primary shrink-0 rounded-lg p-2.5">
                <Phone className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-foreground text-base font-bold">
                  Phone Number Required
                </h3>
                <p className="text-muted-foreground text-xs leading-relaxed">
                  Cashfree Payment Gateway requires a valid contact number to
                  send SMS payment receipts and transaction updates.
                </p>
              </div>
            </div>

            <div className="space-y-2 pt-2">
              <label className="text-foreground text-xs font-semibold">
                Mobile Phone Number
              </label>
              <input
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

function StatusTag({
  entitled,
  planGranted,
}: {
  entitled: boolean;
  planGranted: boolean;
}) {
  if (entitled)
    return (
      <span className="bg-success-bg text-success inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-medium">
        <span className="bg-success h-1.5 w-1.5 rounded-full" />
        Active
      </span>
    );
  if (planGranted)
    return (
      <span className="bg-surface-muted text-muted-foreground rounded-full px-2 py-0.5 text-[10.5px] font-medium">
        In plan
      </span>
    );
  return (
    <span className="border-border text-muted-foreground rounded-full border px-2 py-0.5 text-[10.5px] font-medium">
      Available
    </span>
  );
}
