"use client";

import Link from "next/link";
import { useEffect } from "react";
import { usePathname } from "@/i18n/navigation";

export default function DocsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="bg-background min-h-screen">
      {/* Docs header */}
      <header className="bg-background/80 supports-[backdrop-filter]:bg-background/60 sticky top-0 z-40 border-b backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-6">
            <Link href="/en/frameworks" className="flex items-center gap-2">
              <span className="bg-primary text-primary-foreground flex h-8 w-8 items-center justify-center rounded-lg">
                <span className="text-sm font-bold">DG</span>
              </span>
              <span className="font-semibold">Dataspace GovernanceOps AI</span>
            </Link>
            <span className="text-muted-foreground hidden text-sm sm:inline">
              Documentation
            </span>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/en/frameworks"
              className="text-muted-foreground hover:text-foreground text-sm font-medium"
            >
              Back to platform
            </Link>
            <Link
              href="/en/signup"
              className="bg-primary text-primary-foreground hover:bg-primary/90 inline-flex items-center justify-center rounded-lg px-4 py-2 text-sm font-semibold"
            >
              Start free
            </Link>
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
