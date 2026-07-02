import { describe, it, expect } from "vitest";
import { csvCell, toCsv } from "./registers";

describe("csvCell", () => {
  it("leaves simple values unquoted", () => {
    expect(csvCell("alice")).toBe("alice");
    expect(csvCell(42)).toBe("42");
  });
  it("renders null/undefined as empty", () => {
    expect(csvCell(null)).toBe("");
    expect(csvCell(undefined)).toBe("");
  });
  it("quotes and escapes values with commas, quotes or newlines", () => {
    expect(csvCell("a,b")).toBe('"a,b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell("line1\nline2")).toBe('"line1\nline2"');
    // A lone mid-string carriage return must also force quoting so it can't
    // split a row in lenient parsers.
    expect(csvCell("line1\rline2")).toBe('"line1\rline2"');
  });
  it("neutralises spreadsheet formula injection (leading = + - @)", () => {
    expect(csvCell("=SUM(A1:A2)")).toBe("'=SUM(A1:A2)"); // prefixed, no comma → unquoted
    expect(csvCell("+1")).toBe("'+1");
    expect(csvCell("-cmd")).toBe("'-cmd");
    expect(csvCell("@import")).toBe("'@import");
    // A formula payload using comma is both prefixed AND quoted.
    expect(csvCell("=1+2,3")).toBe('"\'=1+2,3"');
    // Ordinary values are untouched.
    expect(csvCell("alice")).toBe("alice");
    expect(csvCell("A.5.1")).toBe("A.5.1");
  });
});

describe("toCsv", () => {
  it("joins a header and rows, escaping cells", () => {
    expect(
      toCsv(
        ["name", "note"],
        [
          ["Acme", "ok"],
          ["Beta, Inc", 'has "quotes"'],
        ],
      ),
    ).toBe('name,note\nAcme,ok\n"Beta, Inc","has ""quotes"""');
  });
  it("renders a header-only CSV when there are no rows", () => {
    expect(toCsv(["a", "b"], [])).toBe("a,b");
  });
});
