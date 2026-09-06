import { describe, it, expect } from "vitest";
import {
  noticeItemsComplete,
  privacyNoticeReadiness,
  resolveNoticeLanguage,
} from "./privacy-notice";

const full = (language: string) => ({
  language,
  purposesData: "We collect email for X.",
  rights: "Contact the DPO to exercise rights.",
  grievance: "Complain to the grievance officer / Board.",
});

describe("noticeItemsComplete", () => {
  it("requires all three §5 items", () => {
    expect(noticeItemsComplete(full("en"))).toBe(true);
    expect(noticeItemsComplete({ ...full("en"), rights: "  " })).toBe(false);
  });
});

describe("resolveNoticeLanguage", () => {
  it("returns null when nothing is available", () => {
    expect(resolveNoticeLanguage([])).toBeNull();
  });

  it("honours an explicit preferred language when available", () => {
    expect(resolveNoticeLanguage(["en", "hi"], "hi")).toBe("hi");
  });

  it("falls back to English when preferred is missing", () => {
    expect(resolveNoticeLanguage(["en", "hi"], "ta")).toBe("en");
    expect(resolveNoticeLanguage(["en", "hi"])).toBe("en");
  });

  it("falls back to the first available when English is absent", () => {
    expect(resolveNoticeLanguage(["hi", "ta"])).toBe("hi");
  });
});

describe("privacyNoticeReadiness", () => {
  it("configured when published and English is complete", () => {
    const r = privacyNoticeReadiness({
      status: "published",
      texts: [full("en"), full("hi")],
    });
    expect(r.configured).toBe(true);
    expect(r.completeLanguages).toEqual(["en", "hi"]);
    expect(r.missing).toEqual([]);
  });

  it("not configured when only a non-English language is complete", () => {
    const r = privacyNoticeReadiness({
      status: "published",
      texts: [full("hi")],
    });
    expect(r.configured).toBe(false);
    expect(r.missing[0]).toContain("English");
  });

  it("not configured when complete but unpublished", () => {
    const r = privacyNoticeReadiness({ status: "draft", texts: [full("en")] });
    expect(r.configured).toBe(false);
    expect(r.published).toBe(false);
    expect(r.missing).toContain("Publish the notice (Sec.5)");
  });

  it("lists both gaps for an empty notice", () => {
    const r = privacyNoticeReadiness({ status: null, texts: [] });
    expect(r.configured).toBe(false);
    expect(r.missing).toHaveLength(2);
  });
});
