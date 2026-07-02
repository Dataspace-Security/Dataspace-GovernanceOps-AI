import { describe, it, expect } from "vitest";
import {
  remediationRollup,
  seedCandidates,
  type RemediationLite,
  type SeedInput,
} from "./remediation";

const NOW = new Date("2026-06-18T00:00:00Z");
const t = (status: string, due: string | null): RemediationLite => ({
  status,
  dueDate: due ? new Date(due) : null,
});

describe("remediationRollup", () => {
  it("counts by column, overdue (open only) and done %", () => {
    const r = remediationRollup(
      [
        t("todo", "2025-01-01"), // overdue
        t("in_progress", "2030-01-01"), // future
        t("done", "2020-01-01"), // done → not overdue
        t("todo", null),
      ],
      NOW,
    );
    expect(r.total).toBe(4);
    expect(r.todo).toBe(2);
    expect(r.inProgress).toBe(1);
    expect(r.done).toBe(1);
    expect(r.overdue).toBe(1);
    expect(r.donePct).toBe(25);
  });

  it("reports 100% done for an empty board", () => {
    const r = remediationRollup([], NOW);
    expect(r.total).toBe(0);
    expect(r.donePct).toBe(100);
    expect(r.overdue).toBe(0);
  });
});

describe("seedCandidates", () => {
  const input: SeedInput = {
    stage1Blockers: [{ key: "scope", label: "ISMS scope defined" }],
    stage2Blockers: [{ key: "evidence", label: "Evidence coverage" }],
    soaGaps: [
      { code: "A.8.8", title: "Management of technical vulnerabilities" },
    ],
    nonconformities: [
      { id: "nc1", title: "Logging gap", severity: "major" },
      { id: "nc2", title: "Minor doc gap", severity: "minor" },
    ],
  };

  it("maps each gap type to a candidate with a stable source/ref key", () => {
    const out = seedCandidates(input);
    expect(out).toHaveLength(5);
    const byKey = new Map(out.map((c) => [`${c.source}:${c.sourceRef}`, c]));
    expect(byKey.get("stage1:scope")?.priority).toBe("high");
    expect(byKey.get("stage2:evidence")?.priority).toBe("high");
    expect(byKey.get("soa_gap:A.8.8")?.controlCode).toBe("A.8.8");
    expect(byKey.get("soa_gap:A.8.8")?.priority).toBe("medium");
  });

  it("prioritises major nonconformities high, minor medium", () => {
    const out = seedCandidates(input);
    const nc1 = out.find((c) => c.sourceRef === "nc1")!;
    const nc2 = out.find((c) => c.sourceRef === "nc2")!;
    expect(nc1.priority).toBe("high");
    expect(nc2.priority).toBe("medium");
    expect(nc1.title).toContain("Logging gap");
  });

  it("returns nothing when there are no gaps", () => {
    expect(
      seedCandidates({
        stage1Blockers: [],
        stage2Blockers: [],
        soaGaps: [],
        nonconformities: [],
      }),
    ).toEqual([]);
  });
});
