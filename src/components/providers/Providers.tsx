"use client";

import {
  useEffect,
  useState,
  useCallback,
  createContext,
  useContext,
} from "react";
import { authClient } from "@/lib/auth-client";
import type { BetterAuthUser } from "@/lib/session";
import { Toaster } from "react-hot-toast";
import { AppearanceProvider } from "./AppearanceProvider";

// ── Session context (Better Auth has no SessionProvider) ──────────
interface SessionState {
  user: BetterAuthUser | null;
  loading: boolean;
}

const SessionContext = createContext<SessionState>({
  user: null,
  loading: true,
});

export function useSessionState() {
  return useContext(SessionContext);
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<SessionState>({
    user: null,
    loading: true,
  });

  // Fetch session on mount and when the window regains focus.
  const refresh = useCallback(async () => {
    setState((s) => ({ ...s, loading: true }));
    try {
      const { data } = await authClient.getSession();
      const rawUser = (data as { user?: BetterAuthUser } | null)?.user ?? null;
      setState({ user: rawUser, loading: false });
    } catch {
      setState({ user: null, loading: false });
    }
  }, []);

  // Fetch session on mount and on tab-focus. The setState inside refresh()
  // is intentionally triggered here — React 19's cascading-renders lint
  // rule flags it, but session initialization is a valid exception.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    void refresh();
    const onFocus = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    window.addEventListener("visibilitychange", onFocus);
    return () => window.removeEventListener("visibilitychange", onFocus);
  }, [refresh]);
  /* eslint-enable react-hooks/set-state-in-effect */

  // useSession already handles cross-tab syncing internally via the
  // broadcast channel; no additional listener is needed here.

  return (
    <SessionContext.Provider
      value={{ user: state.user, loading: state.loading }}
    >
      <AppearanceProvider>
        {children}
        <Toaster
          position="top-center"
          toastOptions={{
            style: {
              background: "var(--card)",
              color: "var(--card-foreground)",
              border: "1px solid var(--border)",
            },
          }}
        />
      </AppearanceProvider>
    </SessionContext.Provider>
  );
}
