"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import {
  Bell,
  ClipboardCheck,
  CheckSquare,
  Radio,
  Inbox,
  AlertTriangle,
  FileText,
  ShieldAlert,
  Send,
  Shield,
  ShieldCheck,
} from "lucide-react";
import { Link } from "@/i18n/navigation";

type Notif = {
  id: string;
  type:
    | "assessmentDue"
    | "policyApproval"
    | "regulatory"
    | "dsrOverdue"
    | "incidentOverdue"
    | "dpaExpiring"
    | "sebiObligationOverdue"
    | "sebiSubmissionOverdue"
    | "sebiVaptOverdue"
    | "sebiCyberAuditOverdue";
  title: string;
  timestamp: string;
  href: string;
  client?: string;
};

const ICON = {
  assessmentDue: ClipboardCheck,
  policyApproval: CheckSquare,
  regulatory: Radio,
  dsrOverdue: Inbox,
  incidentOverdue: AlertTriangle,
  dpaExpiring: FileText,
  sebiObligationOverdue: ShieldAlert,
  sebiSubmissionOverdue: Send,
  sebiVaptOverdue: Shield,
  sebiCyberAuditOverdue: ShieldCheck,
} as const;

export function NotificationBell({ onBand = false }: { onBand?: boolean }) {
  const t = useTranslations("Notifications");
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Notif[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/notifications")
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((d) => {
        if (active) {
          setItems(d.items ?? []);
          setLoaded(true);
        }
      })
      .catch(() => active && setLoaded(true));
    return () => {
      active = false;
    };
  }, []);

  const unread = items.length;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={t("title")}
        className={
          onBand
            ? "border-band-border text-band-foreground relative flex h-9 w-9 items-center justify-center rounded-full border transition hover:bg-white/10"
            : "border-border hover:bg-surface-muted relative flex h-9 w-9 items-center justify-center rounded-full border transition"
        }
      >
        <Bell className="h-4 w-4" />
        {loaded && unread > 0 && (
          <span
            className="absolute -top-1 -right-1 grid h-4 min-w-4 place-items-center rounded-full px-1 text-[10px] font-bold text-white"
            style={{ background: "var(--notification-unread, var(--danger))" }}
          >
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="rounded-card border-border bg-card text-foreground shadow-lift absolute right-0 z-20 mt-2 w-80 overflow-hidden border">
            <div className="border-border border-b px-4 py-3 text-sm font-semibold">
              {t("title")}
            </div>
            {unread === 0 ? (
              <p className="text-muted-foreground px-4 py-8 text-center text-sm">
                {t("empty")}
              </p>
            ) : (
              <ul className="max-h-96 overflow-y-auto py-1">
                {items.map((n) => {
                  const Icon = ICON[n.type];
                  return (
                    <li key={n.id}>
                      <Link
                        href={n.href}
                        onClick={() => setOpen(false)}
                        className="hover:bg-surface-muted flex items-start gap-2.5 px-4 py-2.5"
                      >
                        <Icon className="text-muted-foreground mt-0.5 h-4 w-4 shrink-0" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm">
                            {n.title}
                          </span>
                          <span className="text-muted-foreground text-xs">
                            {n.client ? `${n.client} · ` : ""}
                            {n.timestamp}
                          </span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  );
}
