"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import toast from "react-hot-toast";
import { csrfHeaders } from "@/lib/csrf";
import { Card } from "@/components/ui";
import { cn } from "@/lib/utils";
import type { ConsentState } from "@/lib/consent";

export function ConsentManager({ initial }: { initial: ConsentState[] }) {
  const t = useTranslations("Account");
  const [items, setItems] = useState(initial);
  const [pending, setPending] = useState<string | null>(null);

  async function toggle(key: string, granted: boolean) {
    setPending(key);
    try {
      const res = await fetch("/api/account/consent", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ purposeKey: key, granted }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        toast.error(d.error ?? "Could not update");
        return;
      }
      setItems((prev) =>
        prev.map((i) =>
          i.key === key
            ? { ...i, granted, updatedAt: new Date().toISOString() }
            : i,
        ),
      );
      toast.success(t("saved"));
    } catch (err) {
      console.error(err);
      toast.error("Could not update");
    } finally {
      setPending(null);
    }
  }

  return (
    <Card>
      <h2 className="text-lg font-semibold">{t("consentTitle")}</h2>
      <p className="text-muted-foreground mt-1 text-sm">
        {t("consentSubtitle")}
      </p>

      <ul className="divide-border mt-4 divide-y">
        {items.map((c) => (
          <li
            key={c.key}
            className="flex items-start justify-between gap-4 py-4"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="text-sm font-semibold">{c.title}</p>
                {c.required && (
                  <span className="bg-surface-muted text-muted-foreground rounded-full px-2 py-0.5 text-[11px] font-medium">
                    {t("required")}
                  </span>
                )}
              </div>
              <p className="text-muted-foreground mt-0.5 text-sm">
                {c.description}
              </p>
              <p className="text-muted-foreground mt-1 text-xs">
                {c.updatedAt
                  ? `${t("updatedOn")} ${new Date(c.updatedAt).toLocaleDateString()}`
                  : t("neverSet")}
              </p>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={c.granted}
              aria-label={c.title}
              disabled={c.required || pending === c.key}
              onClick={() => toggle(c.key, !c.granted)}
              className={cn(
                "relative mt-1 h-6 w-11 shrink-0 rounded-full transition disabled:opacity-60",
                c.granted ? "bg-primary" : "bg-border",
              )}
            >
              <span
                className={cn(
                  "absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all",
                  c.granted ? "left-[22px]" : "left-0.5",
                )}
              />
            </button>
          </li>
        ))}
      </ul>
    </Card>
  );
}
