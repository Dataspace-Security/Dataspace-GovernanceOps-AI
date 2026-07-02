import { describe, it, expect } from "vitest";
import {
  boardDeadline,
  clockStatus,
  hoursToDeadline,
  principalClockStatus,
  principalDeadline,
} from "./clock";

describe("boardDeadline", () => {
  it("is 72 hours after discovery", () => {
    expect(boardDeadline(new Date("2026-06-01T00:00:00Z")).toISOString()).toBe(
      "2026-06-04T00:00:00.000Z",
    );
  });
});

describe("clockStatus", () => {
  const deadline = new Date("2026-06-04T00:00:00Z");

  it("is done once the Board has been notified", () => {
    expect(
      clockStatus(deadline, new Date("2026-06-10T00:00:00Z"), new Date()),
    ).toBe("done");
  });

  it("is on_track with more than 24h left", () => {
    expect(clockStatus(deadline, new Date("2026-06-02T00:00:00Z"))).toBe(
      "on_track",
    );
  });

  it("is due_soon within 24h of the deadline", () => {
    expect(clockStatus(deadline, new Date("2026-06-03T06:00:00Z"))).toBe(
      "due_soon",
    );
  });

  it("is overdue past the deadline", () => {
    expect(clockStatus(deadline, new Date("2026-06-04T01:00:00Z"))).toBe(
      "overdue",
    );
  });
});

describe("hoursToDeadline", () => {
  it("returns whole hours remaining", () => {
    expect(
      hoursToDeadline(
        new Date("2026-06-04T00:00:00Z"),
        new Date("2026-06-03T00:00:00Z"),
      ),
    ).toBe(24);
  });

  it("is negative once past the deadline", () => {
    expect(
      hoursToDeadline(
        new Date("2026-06-04T00:00:00Z"),
        new Date("2026-06-05T00:00:00Z"),
      ),
    ).toBe(-24);
  });
});

describe("principalClockStatus (S46-4, §8(6))", () => {
  const discovered = new Date("2026-06-01T00:00:00Z");

  it("is done once principals are notified, regardless of time", () => {
    expect(
      principalClockStatus(
        discovered,
        new Date("2026-06-10T00:00:00Z"),
        new Date("2026-06-01T06:00:00Z"),
      ),
    ).toBe("done");
  });

  it("tracks the 72h outer bound when principals are not yet notified", () => {
    expect(
      principalClockStatus(discovered, new Date("2026-06-01T12:00:00Z"), null),
    ).toBe("on_track");
    expect(
      principalClockStatus(discovered, new Date("2026-06-03T12:00:00Z"), null),
    ).toBe("due_soon");
    expect(
      principalClockStatus(discovered, new Date("2026-06-04T00:00:01Z"), null),
    ).toBe("overdue");
  });

  it("principalDeadline is 72h from discovery", () => {
    expect(principalDeadline(discovered).toISOString()).toBe(
      "2026-06-04T00:00:00.000Z",
    );
  });
});
