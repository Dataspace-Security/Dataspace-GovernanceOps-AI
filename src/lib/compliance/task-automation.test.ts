import { describe, it, expect } from "vitest";
import { resolveAutoTaskStatus } from "./task-automation";

describe("resolveAutoTaskStatus", () => {
  it("closes a task once its control is implemented", () => {
    expect(
      resolveAutoTaskStatus({
        taskStatus: "open",
        itemStatus: "implemented",
        hasEvidence: false,
      }),
    ).toBe("closed");
    expect(
      resolveAutoTaskStatus({
        taskStatus: "in_progress",
        itemStatus: "implemented",
        hasEvidence: true,
      }),
    ).toBe("closed");
  });

  it("advances open → in_progress when evidence arrives or control is partial", () => {
    expect(
      resolveAutoTaskStatus({
        taskStatus: "open",
        itemStatus: "not_implemented",
        hasEvidence: true,
      }),
    ).toBe("in_progress");
    expect(
      resolveAutoTaskStatus({
        taskStatus: "open",
        itemStatus: "partial",
        hasEvidence: false,
      }),
    ).toBe("in_progress");
  });

  it("never auto-reopens a closed task", () => {
    expect(
      resolveAutoTaskStatus({
        taskStatus: "closed",
        itemStatus: "not_implemented",
        hasEvidence: false,
      }),
    ).toBeNull();
  });

  it("does not downgrade or churn when nothing should change", () => {
    // already in_progress, control still partial → no change
    expect(
      resolveAutoTaskStatus({
        taskStatus: "in_progress",
        itemStatus: "partial",
        hasEvidence: true,
      }),
    ).toBeNull();
    // open with no evidence and not started → no change
    expect(
      resolveAutoTaskStatus({
        taskStatus: "open",
        itemStatus: "not_implemented",
        hasEvidence: false,
      }),
    ).toBeNull();
    // blocked stays put for automation (owner-controlled)
    expect(
      resolveAutoTaskStatus({
        taskStatus: "blocked",
        itemStatus: "partial",
        hasEvidence: true,
      }),
    ).toBeNull();
  });
});
