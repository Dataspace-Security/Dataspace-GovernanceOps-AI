import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { parseJsonResponse } from "./adapter";
import { EnrichmentSchema, InterviewTurnSchema } from "./schemas";

const schema = z.object({ a: z.number(), b: z.string() });

describe("parseJsonResponse", () => {
  it("parses valid JSON matching the schema", () => {
    expect(parseJsonResponse('{"a":1,"b":"x"}', schema)).toEqual({
      a: 1,
      b: "x",
    });
  });
  it("returns null for null/empty content", () => {
    expect(parseJsonResponse(null, schema)).toBeNull();
    expect(parseJsonResponse("", schema)).toBeNull();
  });
  it("returns null for invalid JSON", () => {
    expect(parseJsonResponse("not json", schema)).toBeNull();
  });
  it("extracts a JSON object from a fenced/code block", () => {
    expect(parseJsonResponse('```json\n{"a":2,"b":"y"}\n```', schema)).toEqual({
      a: 2,
      b: "y",
    });
  });
  it("returns null when JSON doesn't match the schema", () => {
    expect(parseJsonResponse('{"a":"nope"}', schema)).toBeNull();
  });
  it("validates the real enrichment + interview schemas", () => {
    expect(
      parseJsonResponse(
        JSON.stringify({ executiveSummary: "ok", roadmap: [], items: [] }),
        EnrichmentSchema,
      ),
    ).not.toBeNull();
    expect(
      parseJsonResponse(
        JSON.stringify({ reply: "hi", done: false }),
        InterviewTurnSchema,
      ),
    ).not.toBeNull();
  });
});

describe("hard separation: lib/assessment must not import lib/ai", () => {
  it("has zero AI imports in the rule engine", () => {
    const dir = join(process.cwd(), "src/lib/assessment");
    const offenders: string[] = [];
    for (const f of readdirSync(dir)) {
      if (!f.endsWith(".ts")) continue;
      const src = readFileSync(join(dir, f), "utf8");
      if (/from\s+["'].*lib\/ai/.test(src) || /lib\/ai/.test(src)) {
        offenders.push(f);
      }
    }
    expect(offenders).toEqual([]);
  });
});
