"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { useTranslations } from "next-intl";
import toast from "react-hot-toast";
import { csrfHeaders } from "@/lib/csrf";
import { Card } from "@/components/ui";

export function DataRights() {
  const t = useTranslations("Account");
  const [confirming, setConfirming] = useState(false);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);

  async function remove() {
    setLoading(true);
    try {
      const res = await fetch("/api/account/delete", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ confirm: text }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        toast.error(d.error ?? t("saveError"));
        return;
      }
      toast.success(t("deleted"));
      await authClient.signOut();
      window.location.href = "/";
    } catch (err) {
      console.error(err);
      toast.error(t("saveError"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card>
      <h2 className="text-lg font-semibold">{t("dataPrivacy")}</h2>
      <p className="text-muted-foreground mt-1 text-sm">{t("dataHint")}</p>

      <div className="mt-4 flex flex-wrap gap-3">
        <button
          onClick={() => {
            window.location.href = "/api/account/export";
          }}
          className="hover:bg-muted rounded-md border px-4 py-2 text-sm"
        >
          {t("export")}
        </button>
        {!confirming ? (
          <button
            onClick={() => setConfirming(true)}
            className="border-danger text-danger hover:bg-danger/10 rounded-md border px-4 py-2 text-sm"
          >
            {t("deleteAccount")}
          </button>
        ) : (
          <div className="flex flex-1 flex-wrap items-center gap-2">
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={t("typeDelete")}
              className="focus-visible:ring-ring bg-background rounded-md border px-3 py-2 text-sm outline-none focus-visible:ring-2"
            />
            <button
              onClick={remove}
              disabled={loading || text !== "DELETE"}
              className="bg-danger rounded-md px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              {loading ? t("deleting") : t("confirmDelete")}
            </button>
            <button
              onClick={() => {
                setConfirming(false);
                setText("");
              }}
              className="hover:bg-muted rounded-md border px-4 py-2 text-sm"
            >
              {t("cancel")}
            </button>
          </div>
        )}
      </div>
    </Card>
  );
}
