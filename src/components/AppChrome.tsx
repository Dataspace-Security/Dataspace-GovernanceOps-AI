"use client";

import { usePathname } from "@/i18n/navigation";
import { Navbar } from "./Navbar";
import { Footer } from "./Footer";
import { WorkspaceShell } from "./WorkspaceShell";

const AUTH_ROUTES = new Set([
  "/login",
  "/signup",
  "/verify-email",
  "/forgot-password",
]);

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

  // Auth screens render their own full-height frame (AuthShell) including the
  // "Powered by" attribution, so no site chrome is added around them.
  const isAuth = AUTH_ROUTES.has(pathname);

  if (isAuth) {
    return (
      <main id="main" className="flex-1">
        {children}
      </main>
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
