// Domain maturity questionnaires (consent lifecycle, data-principal rights,
// breach readiness). Each question is scored 0 (No) / 1 (Partial) / 2 (Yes).

export type DomainQuestion = { id: string; text: string };
export type DomainDef = {
  key: "consent" | "rights" | "breach";
  title: string;
  questions: DomainQuestion[];
};

export const DOMAINS: DomainDef[] = [
  {
    key: "consent",
    title: "Consent lifecycle",
    questions: [
      {
        id: "c1",
        text: "Consent is captured with a clear affirmative action and logged.",
      },
      { id: "c2", text: "Each purpose has its own consent (no bundling)." },
      {
        id: "c3",
        text: "Withdrawal is as easy as giving consent and stops processing.",
      },
      {
        id: "c4",
        text: "Consent records are retained and producible on request.",
      },
      {
        id: "c5",
        text: "Notice is presented at/before collection in plain language.",
      },
    ],
  },
  {
    key: "rights",
    title: "Data principal rights",
    questions: [
      {
        id: "r1",
        text: "Access requests return a summary of data + processing + recipients.",
      },
      {
        id: "r2",
        text: "Correction / completion / update requests are actioned.",
      },
      {
        id: "r3",
        text: "Erasure is honoured unless retention is legally required.",
      },
      {
        id: "r4",
        text: "A single, published channel handles all rights requests within SLA.",
      },
      { id: "r5", text: "Nomination of a representative is supported." },
    ],
  },
  {
    key: "breach",
    title: "Breach readiness",
    questions: [
      {
        id: "b1",
        text: "A documented breach response / incident plan exists.",
      },
      { id: "b2", text: "Breaches can be detected in a timely manner." },
      {
        id: "b3",
        text: "The Data Protection Board is notified in the prescribed form/time.",
      },
      { id: "b4", text: "Affected Data Principals are notified." },
      {
        id: "b5",
        text: "Breaches are logged with root-cause and lessons learned.",
      },
    ],
  },
];
