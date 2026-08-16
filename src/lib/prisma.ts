import "server-only";

import { PrismaClient } from "@prisma/client";

/**
 * Prisma client with production-safe defaults.
 *
 * Connection pooling: add ?connection_limit=N to DATABASE_URL for single-instance
 * deployments. For multi-instance (e.g. Vercel), use a pgbouncer/connection pooler
 * and point DATABASE_URL at the pooler.
 */
const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
    errorFormat: process.env.NODE_ENV === "development" ? "pretty" : "minimal",
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

// Graceful shutdown — close the connection pool on SIGTERM/SIGINT.
if (process.env.NODE_ENV === "production") {
  const shutdown = async () => {
    await prisma.$disconnect();
    process.exit(0);
  };
  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
}
