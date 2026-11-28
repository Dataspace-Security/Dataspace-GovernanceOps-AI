"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import toast from "react-hot-toast";
import { useRouter, usePathname } from "@/i18n/navigation";
import { Button, Card } from "@/components/ui";
import {
  THEMES,
  useTheme,
  type Theme,
} from "@/components/providers/ThemeProvider";
import {
  LAYOUTS,
  useLayout,
  type LayoutMode,
} from "@/components/providers/LayoutProvider";
import { cn } from "@/lib/utils";
import { csrfHeaders } from "@/lib/csrf";

type Props = {
  user: {
    name: string | null;
    email: string;
    role: string;
    orgName: string | null;
    emailVerified: boolean;
    consentAt: string | null;
    createdAt: string;
    hasPassword: boolean;
  };
};

const inputCls =
  "focus-visible:ring-ring bg-background w-full rounded-md border px-3 py-2 text-sm outline-none focus-visible:ring-2";

export function AccountForm({ user }: Props) {
  const t = useTranslations("Account");
  const router = useRouter();
  const pathname = usePathname();
  const locale = useLocale();
  const { theme, setTheme } = useTheme();
  const { layout, setLayout } = useLayout();

  const [name, setName] = useState(user.name ?? "");
  const [savingProfile, setSavingProfile] = useState(false);

  async function patch(body: Record<string, unknown>) {
    try {
      const res = await fetch("/api/account/profile", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify(body),
      });
      return res.ok;
    } catch (err) {
      console.error(err);
      toast.error(t("saveError"));
      return false;
    } finally {
      setSavingProfile(false);
    }
  }

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    const ok = await patch({ name });
    setSavingProfile(false);
    if (ok) toast.success(t("saved"));
    else toast.error(t("saveError"));
  }

  async function changeLanguage(next: "en" | "hi") {
    await patch({ locale: next });
    router.replace(pathname, { locale: next });
  }

  async function changeTheme(th: Theme) {
    setTheme(th);
    await patch({ themePref: th });
  }
  async function changeLayout(l: LayoutMode) {
    setLayout(l);
    await patch({ layoutPref: l });
  }

  return (
    <div className="space-y-6">
      <Card>
        <h2 className="text-lg font-semibold">{t("account")}</h2>
        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
          <Info label={t("emailLabel")} value={user.email} />
          <Info
            label={t("emailVerified")}
            value={user.emailVerified ? t("yes") : t("no")}
          />
          <Info label={t("role")} value={prettyRole(user.role)} />
          {user.orgName && (
            <Info label={t("organisation")} value={user.orgName} />
          )}
          <Info
            label={t("memberSince")}
            value={new Date(user.createdAt).toLocaleDateString()}
          />
          {user.consentAt && (
            <Info
              label={t("consentGiven")}
              value={new Date(user.consentAt).toLocaleDateString()}
            />
          )}
        </dl>
      </Card>

      <Card>
        <h2 className="text-lg font-semibold">{t("profile")}</h2>
        <form onSubmit={saveProfile} className="mt-4 space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium">
              {t("name")}
            </label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={inputCls}
            />
          </div>
          <Button type="submit" disabled={savingProfile}>
            {savingProfile ? t("saving") : t("saveProfile")}
          </Button>
        </form>
      </Card>

      <Card>
        <h2 className="text-lg font-semibold">{t("language")}</h2>
        <div className="mt-4 flex gap-2">
          {(["en", "hi"] as const).map((lc) => (
            <button
              key={lc}
              type="button"
              onClick={() => changeLanguage(lc)}
              className={cn(
                "rounded-md border px-4 py-2 text-sm transition",
                locale === lc
                  ? "border-primary bg-primary text-primary-foreground"
                  : "hover:bg-muted",
              )}
            >
              {lc === "en" ? "English" : "हिन्दी"}
            </button>
          ))}
        </div>
      </Card>

      <Card>
        <h2 className="text-lg font-semibold">{t("appearance")}</h2>
        <p className="text-muted-foreground mt-1 text-sm">
          {t("appearanceHint")}
        </p>
        <div className="mt-4 space-y-4">
          <div>
            <p className="mb-2 text-sm font-medium">{t("theme")}</p>
            <div className="flex flex-wrap gap-2">
              {THEMES.map((th) => (
                <button
                  key={th}
                  type="button"
                  onClick={() => changeTheme(th)}
                  className={cn(
                    "rounded-md border px-3 py-1.5 text-sm capitalize transition",
                    theme === th
                      ? "border-primary bg-primary text-primary-foreground"
                      : "hover:bg-muted",
                  )}
                >
                  {th}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-2 text-sm font-medium">{t("layout")}</p>
            <div className="flex flex-wrap gap-2">
              {LAYOUTS.map((ly) => (
                <button
                  key={ly}
                  type="button"
                  onClick={() => changeLayout(ly)}
                  className={cn(
                    "rounded-md border px-3 py-1.5 text-sm capitalize transition",
                    layout === ly
                      ? "border-primary bg-primary text-primary-foreground"
                      : "hover:bg-muted",
                  )}
                >
                  {ly}
                </button>
              ))}
            </div>
          </div>
        </div>
      </Card>

      <PasswordCard hasPassword={user.hasPassword} />
    </div>
  );
}

function PasswordCard({ hasPassword }: { hasPassword: boolean }) {
  const t = useTranslations("Account");
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/account/password", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ currentPassword: current, newPassword: next }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error ?? t("saveError"));
        return;
      }
      toast.success(t("passwordUpdated"));
      setCurrent("");
      setNext("");
    } catch (err) {
      console.error(err);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <h2 className="text-lg font-semibold">
        {hasPassword ? t("changePassword") : t("setPassword")}
      </h2>
      <form onSubmit={submit} className="mt-4 space-y-4">
        {hasPassword && (
          <div>
            <label className="mb-1 block text-sm font-medium">
              {t("currentPassword")}
            </label>
            <input
              type="password"
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
              className={inputCls}
            />
          </div>
        )}
        <div>
          <label className="mb-1 block text-sm font-medium">
            {t("newPassword")}
          </label>
          <input
            type="password"
            minLength={8}
            required
            value={next}
            onChange={(e) => setNext(e.target.value)}
            className={inputCls}
          />
        </div>
        <Button type="submit" disabled={saving}>
          {saving ? t("saving") : t("updatePassword")}
        </Button>
      </form>
    </Card>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  );
}

function prettyRole(role: string) {
  return role
    .toLowerCase()
    .split("_")
    .map((s) => s[0].toUpperCase() + s.slice(1))
    .join(" ");
}
