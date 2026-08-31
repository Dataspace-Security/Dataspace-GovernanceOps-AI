import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

/**
 * Health-check endpoint that verifies:
 *  1. The app is running
 *  2. Database connectivity (trivial query)
 *
 * - GET /api/health        — full health check (used by CI deploy verification)
 * - GET /api/health?probe  — lightweight liveness probe (no DB check)
 *
 * Returns 200 when healthy, 503 when degraded.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const startTime = Date.now();

type CheckResult = { status: "healthy" | "unhealthy"; detail?: string };
type HealthReport = {
  status: "healthy" | "degraded";
  uptime: string;
  timestamp: string;
  checks: Record<string, CheckResult>;
};

async function checkDb(): Promise<CheckResult> {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return { status: "healthy" };
  } catch (err) {
    return {
      status: "unhealthy",
      detail: err instanceof Error ? err.message : "unknown error",
    };
  }
}

export async function GET(request: Request) {
  const url = new URL(request.url);

  // Lightweight liveness probe — skip DB check.
  if (url.searchParams.get("probe") === "1") {
    return NextResponse.json(
      { status: "alive", timestamp: new Date().toISOString() },
      { status: 200 },
    );
  }

  const db = await checkDb();
  const checks: Record<string, CheckResult> = {
    app: { status: "healthy" },
    db,
  };

  const overall = Object.values(checks).every((c) => c.status === "healthy")
    ? "healthy"
    : "degraded";

  const report: HealthReport = {
    status: overall,
    uptime: `${Math.floor((Date.now() - startTime) / 1000)}s`,
    timestamp: new Date().toISOString(),
    checks,
  };

  return NextResponse.json(report, {
    status: overall === "healthy" ? 200 : 503,
    headers: {
      "Cache-Control": "no-store, max-age=0",
    },
  });
}
