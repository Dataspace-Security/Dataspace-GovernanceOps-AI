"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RefreshCw, Home } from "lucide-react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[GlobalError]", error);
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontFamily:
            'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
          background: "#f6f5fb",
          color: "#1d1d24",
        }}
      >
        <div style={{ textAlign: "center", maxWidth: 420, padding: "2rem" }}>
          <div
            style={{
              display: "inline-grid",
              placeItems: "center",
              width: 64,
              height: 64,
              borderRadius: 16,
              background: "#fbeaeb",
              color: "#c5303a",
            }}
          >
            <AlertTriangle size={32} aria-hidden="true" />
          </div>
          <h1
            style={{
              marginTop: 24,
              fontSize: "1.5rem",
              fontWeight: 800,
              letterSpacing: "-0.02em",
            }}
          >
            Something went wrong
          </h1>
          <p
            style={{
              marginTop: 12,
              color: "#6b6a78",
              fontSize: "0.875rem",
              lineHeight: 1.6,
            }}
          >
            An unexpected error occurred. Please refresh the page. If the
            problem persists, contact support.
          </p>
          {error.digest && (
            <p
              style={{
                marginTop: 8,
                color: "#6f6e7c",
                fontSize: "0.75rem",
                fontFamily: "monospace",
              }}
            >
              Ref: {error.digest}
            </p>
          )}
          <div
            style={{
              marginTop: 32,
              display: "flex",
              gap: 12,
              justifyContent: "center",
              flexWrap: "wrap",
            }}
          >
            <button
              onClick={reset}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                padding: "10px 20px",
                borderRadius: 10,
                border: "1px solid #e8e7ef",
                background: "#fff",
                color: "#1d1d24",
                fontSize: "0.875rem",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              <RefreshCw size={16} aria-hidden="true" />
              Try again
            </button>
            <Link
              href="/"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                padding: "10px 20px",
                borderRadius: 10,
                border: "none",
                background: "#534ab7",
                color: "#fff",
                fontSize: "0.875rem",
                fontWeight: 600,
                textDecoration: "none",
              }}
            >
              <Home size={16} aria-hidden="true" />
              Go home
            </Link>
          </div>
        </div>
      </body>
    </html>
  );
}
