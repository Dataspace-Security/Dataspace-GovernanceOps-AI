"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ArrowRight, Check } from "lucide-react";
import { Link } from "@/i18n/navigation";

export type Suite = {
  key: string;
  no: string;
  name: string;
  sub: string;
  /** Token stem: dp | se | is → var(--dp), var(--dps) … */
  tone: "dp" | "se" | "is";
  eyebrow: string;
  title: string;
  blurb: string;
  features: readonly string[];
  cta: { label: string; href: string };
  /** Public detail page, shown beside a trial CTA. */
  more?: string | null;
};

/** Joins class names; immune to formatters that trim class strings. */
const cx = (...names: (string | false)[]) => names.filter(Boolean).join(" ");

/** How long each suite stays on screen before the tabs auto-advance. */
const DWELL_MS = 7000;

const INK: Record<Suite["tone"], string> = {
  dp: "var(--bri)",
  se: "var(--sei)",
  is: "var(--isi)",
};

/**
 * "Every framework ships as a complete suite" — tabbed showcase.
 *
 * Every panel is server-rendered into the HTML (inactive ones are `inert`
 * and visually hidden) so search engines index all three suites. The panels
 * share one grid cell, so the card keeps the height of the tallest suite and
 * the page never jumps when the tabs auto-advance.
 *
 * Auto-advance is driven by the active tab's progress bar: when its CSS
 * animation ends we move on. Hovering or focusing the card pauses the bar
 * (and so the rotation); picking a tab by hand stops it for good.
 */
export function HomeSuites({ suites }: { suites: readonly Suite[] }) {
  const [active, setActive] = useState(0);
  const [manual, setManual] = useState(false);
  const baseId = useId();

  const rootRef = useRef<HTMLDivElement>(null);

  // Deep links: /#dpdp, /#sebi_cscrf, /#iso_27001 (navbar, footer) open
  // the matching tab and bring the card into view.
  useEffect(() => {
    const fromHash = () => {
      const key = window.location.hash.slice(1);
      const index = suites.findIndex((s) => s.key === key);
      if (index < 0) return;
      setActive(index);
      setManual(true);
      rootRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    };
    const first = window.setTimeout(fromHash, 0);
    window.addEventListener("hashchange", fromHash);
    return () => {
      window.clearTimeout(first);
      window.removeEventListener("hashchange", fromHash);
    };
  }, [suites]);

  const pick = (index: number) => {
    setActive(index);
    setManual(true);
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const step = e.key === "ArrowRight" ? 1 : -1;
    const next = (active + step + suites.length) % suites.length;
    pick(next);
    document.getElementById(`${baseId}-t${next}`)?.focus();
  };

  return (
    <div ref={rootRef} className={cx("hv-suites", "rv", manual && "is-manual")}>
      <div
        className="hv-stabs"
        role="tablist"
        aria-label="Compliance frameworks"
        onKeyDown={onKey}
      >
        {suites.map((s, i) => (
          <button
            key={s.key}
            id={`${baseId}-t${i}`}
            type="button"
            role="tab"
            aria-selected={i === active}
            aria-controls={`${baseId}-p${i}`}
            tabIndex={i === active ? 0 : -1}
            className={cx("hv-stab", i === active && "on")}
            style={{ "--c": `var(--${s.tone})` } as React.CSSProperties}
            onClick={() => pick(i)}
          >
            <span
              className="hv-stab__no"
              style={{ background: `var(--${s.tone}s)`, color: INK[s.tone] }}
            >
              {s.no}
            </span>
            <span className="hv-stab__txt">
              <b>{s.name}</b>
              <small>{s.sub}</small>
            </span>
            {i === active && !manual && (
              <span
                className="hv-stab__bar"
                style={{ animationDuration: `${DWELL_MS}ms` }}
                onAnimationEnd={() => setActive((a) => (a + 1) % suites.length)}
                aria-hidden="true"
              />
            )}
          </button>
        ))}
      </div>

      <div className="hv-spanels">
        {suites.map((s, i) => (
          <div
            key={s.key}
            id={`${baseId}-p${i}`}
            role="tabpanel"
            aria-labelledby={`${baseId}-t${i}`}
            className={cx("hv-spanel", i === active && "is-on")}
            inert={i !== active}
          >
            <div>
              <p className="hv-spanel__eyebrow" style={{ color: INK[s.tone] }}>
                {s.eyebrow}
              </p>
              <h3>{s.title}</h3>
              <p className="hv-spanel__blurb">{s.blurb}</p>
              <ul className="hv-spanel__feats">
                {s.features.map((f) => (
                  <li key={f}>
                    <Check
                      size={17}
                      strokeWidth={2.4}
                      color={`var(--${s.tone})`}
                      aria-hidden="true"
                    />
                    {f}
                  </li>
                ))}
              </ul>
              <Link className="btn btn--primary" href={s.cta.href}>
                {s.cta.label}
                <ArrowRight
                  className="arrow"
                  size={14}
                  strokeWidth={2.5}
                  aria-hidden="true"
                />
              </Link>
              {s.more && (
                <Link className="link-arrow hv-spanel__more" href={s.more}>
                  Explore the suite
                  <ArrowRight
                    className="arrow"
                    size={13}
                    strokeWidth={2.5}
                    aria-hidden="true"
                  />
                </Link>
              )}
            </div>
            <SuiteMockup suite={s} />
          </div>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Product mock-ups                                                    */
/* ------------------------------------------------------------------ */

function Frame({
  url,
  label,
  children,
}: {
  url: string;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="hv-smock hv-tilt" role="img" aria-label={label}>
      <div className="hv-smock__bar">
        <span className="hv-smock__dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <span className="hv-smock__url">{url}</span>
      </div>
      <div className="hv-smock__body">{children}</div>
    </div>
  );
}

/** Animated app mock-up for a suite — also used on /frameworks/[slug]. */
export function SuiteMockup({ suite }: { suite: Pick<Suite, "key"> }) {
  if (suite.key === "sebi_cscrf") return <SebiMock />;
  if (suite.key === "iso_27001") return <IsoMock />;
  return <DpdpMock />;
}

function DpdpMock() {
  const R = 54;
  const C = 2 * Math.PI * R;
  return (
    <Frame
      url="governanceops.dataspacesecurity.com/governance"
      label="DPDP readiness at 86 percent, with RoPA, DPIA, consent ledger and breach register counts, and three data-principal requests against their statutory deadlines."
    >
      <div className="hv-smock__hd">
        <b>DPDP Readiness</b>
        <span
          className="hv-smock__tag"
          style={{ background: "var(--dps)", color: "var(--bri)" }}
        >
          Data Fiduciary
        </span>
      </div>
      <div className="hv-dpdp">
        <div className="hv-sring">
          <svg viewBox="0 0 136 136" aria-hidden="true">
            <circle cx="68" cy="68" r={R} className="hv-sring__track" />
            <circle
              cx="68"
              cy="68"
              r={R}
              className="hv-sring__val"
              style={
                {
                  stroke: "var(--dp)",
                  strokeDasharray: C,
                  "--off": C * (1 - 0.86),
                  "--full": C,
                } as React.CSSProperties
              }
            />
          </svg>
          <span>
            <b>86%</b>
            <small>ready</small>
          </span>
        </div>
        <ul className="hv-regs">
          {[
            ["RoPA", "148"],
            ["DPIA", "26"],
            ["Consent ledger", "4.2k"],
            ["Breach register", "3"],
          ].map(([k, v], i) => (
            <li key={k} style={{ transitionDelay: `${0.15 + i * 0.07}s` }}>
              <span>{k}</span>
              <b>{v}</b>
            </li>
          ))}
        </ul>
      </div>
      <p className="hv-smock__sub">Data-principal requests · statutory SLA</p>
      <div className="hv-sla">
        {[
          ["Erasure", "DPR-2291", 72, "var(--se)", "2 days left", "var(--sei)"],
          ["Access", "DPR-2290", 38, "var(--dp)", "5 days left", "var(--dp)"],
          [
            "Correction",
            "DPR-2287",
            100,
            "var(--is)",
            "Resolved",
            "var(--isi)",
          ],
        ].map(([k, id, w, c, note, ink], i) => (
          <div key={id as string}>
            <span>
              <b>{k}</b> <small>{id}</small>
            </span>
            <span className="hv-sbar">
              <i
                style={{
                  width: `${w}%`,
                  background: c as string,
                  transitionDelay: `${0.3 + i * 0.08}s`,
                }}
              />
            </span>
            <em style={{ color: ink as string }}>{note}</em>
          </div>
        ))}
      </div>
    </Frame>
  );
}

function SebiMock() {
  const ARC = 251.3; // length of the 80-radius half circle
  const params = [
    ["Govern", 72],
    ["Identify", 64],
    ["Protect", 55],
    ["Detect", 68],
    ["Respond", 59],
  ] as const;
  return (
    <Frame
      url="governanceops.dataspacesecurity.com/sebi"
      label="SEBI CSCRF Cyber Capability Index of 61.4 out of 100 in the Maturing band, with scores for govern, identify, protect, detect and respond."
    >
      <div className="hv-smock__hd">
        <b>Cyber Capability Index</b>
        <span
          className="hv-smock__tag"
          style={{ background: "var(--ses)", color: "var(--sei)" }}
        >
          Qualified RE
        </span>
      </div>
      <div className="hv-sebi">
        <div className="hv-gauge">
          <svg viewBox="0 0 200 116" aria-hidden="true">
            <path
              d="M20 106 A80 80 0 0 1 180 106"
              className="hv-gauge__track"
            />
            <path
              d="M20 106 A80 80 0 0 1 180 106"
              className="hv-gauge__val"
              style={
                {
                  strokeDasharray: ARC,
                  "--off": ARC * (1 - 0.614),
                  "--full": ARC,
                } as React.CSSProperties
              }
            />
          </svg>
          <p>
            <b>61.4</b>
            <span> / 100</span>
          </p>
          <span
            className="hv-smock__tag"
            style={{ background: "var(--ses)", color: "var(--sei)" }}
          >
            Maturing · Annexure-K
          </span>
        </div>
        <ul className="hv-cci">
          {params.map(([name, v], i) => (
            <li key={name}>
              <span>{name}</span>
              <span className="hv-sbar">
                <i
                  style={{
                    width: `${v}%`,
                    background: "var(--se)",
                    transitionDelay: `${0.2 + i * 0.07}s`,
                  }}
                />
              </span>
              <b>{v}</b>
            </li>
          ))}
        </ul>
      </div>
    </Frame>
  );
}

const ANNEX_A = [
  { id: "A.5", name: "Organisational", n: 37 },
  { id: "A.6", name: "People", n: 8 },
  { id: "A.7", name: "Physical", n: 14 },
  { id: "A.8", name: "Technological", n: 34 },
] as const;

function IsoMock() {
  let idx = 0;
  const rows = ANNEX_A.map((g) => ({
    ...g,
    cells: Array.from({ length: g.n }, () => {
      const i = idx++;
      const h = (i * 37 + 11) % 100; // deterministic: same on server & client
      return { i, state: h < 74 ? "ok" : h < 90 ? "part" : "gap" };
    }),
  }));
  const stages = [
    { label: "Gap analysis", state: "done" },
    { label: "Stage 1", state: "done" },
    { label: "Stage 2", state: "now" },
    { label: "Surveillance", state: "next" },
  ] as const;
  return (
    <Frame
      url="governanceops.dataspacesecurity.com/iso"
      label="ISO 27001 Statement of Applicability across all 93 Annex A controls, mostly implemented with a few partial and gap controls, and certification at Stage 2."
    >
      <div className="hv-smock__hd">
        <b>Statement of Applicability</b>
        <span
          className="hv-smock__tag"
          style={{ background: "var(--iss)", color: "var(--isi)" }}
        >
          93 Annex A controls
        </span>
      </div>
      <div className="hv-heat">
        {rows.map((r) => (
          <div key={r.id}>
            <span>
              <b>{r.id}</b> <small>{r.name}</small>
            </span>
            <span className="hv-heat__cells">
              {r.cells.map((c) => (
                <i
                  key={c.i}
                  className={`hv-cell hv-cell--${c.state}`}
                  style={{ transitionDelay: `${(c.i * 0.008).toFixed(3)}s` }}
                />
              ))}
            </span>
          </div>
        ))}
      </div>
      <p className="hv-heat__key" aria-hidden="true">
        <span>
          <i className="hv-cell hv-cell--ok" />
          Implemented
        </span>
        <span>
          <i className="hv-cell hv-cell--part" />
          Partial
        </span>
        <span>
          <i className="hv-cell hv-cell--gap" />
          Gap
        </span>
      </p>
      <ol className="hv-stages">
        {stages.map((s, i) => (
          <li key={s.label} className={`is-${s.state}`}>
            <span>{s.state === "done" ? "✓" : i + 1}</span>
            {s.label}
          </li>
        ))}
      </ol>
    </Frame>
  );
}
