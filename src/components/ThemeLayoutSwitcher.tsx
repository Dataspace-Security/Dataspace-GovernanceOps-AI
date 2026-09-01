"use client";

import { useCallback, useEffect, useRef, useState } from "react";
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

const STORAGE_KEY = "themeSwitcherPos";
const BTN = 48; // h-12 w-12
const MARGIN = 16;
/** Smooth glide to the docked edge after release. */
const SNAP_MS = 650;
const SNAP_EASE = "cubic-bezier(0.22, 1, 0.36, 1)";

type Pos = { x: number; y: number };

function defaultPos(): Pos {
  if (typeof window === "undefined") return { x: MARGIN, y: MARGIN };
  return {
    x: Math.max(MARGIN, window.innerWidth - BTN - MARGIN * 1.25),
    y: Math.max(MARGIN, window.innerHeight - BTN - MARGIN * 1.25),
  };
}

function clampPos(p: Pos): Pos {
  if (typeof window === "undefined") return p;
  const maxX = Math.max(MARGIN, window.innerWidth - BTN - MARGIN);
  const maxY = Math.max(MARGIN, window.innerHeight - BTN - MARGIN);
  return {
    x: Math.min(maxX, Math.max(MARGIN, p.x)),
    y: Math.min(maxY, Math.max(MARGIN, p.y)),
  };
}

/** Dock to the nearest screen edge so the FAB never sits over mid-page content. */
function snapToEdge(p: Pos): Pos {
  if (typeof window === "undefined") return p;
  const maxX = Math.max(MARGIN, window.innerWidth - BTN - MARGIN);
  const maxY = Math.max(MARGIN, window.innerHeight - BTN - MARGIN);
  const cx = p.x + BTN / 2;
  const cy = p.y + BTN / 2;
  const distLeft = cx;
  const distRight = window.innerWidth - cx;
  const distTop = cy;
  const distBottom = window.innerHeight - cy;
  const nearest = Math.min(distLeft, distRight, distTop, distBottom);
  if (nearest === distLeft) return clampPos({ x: MARGIN, y: p.y });
  if (nearest === distRight) return clampPos({ x: maxX, y: p.y });
  if (nearest === distTop) return clampPos({ x: p.x, y: MARGIN });
  return clampPos({ x: p.x, y: maxY });
}

function readStoredPos(): Pos | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Pos;
    if (typeof parsed?.x !== "number" || typeof parsed?.y !== "number") {
      return null;
    }
    return snapToEdge(parsed);
  } catch {
    return null;
  }
}

export function ThemeLayoutSwitcher() {
  const t = useTranslations("Switcher");
  const [open, setOpen] = useState(false);
  const { theme, setTheme } = useTheme();
  const { layout, setLayout } = useLayout();

  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();

  const [pos, setPos] = useState<Pos>(defaultPos);
  const [ready, setReady] = useState(false);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);
  const posRef = useRef<Pos>(pos);

  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    const stored = readStoredPos();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPos(stored ?? defaultPos());
    setReady(true);
  }, []);

  useEffect(() => {
    const onResize = () => setPos((p) => snapToEdge(p));
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  function changeLocale(next: string) {
    router.replace(pathname, { locale: next });
  }

  const persist = useCallback((next: Pos) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      /* ignore quota */
    }
  }, []);

  const onPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origX: posRef.current.x,
      origY: posRef.current.y,
      moved: false,
    };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (!drag.moved && dx * dx + dy * dy < 36) return; // 6px threshold
    drag.moved = true;
    setDragging(true);
    setPos(
      clampPos({
        x: drag.origX + dx,
        y: drag.origY + dy,
      }),
    );
  };

  const onPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      /* already released */
    }
    dragRef.current = null;
    if (drag.moved) {
      const docked = snapToEdge(posRef.current);
      // Re-enable transition, then move on the next paint so the glide runs.
      setDragging(false);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setPos(docked);
          persist(docked);
        });
      });
      return; // drag — do not toggle panel
    }
    setDragging(false);
    setOpen((v) => !v);
  };

  const pill =
    "rounded-btn border px-2.5 py-1.5 text-xs font-medium transition";
  const active = "border-primary bg-primary text-primary-foreground";
  const inactive = "border-border hover:bg-surface-muted";

  // Prefer opening the panel above the button; flip below when near the top.
  const panelAbove = typeof window !== "undefined" ? pos.y > 300 : true;
  const panelAlignEnd =
    typeof window !== "undefined" ? pos.x + 280 > window.innerWidth : true;

  return (
    <div
      className={cn("fixed z-50", !ready && "invisible")}
      style={{
        left: pos.x,
        top: pos.y,
        transition: dragging
          ? undefined
          : `left ${SNAP_MS}ms ${SNAP_EASE}, top ${SNAP_MS}ms ${SNAP_EASE}`,
      }}
    >
      <button
        type="button"
        aria-label={`${t("title")} — drag to move; snaps to screen edge`}
        aria-expanded={open}
        title="Drag to an edge · click to open"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        className="bg-primary text-primary-foreground shadow-lift hover:bg-primary-hover flex h-12 w-12 cursor-grab touch-none items-center justify-center rounded-full transition active:cursor-grabbing"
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
            "rounded-card border-border bg-card text-card-foreground shadow-lift absolute w-64 border p-4",
            panelAbove ? "bottom-full mb-3" : "top-full mt-3",
            panelAlignEnd ? "right-0" : "left-0",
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
