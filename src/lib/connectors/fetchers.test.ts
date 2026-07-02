import { describe, it, expect } from "vitest";
import { getFetcher, hasLiveFetcher } from "./fetchers";

describe("live evidence fetchers", () => {
  it("has Bearer-token adapters for the OAuth evidence providers", () => {
    for (const key of ["m365", "azure", "sharepoint", "google"]) {
      expect(hasLiveFetcher(key), key).toBe(true);
      expect(typeof getFetcher(key)).toBe("function");
    }
  });

  it("has no live adapter for AWS (SigV4) or ticketing/manual yet", () => {
    // AWS needs request signing via the SDK; ticketing/manual pull no evidence.
    for (const key of ["aws", "jira", "servicenow", "manual"]) {
      expect(hasLiveFetcher(key), key).toBe(false);
      expect(getFetcher(key)).toBeUndefined();
    }
  });
});
