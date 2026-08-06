"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import toast from "react-hot-toast";
import { Button, Card, Section } from "@/components/ui";
import { cn } from "@/lib/utils";
import { csrfHeaders } from "@/lib/csrf";

const inputCls =
  "focus-visible:ring-ring bg-background w-full rounded-md border px-3 py-2 text-sm outline-none focus-visible:ring-2";

export default function ContactPage() {
  const t = useTranslations("Contact");
  const [form, setForm] = useState({
    name: "",
    email: "",
    company: "",
    message: "",
    type: "contact" as "contact" | "demo",
  });
  const [loading, setLoading] = useState(false);

  function update<K extends keyof typeof form>(k: K, v: (typeof form)[K]) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const res = await fetch("/api/contact", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json", ...csrfHeaders() },
      body: JSON.stringify(form),
    });
    setLoading(false);
    if (!res.ok) {
      toast.error(t("error"));
      return;
    }
    toast.success(t("success"));
    setForm({ name: "", email: "", company: "", message: "", type: form.type });
  }

  return (
    <Section>
      <div className="mx-auto max-w-xl">
        <h1 className="text-4xl font-bold">{t("title")}</h1>
        <p className="text-muted-foreground mt-3">{t("subtitle")}</p>

        <Card className="mt-8">
          <div className="bg-muted mb-5 grid grid-cols-2 gap-2 rounded-md p-1">
            {(["contact", "demo"] as const).map((tp) => (
              <button
                key={tp}
                type="button"
                onClick={() => update("type", tp)}
                className={cn(
                  "rounded px-3 py-1.5 text-sm font-medium transition",
                  form.type === tp
                    ? "bg-card text-card-foreground shadow-sm"
                    : "text-muted-foreground",
                )}
              >
                {tp === "demo" ? t("demo") : t("general")}
              </button>
            ))}
          </div>

          <form onSubmit={onSubmit} className="space-y-4">
            <div>
              <label className="mb-1 block text-sm font-medium">
                {t("name")}
              </label>
              <input
                required
                value={form.name}
                onChange={(e) => update("name", e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">
                {t("email")}
              </label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => update("email", e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">
                {t("company")}{" "}
                <span className="text-muted-foreground">{t("optional")}</span>
              </label>
              <input
                value={form.company}
                onChange={(e) => update("company", e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">
                {t("message")}
              </label>
              <textarea
                required
                rows={5}
                value={form.message}
                onChange={(e) => update("message", e.target.value)}
                className={inputCls}
              />
            </div>
            <Button type="submit" disabled={loading} className="w-full">
              {loading ? t("sending") : t("send")}
            </Button>
          </form>
        </Card>
      </div>
    </Section>
  );
}
