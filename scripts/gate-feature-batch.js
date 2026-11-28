#!/usr/bin/env node
/**
 * API-15 feature-gate patcher.
 *
 * Usage: node scripts/gate-feature-batch.js <feature> <route1> <route2> ...
 *
 * The <feature> argument is the hasPlanFeature key (e.g. "governance", "ai").
 * Each route file must use `await requireUser()` and check `user.orgId`.
 *
 * The script:
 *   1. Adds `import { hasPlanFeature } from "@/lib/billing";`
 *   2. Replaces the orgId guard after requireUser() with a type-safe gate
 *      (no `await` inside the `||` condition to preserve narrowing).
 *   3. Skips files already containing hasPlanFeature.
 */

const feature = process.argv[2];
const routes = process.argv.slice(3);

if (!feature || routes.length === 0) {
  console.error("Usage: node scripts/gate-feature-batch.js <feature> <route...>");
  process.exit(1);
}

const IMPORT = 'import { hasPlanFeature } from "@/lib/billing";';
const GATE_BLOCK = `  if (user instanceof Response || !user.orgId) return user;
  if (!(await hasPlanFeature(user.orgId, "${feature}"))) {
    return NextResponse.json(
      { error: "This feature requires a higher plan." },
      { status: 403 },
    );
  }`;

let ok = 0, skip = 0, err = 0;

for (const rel of routes) {
  try {
    let content = require("fs").readFileSync(rel, "utf8");
    if (content.includes("hasPlanFeature")) {
      console.log(`SKIP ${rel}`);
      skip++;
      continue;
    }
    const lines = content.split("\n");
    let lastImportEnd = -1;
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].startsWith("import ") || lines[i].endsWith(";")) {
        lastImportEnd = i;
      }
    }
    if (lastImportEnd >= 0) {
      lines.splice(lastImportEnd + 1, 0, IMPORT);
    }
    content = lines.join("\n");

    // Replace "const user = await requireUser();\n  if (!user.orgId"
    // with the gate block (check Response first to preserve narrowing).
    content = content.replace(
      /(const user = await requireUser\(\);\n)(\s*)(if \(!user\.orgId)/g,
      `$1$2if (user instanceof Response) return user;\n$2if (!user.orgId) return NextResponse.json({ error: "No organisation" }, { status: 400 });\n$2if (!(await hasPlanFeature(user.orgId, "${feature}")))\n$2  return NextResponse.json({ error: "This feature requires a higher plan." }, { status: 403 });\n$2$3`
    );
    // Replace "const user = await requireUser();\n  if (!user.orgId ||"
    content = content.replace(
      /(const user = await requireUser\(\);\n)(\s*)(if \(!user\.orgId \|\|)/g,
      `$1$2if (user instanceof Response) return user;\n$2if (!user.orgId) return NextResponse.json({ error: "No organisation" }, { status: 400 });\n$2if (!(await hasPlanFeature(user.orgId, "${feature}")))\n$2  return NextResponse.json({ error: "This feature requires a higher plan." }, { status: 403 });\n$2if (`
    );
    // Replace "const user = await requireRole(...);\n  if (...)"
    content = content.replace(
      /(const user = await requireRole\([^)]+\);\n)(\s*)(if \(!user)/g,
      `$1$2if (user instanceof Response) return user;\n$2if (!user.orgId) return NextResponse.json({ error: "No organisation" }, { status: 400 });\n$2if (!(await hasPlanFeature(user.orgId, "${feature}")))\n$2  return NextResponse.json({ error: "This feature requires a higher plan." }, { status: 403 });\n$2$3`
    );

    require("fs").writeFileSync(rel, content);
    console.log(`OK   ${rel}`);
    ok++;
  } catch (e) {
    console.log(`ERR  ${rel}: ${e.message}`);
    err++;
  }
}

console.log(`\nDone: ${ok} gated, ${skip} skipped, ${err} errors`);
process.exit(err > 0 ? 1 : 0);
