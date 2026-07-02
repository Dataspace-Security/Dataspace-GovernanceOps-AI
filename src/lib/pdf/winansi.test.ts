import { describe, it, expect } from "vitest";
import { winAnsi } from "./winansi";

describe("winAnsi", () => {
  it("passes through plain ASCII unchanged", () => {
    expect(winAnsi("A.8.8 phishing risk")).toBe("A.8.8 phishing risk");
  });
  it("preserves Latin-1 accented characters (café, José, ©, °)", () => {
    expect(winAnsi("café José © 50°")).toBe("café José © 50°");
  });
  it("transliterates common typography to ASCII", () => {
    expect(winAnsi("≤ 2% and ≥ 99.9%")).toBe("<= 2% and >= 99.9%");
    expect(winAnsi("risk → control")).toBe("risk -> control");
    expect(winAnsi("5 × 5")).toBe("5 x 5");
    expect(winAnsi("“quoted” ‘word’ — dash …")).toBe(
      "\"quoted\" 'word' - dash ...",
    );
  });
  it("replaces emoji and CJK (anything outside Latin-1) with ?", () => {
    expect(winAnsi("alert ☕ 中文 🚨")).toBe("alert ? ?? ?");
  });
  it("handles empty string", () => {
    expect(winAnsi("")).toBe("");
  });
  it("never leaves a codepoint above 0xFF (would crash pdf-lib WinAnsi)", () => {
    const hostile = "≤ café 中文 ☕ ≥99% ✓ ™ → 𝔘𝔫𝔦𝔠𝔬𝔡𝔢";
    for (const ch of winAnsi(hostile)) {
      expect(ch.codePointAt(0)!).toBeLessThanOrEqual(0xff);
    }
  });
  it("strips C0/C1 control chars that pdf-lib WinAnsi cannot encode", () => {
    // 0x81/0x8D/0x8F/0x90/0x9D are undefined in cp1252; 0x00/0x1F/0x7F/0x80/0x9F
    // are control codes. pdf-lib throws on all of them — they must be dropped so
    // an admin-controlled value (e.g. a Consent Manager provider name) can't 500
    // the PDF export.
    const ctrl = [0x00, 0x1f, 0x7f, 0x80, 0x81, 0x8d, 0x8f, 0x90, 0x9d, 0x9f]
      .map((c) => String.fromCharCode(c))
      .join("");
    const hostile = `Acme${ctrl}Consent Inc${ctrl}`;
    expect(winAnsi(hostile)).toBe("AcmeConsent Inc");
    for (const ch of winAnsi(hostile)) {
      const cp = ch.codePointAt(0)!;
      const drawable = cp >= 0x20 && (cp < 0x7f || cp > 0x9f);
      expect(drawable).toBe(true);
    }
  });
});
