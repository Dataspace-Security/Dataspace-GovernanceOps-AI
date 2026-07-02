import { describe, it, expect } from "vitest";
import { connectorProvenanceNote } from "./provenance";

describe("connectorProvenanceNote", () => {
  it("formats the provenance line with provider + date", () => {
    expect(connectorProvenanceNote("Microsoft 365", "2026-06-15", null)).toBe(
      "Collected from Microsoft 365 on 2026-06-15.",
    );
  });

  it("appends a non-empty source note", () => {
    expect(
      connectorProvenanceNote(
        "AWS",
        "2026-06-15",
        "S3 default-encryption enabled.",
      ),
    ).toBe("Collected from AWS on 2026-06-15. S3 default-encryption enabled.");
  });

  it("ignores blank source notes", () => {
    expect(connectorProvenanceNote("Jira", "2026-06-15", "   ")).toBe(
      "Collected from Jira on 2026-06-15.",
    );
  });
});
