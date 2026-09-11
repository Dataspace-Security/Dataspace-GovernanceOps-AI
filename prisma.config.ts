import path from "node:path";
import process from "node:process";
import { defineConfig, type PrismaConfig } from "prisma/config";

if (typeof process.loadEnvFile === "function") {
  try {
    process.loadEnvFile();
  } catch {}
}

// Prisma 6.12 (CI lockfile) requires `earlyAccess`.
// Newer Prisma releases dropped that field from PrismaConfig.
// Cast keeps typecheck green on both versions.
const config = {
  earlyAccess: true,
  schema: path.join("prisma", "schema.prisma"),
} as PrismaConfig;

export default defineConfig(config);
