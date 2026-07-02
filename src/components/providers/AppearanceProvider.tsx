"use client";

import { ThemeProvider } from "./ThemeProvider";
import { LayoutProvider } from "./LayoutProvider";

/** Combines theme + layout context for the whole app. */
export function AppearanceProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ThemeProvider>
      <LayoutProvider>{children}</LayoutProvider>
    </ThemeProvider>
  );
}
