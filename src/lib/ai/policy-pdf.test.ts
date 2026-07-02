import { describe, it, expect } from "vitest";
import { markdownToBlocks } from "@/lib/docx";
import {
  buildPolicyPdf,
  buildPolicyDocx,
  POLICY_FRAMEWORK_META,
} from "./policy-pdf";

const SAMPLE = `# Privacy Policy — Acme Corp

## 1. Introduction
Acme Corp is committed to protecting personal data.

## 2. Security
We apply reasonable safeguards.`;

describe("markdownToBlocks", () => {
  it("splits a heading from its body even without a blank line between", () => {
    const blocks = markdownToBlocks(SAMPLE);
    expect(blocks).toEqual([
      { type: "h1", text: "Privacy Policy — Acme Corp" },
      { type: "h2", text: "1. Introduction" },
      {
        type: "p",
        text: "Acme Corp is committed to protecting personal data.",
      },
      { type: "h2", text: "2. Security" },
      { type: "p", text: "We apply reasonable safeguards." },
    ]);
  });

  it("keeps blank-line-separated heading and body as separate blocks", () => {
    const blocks = markdownToBlocks("## Heading\n\nBody text.");
    expect(blocks).toEqual([
      { type: "h2", text: "Heading" },
      { type: "p", text: "Body text." },
    ]);
  });
});

describe("buildPolicyPdf", () => {
  it("renders a valid PDF for each framework", async () => {
    for (const framework of ["dpdp", "sebi_cscrf"] as const) {
      const bytes = await buildPolicyPdf({
        title: "Test Policy",
        framework,
        company: "Acme",
        dateStr: "13 Jun 2026",
        contentMarkdown: SAMPLE,
      });
      // %PDF magic header
      expect(Buffer.from(bytes.slice(0, 5)).toString("latin1")).toBe("%PDF-");
      expect(bytes.length).toBeGreaterThan(1000);
    }
  });

  it("tolerates smart punctuation / unicode dashes without throwing", async () => {
    const bytes = await buildPolicyPdf({
      title: "Policy — “Quoted”",
      framework: "sebi_cscrf",
      company: "O’Brien & Co. – Mumbai",
      dateStr: "13 Jun 2026",
      contentMarkdown: "## Section\nText with a bullet • and an em—dash.",
    });
    expect(Buffer.from(bytes.slice(0, 5)).toString("latin1")).toBe("%PDF-");
  });
});

describe("buildPolicyDocx", () => {
  it("produces a non-empty .docx (zip) buffer", () => {
    const buf = buildPolicyDocx({
      title: "Test Policy",
      framework: "dpdp",
      company: "Acme",
      dateStr: "13 Jun 2026",
      contentMarkdown: SAMPLE,
    });
    expect(buf.length).toBeGreaterThan(0);
    expect(buf.subarray(0, 2).toString("latin1")).toBe("PK"); // zip magic
  });
});

describe("POLICY_FRAMEWORK_META", () => {
  it("brands each framework distinctly", () => {
    expect(POLICY_FRAMEWORK_META.dpdp.eyebrow).toBe("DPDP");
    expect(POLICY_FRAMEWORK_META.sebi_cscrf.eyebrow).toBe("SEBI CSCRF");
    expect(POLICY_FRAMEWORK_META.dpdp.subtitle).not.toBe(
      POLICY_FRAMEWORK_META.sebi_cscrf.subtitle,
    );
  });
});
