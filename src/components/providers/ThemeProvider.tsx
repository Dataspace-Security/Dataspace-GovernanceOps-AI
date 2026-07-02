"use client";

import { createContext, useCallback, useContext, useState } from "react";

export const THEMES = [
  "light",
  "dark",
  "contrast",
  "corporate",
  "calm",
] as const;
export type Theme = (typeof THEMES)[number];

const STORAGE_KEY = "dpdp-theme";

type ThemeContextValue = {
  theme: Theme;
  setTheme: (t: Theme) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  // Initialise from what the no-flash script already applied to <html>.
  // On the server `document` is undefined, so we fall back to the default;
  // theme-dependent UI lives behind a closed popover, so no hydration drift.
  const [theme, setThemeState] = useState<Theme>(() => {
    if (typeof document !== "undefined") {
      const current = document.documentElement.getAttribute(
        "data-theme",
      ) as Theme | null;
      if (current && THEMES.includes(current)) return current;
    }
    return "light";
  });

  const setTheme = useCallback((t: Theme) => {
    setThemeState(t);
    document.documentElement.setAttribute("data-theme", t);
    try {
      localStorage.setItem(STORAGE_KEY, t);
    } catch {
      /* ignore */
    }
    // Cookie lets the server apply the theme during SSR (no flash, no
    // client bootstrap <script> needed).
    document.cookie = `${STORAGE_KEY}=${t};path=/;max-age=31536000;samesite=lax`;
  }, []);

  return (
    <ThemeContext.Provider value={{ theme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within ThemeProvider");
  return ctx;
}
