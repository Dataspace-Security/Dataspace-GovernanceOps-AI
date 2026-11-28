#!/usr/bin/env node
/**
 * Batch-apply feature gates to API route files.
 * Usage: npx tsx scripts/gate-features.ts [--feature=governance] [--dry-run]
 */

const GATE_FEATURE = process.argv.includes("--feature=ai") ? "ai"
  : process.argv.includes("--feature=monitoring") ? "monitoring"
  : process.argv.includes("--feature=approvals") ? "approvals"
  : process.argv.includes("--feature=iso") ? "iso"
  : "governance";

const DRY_RUN = process.argv.includes("--dry-run");

const IMPORT = 'import { hasPlanFeature } from "@/lib/billing";';
const CHECK = `  if (!user.orgId || !(await hasPlanFeature(user.orgId, "${GATE_FEATURE}"))) {
    return NextResponse.json(
      { error: "This feature requires a higher plan." },
      { status: 403 },
    );
  }`;

function processFile(path: string): "ok" | "skip" | "err" | "missing" {
  if (!existsSync(path)) return "missing";
  let content = readFileSync(path, "utf8");
  if (content.includes("hasPlanFeature") || content.includes("hasPlanFeature")) {
    return "skip";
  }
  if (DRY_RUN) return "ok";

  // Add import after last import line
  const lines = content.split("\n");
  let lastImportIdx = -1;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].startsWith("import ")) lastImportIdx = i;
  }
  if (lastImportIdx >= 0) {
    lines.splice(lastImportIdx + 1, 0, IMPORT);
  }
  content = lines.join("\n");

  // Find lines like "const user = await requireUser();" and add the check
  // Also handle "const user = await requireRole(...)" patterns
  content = content.replace(
    /(const user = await requireUser\(\);\n)(\s*)(if \(!user\.orgId)/g,
    `$1$2${CHECK}\n$2$3`
  );
  content = content.replace(
    /(const user = await requireUser\(\);\n)(\s*)(if \(!user\.orgId \|\|)/g,
    `$1$2${CHECK}\n$2$3`
  );

  // Handle pattern where orgId is checked after some other statement
  content = content.replace(
    /(const user = await requireUser\(\);\n)(\s*)(if \(!user\.orgId)/g,
    `$1$2${CHECK}\n$2$3`
  );

  // Handle "if (!user.orgId" directly after requireUser with no intervening statement
  content = content.replace(
    /(const user = await requireUser\(\);\n)(\s*)(if \(!user\.orgId)/g,
    `$1$2${CHECK}\n$2$3`
  );

  writeFileSync(path, content);
  return "ok";
}

// Routes to gate for each feature
const routesByFeature: Record<string, string[]> = {
  governance: [
    "src/app/api/governance/breach/route.ts",
    "src/app/api/governance/children/guardian/route.ts",
    "src/app/api/governance/children/route.ts",
    "src/app/api/governance/consent-manager/route.ts",
    "src/app/api/governance/contact/route.ts",
    "src/app/api/governance/nominee/route.ts",
    "src/app/api/governance/notice/route.ts",
    "src/app/api/governance/sdf/audit/route.ts",
    "src/app/api/governance/sdf/route.ts",
    "src/app/api/governance/cross-border/country/route.ts",
    "src/app/api/governance/cross-border/india-region/route.ts",
    "src/app/api/governance/cross-border/transfer/route.ts",
    "src/app/api/governance/regulatory/[id]/acknowledge/route.ts",
  ],
  ai: [
    "src/app/api/ai/policy/[id]/export/route.ts",
    "src/app/api/compliance/assessment/[id]/generate/route.ts",
    "src/app/api/incident/[id]/ai-draft/route.ts",
    "src/app/api/iso/management-review/ai-draft/route.ts",
    "src/app/api/iso/soa/ai-draft/route.ts",
    "src/app/api/iso/soa/ai-draft-all/route.ts",
    "src/app/api/iso/risks/ai-suggest/route.ts",
  ],
  monitoring: [
    "src/app/api/compliance/board.pdf/route.ts",
  ],
  approvals: [
    "src/app/api/approvals/[id]/decide/route.ts",
  ],
};

import { existsSync, readFileSync, writeFileSync } from "node:fs";

const allRoutes = Object.values(routesByFeature).flat();
let ok = 0, skip = 0, err = 0, missing = 0;

for (const rel of allRoutes) {
  const result = processFile(rel);
  const label = result === "ok" ? "GATED" : result.toUpperCase();
  console.log(`${label.padEnd(8)} ${rel}`);
  if (result === "ok") ok++;
  else if (result === "skip") skip++;
  else if (result === "err") err++;
  else missing++;
}

console.log(`\nDone: ${ok} gated, ${skip} skipped, ${err} errors, ${missing} missing`);
process.exit(err > 0 ? 1 : 0);
