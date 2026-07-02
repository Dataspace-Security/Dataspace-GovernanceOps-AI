// Pure management-review minutes lib (clause 9.3) — no DB/auth imports.
// Assembles formal minutes & outputs for a single management review from the
// data the review register already holds: the meeting header, the 9.3.2 input
// checklist that was reviewed, and the 9.3.3 outputs (decisions & actions). The
// deterministic builder is the source of truth; an LLM may only refine the prose
// of each section body (see ai.ts draftMrMinutes). The conclusion on
// suitability/adequacy/effectiveness is derived strictly from the facts.

import { MR_INPUTS, reviewInputCompleteness } from "./review";

export type MrMinutesItem = {
  kind: string;
  text: string;
  ownerRole: string | null;
  dueDate: string | null;
  status: string;
};

export type MrMinutesInput = {
  orgName: string;
  heldOn: string | null;
  attendees: string;
  inputs: Record<string, boolean>;
  items: MrMinutesItem[];
};

export type MrMinutesSummary = {
  decisions: number;
  actions: number;
  openActions: number;
  doneActions: number;
  inputsCovered: number;
  inputsTotal: number;
  inputsCoveredPct: number;
};

export type MrMinutesSection = { key: string; heading: string; body: string };
export type MrMinutes = {
  title: string;
  summary: MrMinutesSummary;
  sections: MrMinutesSection[];
  /** Each clause-9.3.2 input and whether it was reviewed. */
  inputsConsidered: { label: string; covered: boolean }[];
  decisions: MrMinutesItem[];
  actions: MrMinutesItem[];
};

const humanList = (xs: string[], cap = 12): string => {
  const clean = xs.map((s) => s.trim()).filter(Boolean);
  if (clean.length === 0) return "none";
  if (clean.length <= cap) return clean.join("; ");
  return `${clean.slice(0, cap).join("; ")} (and ${clean.length - cap} more)`;
};

export function mrMinutesSummary(
  items: MrMinutesItem[],
  inputs: Record<string, boolean>,
): MrMinutesSummary {
  let decisions = 0;
  let actions = 0;
  let openActions = 0;
  for (const it of items) {
    if (it.kind === "decision") decisions++;
    else if (it.kind === "action") {
      actions++;
      if (it.status !== "done") openActions++;
    }
  }
  const inputsCovered = MR_INPUTS.filter((i) => inputs[i.key]).length;
  return {
    decisions,
    actions,
    openActions,
    doneActions: actions - openActions,
    inputsCovered,
    inputsTotal: MR_INPUTS.length,
    inputsCoveredPct: reviewInputCompleteness(inputs),
  };
}

/** Deterministic management review minutes, grounded strictly in the supplied facts. */
export function mrMinutesFallback(i: MrMinutesInput): MrMinutes {
  const org = i.orgName.trim() || "The organisation";
  const summary = mrMinutesSummary(i.items, i.inputs);
  const inputsConsidered = MR_INPUTS.map((mi) => ({
    label: mi.label,
    covered: !!i.inputs[mi.key],
  }));
  const covered = inputsConsidered.filter((x) => x.covered).map((x) => x.label);
  const notCovered = inputsConsidered
    .filter((x) => !x.covered)
    .map((x) => x.label);
  const decisions = i.items.filter((it) => it.kind === "decision");
  const actions = i.items.filter((it) => it.kind === "action");

  const conclusion =
    summary.inputsCoveredPct >= 100 && summary.openActions === 0
      ? "Top management concludes that the ISMS remains suitable, adequate and effective. No outstanding actions arose from this review."
      : summary.inputsCoveredPct < 100
        ? `Top management concludes that the ISMS remains broadly suitable, adequate and effective; however ${notCovered.length} required input(s) were not reviewed and must be covered at the next management review.`
        : `Top management concludes that the ISMS remains suitable, adequate and effective; ${summary.openActions} action(s) are outstanding and are tracked to closure.`;

  const sections: MrMinutesSection[] = [
    {
      key: "meeting",
      heading: "1. Meeting",
      body: `Management review of the Information Security Management System (ISMS) of ${org}, held under ISO/IEC 27001:2022 clause 9.3 at planned intervals.${
        i.heldOn ? ` Held on ${i.heldOn}.` : ""
      } Attendees: ${i.attendees.trim() || "not recorded"}.`,
    },
    {
      key: "inputs",
      heading: "2. Inputs reviewed (clause 9.3.2)",
      body: `${summary.inputsCovered} of ${summary.inputsTotal} required inputs were reviewed (${summary.inputsCoveredPct}%). Reviewed: ${humanList(
        covered,
      )}.${notCovered.length ? ` Not reviewed: ${humanList(notCovered)}.` : ""}`,
    },
    {
      key: "outputs",
      heading: "3. Outputs — decisions & actions (clause 9.3.3)",
      body: `The review produced ${summary.decisions} decision(s) and ${summary.actions} action(s) relating to opportunities for continual improvement and any need for changes to the ISMS. ${summary.openActions} action(s) remain open and ${summary.doneActions} are complete.`,
    },
    {
      key: "conclusion",
      heading: "4. Conclusion",
      body: conclusion,
    },
  ];

  return {
    title: `Management review minutes${i.heldOn ? ` — ${i.heldOn}` : ""}`,
    summary,
    sections,
    inputsConsidered,
    decisions,
    actions,
  };
}
