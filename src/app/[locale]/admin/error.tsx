"use client";

import { useEffect } from "react";
import { useRouter } from "@/i18n/navigation";

/**
 * Catches errors thrown from admin server components, including
 * ForbiddenError (raised by requireRole when a non-admin tries to
 * view an admin page). Shows a friendly message and a back-to-dashboard
 * button rather than a generic crash screen.
 */
export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const router = useRouter();

  useEffect(() => {
    // Helpful in dev; harmless in prod.
    console.error("[admin] error boundary caught:", error);
  }, [error]);

  const isForbidden =
    error.name === "ForbiddenError" || /forbidden/i.test(error.message);

  return (
    <div className="flex min-h-[40vh] flex-col items-center justify-center gap-4 px-4 text-center">
      <div className="bg-destructive/10 text-destructive inline-flex h-12 w-12 items-center justify-center rounded-full">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          className="h-6 w-6"
          aria-hidden="true"
        >
          <path d="M12 9v4M12 17h.01" />
          <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
        </svg>
      </div>
      <div>
        <h2 className="text-lg font-semibold">
          {isForbidden ? "Access denied" : "Something went wrong"}
        </h2>
        <p className="text-muted-foreground mt-1 max-w-md text-sm">
          {isForbidden
            ? "You don't have permission to view this page. If you believe this is a mistake, contact your organisation admin."
            : "Please refresh the page. If the problem persists, contact support."}
        </p>
      </div>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => router.push("/admin")}
          className="bg-primary text-primary-foreground rounded-btn px-4 py-2 text-sm font-semibold"
        >
          Back to admin dashboard
        </button>
        {!isForbidden && (
          <button
            type="button"
            onClick={reset}
            className="border-border bg-card rounded-btn border px-4 py-2 text-sm font-semibold"
          >
            Try again
          </button>
        )}
      </div>
    </div>
  );
}
