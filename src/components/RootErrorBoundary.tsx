"use client";

import { ErrorBoundary } from "@/components/ErrorBoundary";

interface Props {
  children: React.ReactNode;
}

/**
 * Client-side wrapper that catches render errors anywhere in the app tree.
 * Placed directly inside the root locale layout so a single failure doesn't
 * take down the entire page — the user sees a recovery UI instead of a
 * white screen.
 */
export function RootErrorBoundary({ children }: Props) {
  return (
    <ErrorBoundary
      fallback={
        <div className="flex min-h-[300px] items-center justify-center rounded-lg border border-red-200 bg-red-50 p-8 dark:border-red-800 dark:bg-red-950">
          <div className="max-w-md text-center">
            <h2 className="mb-2 text-lg font-semibold text-red-800 dark:text-red-200">
              Something went wrong
            </h2>
            <p className="mb-4 text-sm text-red-600 dark:text-red-300">
              Please refresh the page. If the problem persists, contact support.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded bg-red-600 px-4 py-2 text-sm text-white hover:bg-red-700"
            >
              Refresh page
            </button>
          </div>
        </div>
      }
    >
      {children}
    </ErrorBoundary>
  );
}
