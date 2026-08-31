import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

/**
 * Lightweight health-check that verifies:
 *  1. The app is running (always true if this file executes)
 *  2. Database connectivity (can we run a query?)
 *
 * Frontend calls this at /api/health to decide whether to show a
 * "Service unavailable" banner.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const checks: Record<string, { status: string; detail?: string }> = {
    app: { status: "healthy" },
    db: { status: "unknown" },
  };

  // Database liveness probe — no row lock, just a trivial query.
  try {
    await prisma.$queryRaw`SELECT 1`;
    checks.db = { status: "healthy" };
  } catch (err) {
    checks.db = {
      status: "unhealthy",
      detail: err instanceof Error ? err.message : "unknown",
    };
  }

  const overall = Object.values(checks).every((c) => c.status === "healthy")
    ? "healthy"
    : "degraded";

  return NextResponse.json(
    { status: overall, checks, timestamp: new Date().toISOString() },
    { status: overall === "healthy" ? 200 : 503 },
  );
}
