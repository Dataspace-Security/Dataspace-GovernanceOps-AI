import { describe, it, expect } from "vitest";
import {
  buildCapaLog,
  capaRollup,
  normalizeInternal,
  normalizeExternal,
  type InternalFindingLite,
  type ExternalFindingLite,
} from "./capa";

const NOW = new Date("2026-06-15T00:00:00Z");

const internal = (over: Partial<InternalFindingLite>): InternalFindingLite => ({
  id: "i1",
  controlCode: "A.8.8",
  type: "minor",
  description: "Patch SLA exceeded",
  ownerRole: "IT Ops",
  dueDate: null,
  status: "open",
  createdAt: new Date("2026-06-01T00:00:00Z"),
  ...over,
});

const external = (over: Partial<ExternalFindingLite>): ExternalFindingLite => ({
  id: "e1",
  controlCode: null,
  severity: "high",
  status: "open",
  title: "ISMS scope unclear",
  detail: "Boundaries not documented",
  createdAt: new Date("2026-06-10T00:00:00Z"),
  ...over,
});

describe("iso/capa normalize", () => {
  it("flags overdue only for open internal findings past due", () => {
    const past = normalizeInternal(
      internal({ dueDate: new Date("2026-06-01T00:00:00Z"), status: "open" }),
      NOW,
    );
    expect(past.overdue).toBe(true);
    expect(past.isOpen).toBe(true);

    const closedPast = normalizeInternal(
      internal({ dueDate: new Date("2026-06-01T00:00:00Z"), status: "closed" }),
      NOW,
    );
    expect(closedPast.overdue).toBe(false);
    expect(closedPast.isOpen).toBe(false);
  });

  it("treats a verified internal finding as no longer open", () => {
    const v = normalizeInternal(internal({ status: "verified" }), NOW);
    expect(v.isOpen).toBe(false);
    expect(v.isMajor).toBe(false);
  });

  it("marks a high-severity open external finding as major; resolved → closed", () => {
    const open = normalizeExternal(external({ severity: "high" }));
    expect(open.source).toBe("external");
    expect(open.isMajor).toBe(true);
    expect(open.ref).toBe("Management-system"); // no controlCode

    const resolved = normalizeExternal(external({ status: "resolved" }));
    expect(resolved.isOpen).toBe(false);
    expect(resolved.isMajor).toBe(false);
  });
});

describe("iso/capa rollup + merge", () => {
  it("rolls up across both sources and sorts open-first", () => {
    const log = buildCapaLog(
      [
        internal({ id: "i-open", status: "open", type: "major" }),
        internal({ id: "i-closed", status: "closed" }),
      ],
      [external({ id: "e-open", status: "open", severity: "high" })],
      NOW,
    );
    expect(log).toHaveLength(3);
    // closed item sinks below open items
    expect(log[log.length - 1].id).toBe("i-closed");

    const r = capaRollup(log);
    expect(r.total).toBe(3);
    expect(r.open).toBe(2);
    expect(r.internal).toBe(2);
    expect(r.external).toBe(1);
    expect(r.majorOpen).toBe(2); // major internal + high external, both open
  });
});
