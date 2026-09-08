"use client";

import { useEffect } from "react";
import { usePathname } from "@/i18n/navigation";

export default function DocsLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="min-h-screen bg-background">
      {/* Docs header */}
      <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-6">
            <a href="/en/frameworks" className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <span className="text-sm font-bold">DG</span>
              </span>
              <span className="font-semibold">Dataspace GovernanceOps AI</span>
            </a>
            <span className="hidden text-sm text-muted-foreground sm:inline">Documentation</span>
          </div>
          <div className="flex items-center gap-3">
            <a
              href="/en/frameworks"
              className="text-sm font-medium text-muted-foreground hover:text-foreground"
            >
              Back to platform
            </a>
            <a
              href="/en/signup"
              className="inline-flex items-center justify-center rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
            >
              Start free
            </a>
          </div>
        </div>
      </header>

      {/* Docs content */}
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {children}
      </main>
    </div>
  );
}
