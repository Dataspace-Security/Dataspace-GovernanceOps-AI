"use client";

import { usePathname } from "@/i18n/navigation";
import { Navbar } from "./Navbar";
import { Footer } from "./Footer";
import { WorkspaceShell } from "./WorkspaceShell";
import { PoweredBy } from "@/components/PoweredBy";

// Authenticated app sections that get the light workspace shell. Everything
// else (marketing, auth pages) keeps the Navbar + Footer chrome.
const WORKSPACE_PREFIXES = [
  "/frameworks",
  "/sebi",
  "/iso",
  "/dashboard",
  "/controls",
  "/compliance",
  "/governance",
  "/audit-readiness",
  "/trust",
  "/ai",
  "/reports",
  "/approvals",
  "/consultant",
  "/auditor",
  "/board",
  "/billing",
  "/admin",
  "/account",
  "/action-center",
];

export function AppChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isWorkspace = WORKSPACE_PREFIXES.some(
    (p) => pathname === p || pathname.startsWith(p + "/"),
  );

  if (isWorkspace) {
    return <WorkspaceShell>{children}</WorkspaceShell>;
  }

  const isAuth = pathname === "/login" || pathname === "/signup";

  if (isAuth) {
    return (
      <>
        <main id="main" className="flex-1">
          {children}
        </main>
        <footer className="text-muted-foreground flex justify-center py-6 text-xs">
          <PoweredBy />
        </footer>
      </>
    );
  }

  return (
    <>
      <Navbar />
      <main id="main" className="flex-1">
        {children}
      </main>
      <Footer />
    </>
  );
}
