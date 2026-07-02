import { describe, it, expect } from "vitest";
import { matchControlsByKeywords } from "./regwatch-ingest";

const controls = [
  { code: "UC-SEC-03", title: "Personal Data Breach Detection & Notification" },
  { code: "UC-CON-01", title: "Consent Collection" },
  { code: "UC-XBR-01", title: "Cross-Border Data Transfer" },
];

describe("matchControlsByKeywords (ingestion rule fallback)", () => {
  it("matches when a control code is mentioned", () => {
    expect(
      matchControlsByKeywords("Update affects UC-CON-01 directly.", controls),
    ).toEqual(["UC-CON-01"]);
  });

  it("matches on significant title words", () => {
    const hits = matchControlsByKeywords(
      "New rules tighten breach notification timelines and cross-border transfer.",
      controls,
    );
    expect(hits).toContain("UC-SEC-03"); // "breach"/"notification"
    expect(hits).toContain("UC-XBR-01"); // "cross"/"border"/"transfer"
  });

  it("returns nothing when no control is relevant", () => {
    expect(
      matchControlsByKeywords(
        "Unrelated press release about hiring.",
        controls,
      ),
    ).toEqual([]);
  });

  it("is case-insensitive and de-duplicates", () => {
    const hits = matchControlsByKeywords(
      "consent CONSENT collection of consent",
      controls,
    );
    expect(hits).toEqual(["UC-CON-01"]);
  });
});
