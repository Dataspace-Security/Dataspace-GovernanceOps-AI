/**
 * OPS-04: Cron idempotency guard.
 *
 * Each cron job gets exactly one execution window: the `CronRun` row is created
 * at the start and marked `done` or `error` at the end. A second invocation
 * for the same job within the same window finds the existing row and returns
 * 409 so the caller knows the job is already running.
 *
 * Usage:
 *   const ok = await cronIdempotent("expire-grants");
 *   if (!ok) return NextResponse.json({ error: "already running" }, { status: 409 });
 */

import { prisma } from "@/lib/prisma";

export type CronIdempotentResult = {
  ok: boolean;
  status: "started" | "already_running" | "stale_cleanup";
};

export async function cronIdempotent(
  job: string,
  staleMs = 5 * 60_000,
): Promise<CronIdempotentResult> {
  const now = new Date();
  const stale = new Date(now.getTime() - staleMs);

  // Clean up stale runs (crashed workers) so they don't block forever.
  await prisma.cronRun.deleteMany({
    where: { job, status: "running", startedAt: { lt: stale } },
  });

  try {
    await prisma.cronRun.create({
      data: { job, status: "running" },
    });
  } catch {
    // Unique constraint hit — another invocation holds the lock.
    return { ok: false, status: "already_running" };
  }

  return { ok: true, status: "started" };
}

export async function cronMarkDone(job: string): Promise<void> {
  await prisma.cronRun.updateMany({
    where: { job },
    data: { status: "done", finishedAt: new Date() },
  });
}

export async function cronMarkError(job: string): Promise<void> {
  await prisma.cronRun.updateMany({
    where: { job },
    data: { status: "error", finishedAt: new Date() },
  });
}
