"use client";

import { useState } from "react";
import { useTranslations, useLocale } from "next-intl";
import { Palette, X } from "lucide-react";
import { usePathname, useRouter } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { THEMES, useTheme, type Theme } from "./providers/ThemeProvider";
import {
  LAYOUTS,
  useLayout,
  type LayoutMode,
} from "./providers/LayoutProvider";
import { cn } from "@/lib/utils";

export function ThemeLayoutSwitcher() {
  const t = useTranslations("Switcher");
  const [open, setOpen] = useState(false);
  const { theme, setTheme } = useTheme();
  const { layout, setLayout } = useLayout();

  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();

  function changeLocale(next: string) {
    router.replace(pathname, { locale: next });
  }

  const pill =
    "rounded-btn border px-2.5 py-1.5 text-xs font-medium transition";
  const active = "border-primary bg-primary text-primary-foreground";
  const inactive = "border-border hover:bg-surface-muted";

  // z-40: stay below drawers/modals (z-50+) so the floating button never
  // covers a dialog's submit button in the bottom-right corner.
  return (
    <div className="fixed right-4 bottom-4 z-40">
      <button
        type="button"
        aria-label={t("title")}
        aria-expanded={open}
        title={t("title")}
        onClick={() => setOpen((v) => !v)}
        className="bg-primary text-primary-foreground shadow-lift hover:bg-primary-hover flex h-12 w-12 items-center justify-center rounded-full transition"
      >
        {open ? (
          <X className="h-5 w-5" aria-hidden="true" />
        ) : (
          <Palette className="h-5 w-5" aria-hidden="true" />
        )}
      </button>

      {open && (
        <div
          className={cn(
            "rounded-card border-border bg-card text-card-foreground shadow-lift absolute right-0 bottom-full mb-3 w-64 border p-4",
          )}
        >
          <p className="mb-3 text-sm font-bold">{t("title")}</p>

          <fieldset className="mb-3">
            <legend className="text-muted-foreground mb-1.5 text-xs font-semibold tracking-wide uppercase">
              {t("theme")}
            </legend>
            <div className="grid grid-cols-2 gap-1.5">
              {THEMES.map((th) => (
                <button
                  key={th}
                  type="button"
                  onClick={() => setTheme(th as Theme)}
                  className={cn(pill, theme === th ? active : inactive)}
                >
                  {t(`themes.${th}`)}
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset className="mb-3">
            <legend className="text-muted-foreground mb-1.5 text-xs font-semibold tracking-wide uppercase">
              {t("layout")}
            </legend>
            <div className="grid grid-cols-2 gap-1.5">
              {LAYOUTS.map((ly) => (
                <button
                  key={ly}
                  type="button"
                  onClick={() => setLayout(ly as LayoutMode)}
                  className={cn(pill, layout === ly ? active : inactive)}
                >
                  {t(`layouts.${ly}`)}
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend className="text-muted-foreground mb-1.5 text-xs font-semibold tracking-wide uppercase">
              {t("language")}
            </legend>
            <div className="flex gap-1.5">
              {routing.locales.map((lc) => (
                <button
                  key={lc}
                  type="button"
                  onClick={() => changeLocale(lc)}
                  className={cn(
                    pill,
                    "flex-1 uppercase",
                    locale === lc ? active : inactive,
                  )}
                >
                  {lc}
                </button>
              ))}
            </div>
          </fieldset>
        </div>
      )}
    </div>
  );
}
