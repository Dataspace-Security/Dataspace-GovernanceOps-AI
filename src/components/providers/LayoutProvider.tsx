"use client";

import { createContext, useCallback, useContext, useState } from "react";

export const LAYOUTS = ["cards", "list", "magazine", "focus"] as const;
export type LayoutMode = (typeof LAYOUTS)[number];

const STORAGE_KEY = "dpdp-layout";

type LayoutContextValue = {
  layout: LayoutMode;
  setLayout: (l: LayoutMode) => void;
};

const LayoutContext = createContext<LayoutContextValue | null>(null);

export function LayoutProvider({ children }: { children: React.ReactNode }) {
  // Initialise from the attribute the no-flash script set on <html>.
  const [layout, setLayoutState] = useState<LayoutMode>(() => {
    if (typeof document !== "undefined") {
      const current = document.documentElement.getAttribute(
        "data-layout",
      ) as LayoutMode | null;
      if (current && LAYOUTS.includes(current)) return current;
    }
    return "cards";
  });

  const setLayout = useCallback((l: LayoutMode) => {
    setLayoutState(l);
    document.documentElement.setAttribute("data-layout", l);
    try {
      localStorage.setItem(STORAGE_KEY, l);
    } catch {
      /* ignore */
    }
    document.cookie = `${STORAGE_KEY}=${l};path=/;max-age=31536000;samesite=lax`;
  }, []);

  return (
    <LayoutContext.Provider value={{ layout, setLayout }}>
      {children}
    </LayoutContext.Provider>
  );
}

export function useLayout() {
  const ctx = useContext(LayoutContext);
  if (!ctx) throw new Error("useLayout must be used within LayoutProvider");
  return ctx;
}
