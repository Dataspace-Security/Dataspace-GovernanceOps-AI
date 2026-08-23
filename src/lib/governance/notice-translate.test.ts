import { describe, it, expect, beforeEach } from "vitest";
import {
  pickSourceNoticeText,
  resolveNoticeForLanguage,
  isNoticeLanguageCode,
  _resetNoticeTranslateCacheForTests,
} from "./notice-translate";

const full = (language: string, mark = "X") => ({
  language,
  purposesData: `We collect email for ${mark}.`,
  rights: `Contact the DPO (${mark}).`,
  grievance: `Complain to the Board (${mark}).`,
});

describe("pickSourceNoticeText", () => {
  beforeEach(() => {
    _resetNoticeTranslateCacheForTests();
  });

  it("prefers complete English when present", () => {
    const src = pickSourceNoticeText([full("hi"), full("en")]);
    expect(src?.language).toBe("en");
  });

  it("falls back to the first complete language", () => {
    const src = pickSourceNoticeText([full("hi"), full("ta")]);
    expect(src?.language).toBe("hi");
  });

  it("returns null when nothing is complete", () => {
    expect(
      pickSourceNoticeText([
        { language: "en", purposesData: "a", rights: "", grievance: "c" },
      ]),
    ).toBeNull();
  });
});

describe("isNoticeLanguageCode", () => {
  it("accepts offered codes only", () => {
    expect(isNoticeLanguageCode("hi")).toBe(true);
    expect(isNoticeLanguageCode("xx")).toBe(false);
  });
});

describe("resolveNoticeForLanguage", () => {
  beforeEach(() => {
    _resetNoticeTranslateCacheForTests();
  });

  it("returns saved English without calling AI", async () => {
    const en = full("en");
    const result = await resolveNoticeForLanguage({
      token: "tok",
      version: 1,
      texts: [en],
      targetLang: "en",
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.mode).toBe("saved");
    expect(result.text.purposesData).toBe(en.purposesData);
  });

  it("translates from English even when a legacy saved row exists", async () => {
    const hi = full("hi", "legacy");
    const result = await resolveNoticeForLanguage({
      token: "tok",
      version: 1,
      texts: [full("en"), hi],
      targetLang: "hi",
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.status).toBe(503);
  });

  it("rejects unsupported languages", async () => {
    const result = await resolveNoticeForLanguage({
      token: "tok",
      version: 1,
      texts: [full("en")],
      targetLang: "xx",
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.status).toBe(422);
  });

  it("returns 503 when translation is needed but AI is unavailable", async () => {
    // No OPENAI_API_KEY in test → clearer not-configured 503.
    const result = await resolveNoticeForLanguage({
      token: "tok",
      version: 1,
      texts: [full("en")],
      targetLang: "hi",
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.status).toBe(503);
    expect(result.error).toMatch(/OPENAI_API_KEY/i);
  });
});
