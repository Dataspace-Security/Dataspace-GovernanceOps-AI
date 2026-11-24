import { describe, it, expect } from "vitest";
import {
  assertSeedTargetAllowed,
  demoPasswordFrom,
  dbHostOf,
  isLocalDbHost,
} from "../prisma/seed-guard";

const LOCAL = "postgresql://app:password@127.0.0.1:5432/dataspace";
const LOCALHOST = "postgresql://user:pass@localhost:5432/dataspace";
const REMOTE =
  "postgresql://neon-user:secret@ep-abc-xyz.us-east-1.aws.neon.tech/governanceops";
const SOCKET = "postgresql://?host=/var/run/postgresql";

describe("dbHostOf", () => {
  it("reads the host from a standard URL", () => {
    expect(dbHostOf(REMOTE)).toBe("ep-abc-xyz.us-east-1.aws.neon.tech");
    expect(dbHostOf(LOCAL)).toBe("127.0.0.1");
  });

  it("reads unix socket paths from the ?host= parameter", () => {
    expect(dbHostOf(SOCKET)).toBe("/var/run/postgresql");
  });

  it("returns null for an unparseable URL", () => {
    expect(dbHostOf("not a url")).toBeNull();
  });
});

describe("isLocalDbHost", () => {
  it("accepts localhost, loopback and unix sockets", () => {
    expect(isLocalDbHost(LOCALHOST)).toBe(true);
    expect(isLocalDbHost(LOCAL)).toBe(true);
    expect(isLocalDbHost(SOCKET)).toBe(true);
  });

  it("rejects managed-database hostnames", () => {
    expect(isLocalDbHost(REMOTE)).toBe(false);
    expect(isLocalDbHost(undefined)).toBe(false);
  });
});

describe("assertSeedTargetAllowed", () => {
  it("allows a local database in a non-production environment", () => {
    expect(() =>
      assertSeedTargetAllowed(LOCAL, { NODE_ENV: "development" }),
    ).not.toThrow();
  });

  it("refuses a remote database host", () => {
    expect(() => assertSeedTargetAllowed(REMOTE, {})).toThrow(/not local/);
  });

  it("refuses when NODE_ENV is production, even for a local host", () => {
    expect(() =>
      assertSeedTargetAllowed(LOCAL, { NODE_ENV: "production" }),
    ).toThrow(/production/);
  });

  it("refuses when DATABASE_URL is missing entirely", () => {
    expect(() => assertSeedTargetAllowed(undefined, {})).toThrow(
      /DATABASE_URL/,
    );
  });

  it("honours the explicit ALLOW_NON_LOCAL_SEED override", () => {
    expect(() =>
      assertSeedTargetAllowed(REMOTE, {
        NODE_ENV: "production",
        ALLOW_NON_LOCAL_SEED: "true",
      }),
    ).not.toThrow();
  });

  it("ignores the override when the target is already local", () => {
    // No exception and no warning path taken; just check it passes.
    expect(() =>
      assertSeedTargetAllowed(LOCAL, {
        NODE_ENV: "development",
        ALLOW_NON_LOCAL_SEED: "true",
      }),
    ).not.toThrow();
  });
});

describe("demoPasswordFrom", () => {
  it("generates a random password when DEMO_PASSWORD is unset", () => {
    const a = demoPasswordFrom({});
    const b = demoPasswordFrom({});
    expect(a.generated).toBe(true);
    expect(a.password).not.toBe("");
    // Two consecutive runs must not produce the same secret.
    expect(a.password).not.toBe(b.password);
  });

  it("honours an explicit DEMO_PASSWORD", () => {
    const { password, generated } = demoPasswordFrom({
      DEMO_PASSWORD: "ci-demo-password",
    });
    expect(password).toBe("ci-demo-password");
    expect(generated).toBe(false);
  });

  it("ignores short DEMO_PASSWORD values and generates instead", () => {
    const { generated } = demoPasswordFrom({ DEMO_PASSWORD: "abc" });
    expect(generated).toBe(true);
  });
});
