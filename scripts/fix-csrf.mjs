/**
 * Apply CSRF fix to all client-side .tsx files with state-changing fetch calls.
 *
 * For each file:
 * 1. Add `import { csrfHeaders } from "@/lib/csrf";` to imports
 * 2. For every state-changing fetch (POST/PATCH/PUT/DELETE):
 *    - Add csrfHeaders() to headers
 *    - Add credentials: "include" if missing
 */

import fs from "fs";
import path from "path";
import { execSync } from "child_process";

const REPO_ROOT =
  "D:\\Projects\\Dataspace_Security\\Dataspace-GovernanceOps-AI";

function findFetchBlocks(text) {
  const blocks = [];
  let i = 0;

  while ((i = text.indexOf("fetch(", i)) !== -1) {
    // Skip to the options object '{', skipping over template literals and strings
    let braceStart = -1;
    let searchPos = i;
    while (searchPos < text.length) {
      const char = text[searchPos];
      if (char === "`") {
        // Skip entire template literal
        searchPos = text.indexOf("`", searchPos + 1);
        if (searchPos === -1) break;
        searchPos++;
      } else if (char === '"' || char === "'") {
        // Skip string literal
        const quote = char;
        searchPos = text.indexOf(quote, searchPos + 1);
        if (searchPos === -1) break;
        searchPos++;
      } else if (char === "{") {
        braceStart = searchPos;
        break;
      } else {
        searchPos++;
      }
    }
    if (braceStart === -1) break;

    let depth = 0;
    let inStr = false;
    let strCh = null;
    let blockEnd = -1;

    for (let j = braceStart; j < text.length; j++) {
      const ch = text[j];

      if (inStr) {
        if (ch === "\\") {
          j++;
          continue;
        }
        if (ch === strCh) inStr = false;
        continue;
      }

      if (ch === '"' || ch === "'" || ch === "`") {
        inStr = true;
        strCh = ch;
        continue;
      }

      if (ch === "{") depth++;
      if (ch === "}") {
        depth--;
        if (depth === 0) {
          blockEnd = j;
          break;
        }
      }
    }

    if (blockEnd === -1) {
      i = braceStart + 1;
      continue;
    }

    blocks.push({
      start: i,
      end: blockEnd + 1,
      block: text.slice(i, blockEnd + 1),
    });

    i = blockEnd + 1;
  }

  return blocks;
}

function fixBlock(block) {
  const hasCsrf = block.includes("csrfHeaders");
  if (hasCsrf) return null;

  const methodMatch = block.match(/method:\s*"([^"]+)"/);
  if (!methodMatch) return null;
  const method = methodMatch[1].toUpperCase();
  if (!["POST", "PATCH", "PUT", "DELETE"].includes(method)) return null;

  let fixed = block;
  const needsCreds = !block.includes("credentials:");
  const hasContentType =
    block.includes('"Content-Type"') || block.includes('"content-type"');

  if (needsCreds) {
    fixed = fixed.replace(
      /(method:\s*"[^"]+",)\n(\s*)/,
      `$1\n$2credentials: "include",\n$2`,
    );
  }

  if (hasContentType) {
    fixed = fixed.replace(
      /(headers:\s*\{\s*"Content-Type":\s*"application\/json"|headers:\s*\{\s*"content-type":\s*"application\/json")(\s*\})/,
      "$1, ...csrfHeaders()$2",
    );
  } else {
    const hasHeaders = fixed.includes("headers:");
    if (!hasHeaders) {
      if (fixed.includes("body:")) {
        fixed = fixed.replace(
          /(\n)(\s*)(body:)/,
          `\n$2headers: csrfHeaders(),\n$2$3`,
        );
      } else {
        fixed = fixed.replace(
          /(\n)(\s*)\}\);/,
          `\n$2headers: csrfHeaders(),\n$2});`,
        );
      }
    }
  }

  return fixed === block ? null : fixed;
}

function addImport(content) {
  if (content.includes('from "@/lib/csrf"')) return content;

  const lines = content.split("\n");
  let lastLibImport = -1;

  for (let i = 0; i < lines.length; i++) {
    if (lines[i].includes('from "@/lib/')) {
      lastLibImport = i;
    }
  }

  if (lastLibImport >= 0) {
    lines.splice(
      lastLibImport + 1,
      0,
      'import { csrfHeaders } from "@/lib/csrf";',
    );
    return lines.join("\n");
  }

  let lastImport = -1;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].startsWith("import ")) {
      lastImport = i;
    }
  }

  if (lastImport >= 0) {
    lines.splice(
      lastImport + 1,
      0,
      'import { csrfHeaders } from "@/lib/csrf";',
    );
    return lines.join("\n");
  }

  return content;
}

function processFile(filePath) {
  const original = fs.readFileSync(filePath, "utf8");
  let text = original;
  let fixCount = 0;

  const blocks = findFetchBlocks(text);

  for (let i = blocks.length - 1; i >= 0; i--) {
    const { start, end, block } = blocks[i];
    const fixed = fixBlock(block);

    if (fixed) {
      text = text.slice(0, start) + fixed + text.slice(end);
      fixCount++;
    }
  }

  if (fixCount > 0) {
    text = addImport(text);
    fs.writeFileSync(filePath, text, "utf8");
  }

  return fixCount;
}

function main() {
  const result = execSync(
    `find src/app/[locale] -name "*.tsx" -exec grep -l 'method:.*"\\(POST\\|PATCH\\|PUT\\|DELETE\\)"' {} +`,
    { cwd: REPO_ROOT, encoding: "utf8", timeout: 60000 },
  );

  const allFiles = result.split("\n").filter(Boolean);

  const files = [];
  for (const relPath of allFiles) {
    const fullPath = path.join(REPO_ROOT, relPath);
    const content = fs.readFileSync(fullPath, "utf8");
    if (!content.includes("csrfHeaders")) {
      files.push(fullPath);
    }
  }

  console.log(`Found ${files.length} files to fix\n`);

  let totalFixes = 0;
  for (const filePath of files) {
    try {
      const count = processFile(filePath);
      if (count > 0) {
        totalFixes += count;
        const rel = path.relative(REPO_ROOT, filePath);
        console.log(`  ✓ ${rel} (${count} fetch calls fixed)`);
      }
    } catch (err) {
      const rel = path.relative(REPO_ROOT, filePath);
      console.error(`  ✗ ${rel}: ${err.message}`);
    }
  }

  console.log(
    `\nTotal: ${totalFixes} fetch calls fixed across ${files.length} files`,
  );
}

main();
