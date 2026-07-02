import { describe, it, expect } from "vitest";
import { seatsAvailable, canAssign } from "./consultant-license";

describe("consultant license seats", () => {
  it("computes remaining seats", () => {
    expect(seatsAvailable({ seatsTotal: 10, seatsUsed: 3 })).toBe(7);
    expect(seatsAvailable({ seatsTotal: 10, seatsUsed: 10 })).toBe(0);
  });

  it("never goes negative (over-assigned safety)", () => {
    expect(seatsAvailable({ seatsTotal: 5, seatsUsed: 8 })).toBe(0);
  });

  it("canAssign only when seats remain", () => {
    expect(canAssign({ seatsTotal: 2, seatsUsed: 1 })).toBe(true);
    expect(canAssign({ seatsTotal: 2, seatsUsed: 2 })).toBe(false);
    expect(canAssign({ seatsTotal: 0, seatsUsed: 0 })).toBe(false);
  });
});
