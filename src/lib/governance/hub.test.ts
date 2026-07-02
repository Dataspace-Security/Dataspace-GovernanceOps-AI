import { describe, it, expect } from "vitest";
import { summarizeHub, type HubModule } from "./hub";

const mod = (key: string, state: HubModule["state"]): HubModule => ({
  key,
  label: key,
  href: "/x",
  state,
  metric: "",
});

describe("summarizeHub", () => {
  it("is ok when every module is ok", () => {
    expect(summarizeHub([mod("a", "ok"), mod("b", "ok")])).toEqual({
      state: "ok",
      attentionCount: 0,
    });
  });

  it("is attention when a module needs attention but none are critical", () => {
    expect(summarizeHub([mod("a", "ok"), mod("b", "attention")])).toEqual({
      state: "attention",
      attentionCount: 1,
    });
  });

  it("is critical when any module is critical", () => {
    expect(
      summarizeHub([
        mod("a", "attention"),
        mod("b", "critical"),
        mod("c", "ok"),
      ]),
    ).toEqual({ state: "critical", attentionCount: 2 });
  });

  it("counts every non-ok module as needing attention", () => {
    expect(
      summarizeHub([mod("a", "critical"), mod("b", "attention")])
        .attentionCount,
    ).toBe(2);
  });
});
