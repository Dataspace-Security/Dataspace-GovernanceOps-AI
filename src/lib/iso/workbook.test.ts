import { describe, it, expect } from "vitest";
import { parseCsv } from "./workbook";
import { toCsv } from "@/lib/compliance/registers";

describe("parseCsv (round-trips toCsv output)", () => {
  it("parses a simple header + rows", () => {
    const csv = toCsv(
      ["title", "status"],
      [
        ["OpenSSL CVE", "open"],
        ["Backup test", "done"],
      ],
    );
    expect(parseCsv(csv)).toEqual([
      ["title", "status"],
      ["OpenSSL CVE", "open"],
      ["Backup test", "done"],
    ]);
  });

  it("handles quoted commas, embedded quotes and newlines", () => {
    const csv = toCsv(
      ["name", "note"],
      [
        ["Smith, A.", 'He said "hi"'],
        ["Multi\nline", "plain"],
      ],
    );
    expect(parseCsv(csv)).toEqual([
      ["name", "note"],
      ["Smith, A.", 'He said "hi"'],
      ["Multi\nline", "plain"],
    ]);
  });

  it("keeps empty trailing cells", () => {
    const csv = toCsv(["a", "b", "c"], [["x", "", ""]]);
    expect(parseCsv(csv)).toEqual([
      ["a", "b", "c"],
      ["x", "", ""],
    ]);
  });
});
