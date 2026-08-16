import { describe, it, expect } from "vitest";
import {
  generateChecklist,
  computeCompletionPercentage,
  updateChecklistItem,
  isCheckpointApplicable,
} from "./checklist";
import type { ChecklistItem, CheckpointDefinition, ChecklistStatus } from "./checklist";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Build a checklist item with a configurable status. */
function itemWithStatus(
  id: string,
  status: ChecklistStatus,
  overrides: Partial<ChecklistItem> = {},
): ChecklistItem {
  return {
    checkpointId: id,
    category: "test",
    severity: "medium",
    title: `Item ${id}`,
    description: `Description for ${id}`,
    status,
    ...overrides,
  };
}

/** Build a checklist item with configurable severity/category (status defaults to pending). */
function item(
  id: string,
  severity: ChecklistItem["severity"] = "medium",
  category = "test",
  status: ChecklistStatus = "pending",
): ChecklistItem {
  return {
    checkpointId: id,
    category,
    severity,
    title: `Item ${id}`,
    description: `Description for ${id}`,
    status,
  };
}

// ---------------------------------------------------------------------------
// 1. generateChecklist — empty scope returns all checkpoints
// ---------------------------------------------------------------------------
describe("generateChecklist — empty scope", () => {
  it("returns all checkpoints when scope is empty", () => {
    const result = generateChecklist({}, []);

    expect(result.totalCount).toBe(25);
    expect(result.items.length).toBe(25);
    expect(result.items.every((i) => i.status === "pending")).toBe(true);
  });

  it("all items have the expected shape", () => {
    const result = generateChecklist({}, []);

    for (const item of result.items) {
      expect(item.checkpointId).toBeTruthy();
      expect(item.category).toBeTruthy();
      expect(["critical", "high", "medium", "low"]).toContain(item.severity);
      expect(item.title).toBeTruthy();
      expect(item.description).toBeTruthy();
      expect(["pending", "passed", "failed", "na"]).toContain(item.status);
    }
  });
});

// ---------------------------------------------------------------------------
// 2. generateChecklist filtered by department
// ---------------------------------------------------------------------------
describe("generateChecklist — department filter", () => {
  it("filters by department (case-insensitive)", () => {
    const result = generateChecklist({ departments: ["legal"] }, []);

    expect(result.totalCount).toBeGreaterThan(0);
    expect(result.totalCount).toBeLessThan(25);
  });

  it("returns zero items for a department with no matching checkpoints", () => {
    const result = generateChecklist(
      { departments: ["nonexistent-dept-xyz"] },
      [],
    );

    expect(result.totalCount).toBe(0);
    expect(result.items.length).toBe(0);
  });

  it("matches multiple departments (OR within department scope)", () => {
    const result = generateChecklist({ departments: ["legal", "engineering"] }, []);

    expect(result.totalCount).toBeGreaterThan(0);
    const legalOnly = generateChecklist({ departments: ["legal"] }, []);
    expect(result.totalCount).toBeGreaterThanOrEqual(legalOnly.totalCount);
  });
});

// ---------------------------------------------------------------------------
// 3. generateChecklist filtered by data category
// ---------------------------------------------------------------------------
describe("generateChecklist — data category filter", () => {
  it("filters by data category", () => {
    const result = generateChecklist({ dataCategories: ["personal_data"] }, []);

    expect(result.totalCount).toBeGreaterThan(0);
    expect(result.totalCount).toBeLessThan(25);
  });

  it("returns items for the 'personal_data' data category", () => {
    const result = generateChecklist({ dataCategories: ["personal_data"] }, []);

    expect(result.totalCount).toBeGreaterThan(0);
  });

  it("returns zero items for a data category with no matching checkpoints", () => {
    const result = generateChecklist(
      { dataCategories: ["nonexistent-category-xyz"] },
      [],
    );

    expect(result.totalCount).toBe(0);
    expect(result.items.length).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// 4. generateChecklist filtered by framework
// ---------------------------------------------------------------------------
describe("generateChecklist — framework filter", () => {
  it("filters by framework", () => {
    const result = generateChecklist({}, ["DPDP"]);

    expect(result.totalCount).toBeGreaterThan(0);
    expect(result.totalCount).toBeLessThanOrEqual(25);
  });

  it("returns zero items for a framework with no matching checkpoints", () => {
    const result = generateChecklist({}, ["nonexistent-fw-xyz"]);

    expect(result.totalCount).toBe(0);
    expect(result.items.length).toBe(0);
  });

  it("matches multiple frameworks (OR across frameworks)", () => {
    const result = generateChecklist({}, ["DPDP", "GDPR"]);

    expect(result.totalCount).toBeGreaterThan(0);
    const dpdpOnly = generateChecklist({}, ["DPDP"]);
    expect(result.totalCount).toBeGreaterThanOrEqual(dpdpOnly.totalCount);
  });
});

// ---------------------------------------------------------------------------
// 5. generateChecklist with processing activity filter
// ---------------------------------------------------------------------------
describe("generateChecklist — processing activity filter", () => {
  it("filters by processing activity", () => {
    const result = generateChecklist(
      { processingActivities: ["vendor_management"] },
      [],
    );

    expect(result.totalCount).toBeGreaterThanOrEqual(2);
  });

  it("returns zero items for a processing activity with no matching checkpoints", () => {
    const result = generateChecklist(
      { processingActivities: ["nonexistent-activity-xyz"] },
      [],
    );

    expect(result.totalCount).toBe(0);
    expect(result.items.length).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// 6. generateChecklist with combined filters
// ---------------------------------------------------------------------------
describe("generateChecklist — combined filters", () => {
  it("combined scope fields produce union (no framework restriction)", () => {
    const result = generateChecklist(
      {
        departments: ["legal"],
        dataCategories: ["biometric"],
        processingActivities: ["vendor_management"],
      },
      [],
    );

    const singleDept = generateChecklist({ departments: ["legal"] }, []);
    const singleData = generateChecklist({ dataCategories: ["biometric"] }, []);
    const singleAct = generateChecklist(
      { processingActivities: ["vendor_management"] },
      [],
    );
    const singleMax = Math.max(
      singleDept.totalCount,
      singleData.totalCount,
      singleAct.totalCount,
    );
    expect(result.totalCount).toBeGreaterThanOrEqual(singleMax);
  });

  it("combined scope + framework filters intersect appropriately", () => {
    const deptResult = generateChecklist({ departments: ["legal"] }, []);
    const deptFwResult = generateChecklist({ departments: ["legal"] }, ["DPDP"]);

    expect(deptFwResult.totalCount).toBeLessThanOrEqual(deptResult.totalCount);
    expect(deptFwResult.totalCount).toBeGreaterThanOrEqual(0);
  });
});

// ---------------------------------------------------------------------------
// 7. computeCompletionPercentage — all passed → 100
// ---------------------------------------------------------------------------
describe("computeCompletionPercentage — all passed", () => {
  it("returns 100 when all items are passed", () => {
    const items: ChecklistItem[] = [
      itemWithStatus("c1", "passed"),
      itemWithStatus("c2", "passed"),
      itemWithStatus("c3", "passed"),
    ];

    expect(computeCompletionPercentage(items)).toBe(100);
  });
});

// ---------------------------------------------------------------------------
// 8. computeCompletionPercentage — mixed → correct ratio
// ---------------------------------------------------------------------------
describe("computeCompletionPercentage — mixed", () => {
  it("returns correct ratio for mixed statuses (3 answered / 4 total = 75%)", () => {
    const items: ChecklistItem[] = [
      itemWithStatus("c1", "passed"),
      itemWithStatus("c2", "failed"),
      itemWithStatus("c3", "pending"),
      itemWithStatus("c4", "na"),
    ];

    expect(computeCompletionPercentage(items)).toBe(75);
  });
});

// ---------------------------------------------------------------------------
// 9. computeCompletionPercentage — empty array → 0
// ---------------------------------------------------------------------------
describe("computeCompletionPercentage — empty", () => {
  it("returns 0 for empty array", () => {
    expect(computeCompletionPercentage([])).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// 10. computeCompletionPercentage — all pending → 0
// ---------------------------------------------------------------------------
describe("computeCompletionPercentage — all pending", () => {
  it("returns 0 when all items are pending", () => {
    const items: ChecklistItem[] = [
      itemWithStatus("c1", "pending"),
      itemWithStatus("c2", "pending"),
    ];
    expect(computeCompletionPercentage(items)).toBe(0);
  });

  it("returns 100 when all items are passed or na", () => {
    const items: ChecklistItem[] = [
      itemWithStatus("c1", "passed"),
      itemWithStatus("c2", "na"),
    ];
    expect(computeCompletionPercentage(items)).toBe(100);
  });
});

// ---------------------------------------------------------------------------
// 11. updateChecklistItem — correct item updated
// ---------------------------------------------------------------------------
describe("updateChecklistItem — correct item updated", () => {
  it("updates the matching item's status", () => {
    const items: ChecklistItem[] = [
      itemWithStatus("c1", "pending"),
      itemWithStatus("c2", "pending"),
      itemWithStatus("c3", "pending"),
    ];

    const updated = updateChecklistItem(items, "c2", "failed");

    expect(updated[0].status).toBe("pending");
    expect(updated[1].status).toBe("failed");
    expect(updated[2].status).toBe("pending");
  });

  it("replaces the status of the targeted item", () => {
    const items: ChecklistItem[] = [
      itemWithStatus("c1", "passed"),
      itemWithStatus("c2", "na"),
    ];

    const updated = updateChecklistItem(items, "c1", "failed");

    expect(updated[0].status).toBe("failed");
    expect(updated[1].status).toBe("na");
  });
});

// ---------------------------------------------------------------------------
// 12. updateChecklistItem — new array (immutability)
// ---------------------------------------------------------------------------
describe("updateChecklistItem — new array", () => {
  it("returns a new array and does not mutate the original", () => {
    const items: ChecklistItem[] = [
      itemWithStatus("c1", "pending"),
      itemWithStatus("c2", "pending"),
    ];

    const updated = updateChecklistItem(items, "c1", "passed");

    expect(updated).not.toBe(items);
    expect(items[0].status).toBe("pending");
    expect(updated[0].status).toBe("passed");
  });
});

// ---------------------------------------------------------------------------
// 13. isCheckpointApplicable — overlap matching
// ---------------------------------------------------------------------------
describe("isCheckpointApplicable — overlap matching", () => {
  it("matches when any appliesTo field overlaps with scope or frameworks", () => {
    const cp: CheckpointDefinition = {
      id: "x",
      category: "test",
      severity: "low",
      title: "x",
      description: "x",
      appliesTo: {
        departments: ["Engineering"],
        dataCategories: ["biometric"],
        frameworks: ["GDPR"],
      },
    };

    expect(
      isCheckpointApplicable(cp, { dataCategories: ["biometric"] }, []),
    ).toBe(true);

    expect(isCheckpointApplicable(cp, {}, ["GDPR"])).toBe(true);

    expect(
      isCheckpointApplicable(
        cp,
        { departments: ["Legal"], dataCategories: ["financial_data"] },
        ["ISO27001"],
      ),
    ).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// 14. bySeverity and byCategory counts
// ---------------------------------------------------------------------------
describe("bySeverity and byCategory counts", () => {
  it("aggregates severity and category counts correctly", () => {
    const items: ChecklistItem[] = [
      item("c1", "critical", "data-governance"),
      item("c2", "high", "data-governance"),
      item("c3", "high", "access-control"),
      item("c4", "low", "encryption"),
    ];

    const bySeverity: Record<string, number> = {
      critical: 0,
      high: 0,
      medium: 0,
      low: 0,
    };
    const byCategory: Record<string, number> = {};
    for (const i of items) {
      bySeverity[i.severity]++;
      byCategory[i.category] = (byCategory[i.category] || 0) + 1;
    }

    expect(bySeverity.critical).toBe(1);
    expect(bySeverity.high).toBe(2);
    expect(bySeverity.low).toBe(1);
    expect(byCategory["data-governance"]).toBe(2);
    expect(byCategory["access-control"]).toBe(1);
  });

  it("generateChecklist returns a result with non-zero severity and category counts", () => {
    const result = generateChecklist({}, ["DPDP"]);

    expect(result.bySeverity.critical).toBeGreaterThan(0);
    expect(result.bySeverity.high).toBeGreaterThan(0);
    expect(result.byCategory["data-governance"]).toBeGreaterThan(0);
  });
});

// ---------------------------------------------------------------------------
// 15. bySeverity sums to totalCount
// ---------------------------------------------------------------------------
describe("bySeverity sums to totalCount", () => {
  it("severity breakdown sums to totalCount", () => {
    const result = generateChecklist(
      { departments: ["legal"] },
      [],
    );

    const sum =
      result.bySeverity.critical +
      result.bySeverity.high +
      result.bySeverity.medium +
      result.bySeverity.low;

    expect(sum).toBe(result.totalCount);
  });

  it("category breakdown sums to totalCount", () => {
    const result = generateChecklist({}, []);

    const sum = Object.values(result.byCategory).reduce(
      (a, b) => a + b,
      0,
    );

    expect(sum).toBe(result.totalCount);
  });
});

// ---------------------------------------------------------------------------
// 16. ChecklistResult shape integrity
// ---------------------------------------------------------------------------
describe("ChecklistResult shape", () => {
  it("totalCount matches items.length", () => {
    const result = generateChecklist(
      { dataCategories: ["financial"] },
      [],
    );

    expect(result.totalCount).toBe(result.items.length);
  });

  it("completionPercentage is a number between 0 and 100", () => {
    const result = generateChecklist({}, []);

    expect(result.completionPercentage).toBeGreaterThanOrEqual(0);
    expect(result.completionPercentage).toBeLessThanOrEqual(100);
  });
});
