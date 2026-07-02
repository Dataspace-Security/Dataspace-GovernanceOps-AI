import { describe, it, expect } from "vitest";
import { formatPrice, hasRole, roleRank, cn, escapeHtml } from "./utils";

describe("formatPrice", () => {
  it("formats paise as INR rupees", () => {
    expect(formatPrice(499900)).toBe("₹4,999");
  });
  it("formats zero", () => {
    expect(formatPrice(0)).toBe("₹0");
  });
});

describe("role hierarchy", () => {
  it("orders roles correctly", () => {
    expect(roleRank.SUPER_ADMIN).toBeGreaterThan(roleRank.ADMIN);
    expect(roleRank.ADMIN).toBeGreaterThan(roleRank.MEMBER);
    expect(roleRank.MEMBER).toBeGreaterThan(roleRank.VISITOR);
  });
  it("grants access at or above the minimum role", () => {
    expect(hasRole("ADMIN", "ADMIN")).toBe(true);
    expect(hasRole("SUPER_ADMIN", "ADMIN")).toBe(true);
    expect(hasRole("MEMBER", "ADMIN")).toBe(false);
  });
});

describe("cn", () => {
  it("merges truthy classes and drops falsy ones", () => {
    expect(cn("a", false && "b", "c")).toBe("a c");
  });
});

describe("escapeHtml", () => {
  it("neutralizes a script-tag injection payload", () => {
    expect(escapeHtml(`<script>alert('x')</script>`)).toBe(
      "&lt;script&gt;alert(&#39;x&#39;)&lt;/script&gt;",
    );
  });
  it("escapes ampersands and quotes (including attribute breakouts)", () => {
    expect(escapeHtml(`a & "b" 'c'`)).toBe("a &amp; &quot;b&quot; &#39;c&#39;");
    expect(escapeHtml(`" onmouseover="evil()`)).toBe(
      "&quot; onmouseover=&quot;evil()",
    );
  });
  it("leaves plain text untouched", () => {
    expect(escapeHtml("Acme Pvt Ltd")).toBe("Acme Pvt Ltd");
  });
});
