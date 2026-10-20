"use client";

import { useRef } from "react";
import { FileCheck, Landmark, Sparkles, UserRoundCheck } from "lucide-react";

type Vars = React.CSSProperties & Record<`--${string}`, string | number>;

export type OrbitFramework = {
  key: "dpdp" | "sebi_cscrf" | "iso_27001";
  name: string;
  meta: string;
  score: number;
};

/** Card centre on the 600×600 stage, colour token and highlight slot. */
const FW_STYLE = {
  dpdp: {
    tone: "dp",
    ink: "--bri",
    Icon: UserRoundCheck,
    x: 300,
    y: 100,
    slot: 0,
  },
  sebi_cscrf: {
    tone: "se",
    ink: "--sei",
    Icon: Landmark,
    x: 128,
    y: 452,
    slot: 1,
  },
  iso_27001: {
    tone: "is",
    ink: "--isi",
    Icon: FileCheck,
    x: 472,
    y: 452,
    slot: 2,
  },
} as const;

/** Curved links from the hub (300,300) out to each card. */
const LINKS = {
  dpdp: "M300 300 C 300 230, 300 160, 300 122",
  sebi_cscrf: "M300 300 C 245 345, 185 395, 140 432",
  iso_27001: "M300 300 C 355 345, 415 395, 460 432",
} as const;

const SOON = [
  { label: "RBI · soon", x: 40, y: 210, delay: "0s" },
  { label: "SOC 2 · soon", x: 560, y: 210, delay: "1.3s" },
  { label: "GDPR · soon", x: 300, y: 578, delay: "2.6s" },
];

/**
 * Hero orbit (Design A): the unified-readiness hub on three slowly turning
 * rings, linked to the live framework suites. The links light up one
 * framework at a time (9 s cycle) and the matching card glows in its own
 * colour; hovering a card lights it up on demand. Pure HTML/CSS/SVG — no
 * WebGL — so it is crisp, light and readable on every device.
 */
export function HeroOrbit({
  frameworks,
  unified,
}: {
  frameworks: readonly OrbitFramework[];
  unified: number;
}) {
  const worldRef = useRef<HTMLDivElement>(null);

  const onMove = (e: React.MouseEvent<HTMLDivElement>) => {
    // Pointer tilt is the one large motion we drop for reduced-motion users.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    worldRef.current?.style.setProperty("--ry", (x * 10).toFixed(2));
    worldRef.current?.style.setProperty("--rx", (-y * 8).toFixed(2));
  };
  const onLeave = () => {
    worldRef.current?.style.setProperty("--ry", "0");
    worldRef.current?.style.setProperty("--rx", "0");
  };

  const label = `Unified readiness at ${unified} percent, connected to ${frameworks
    .map((f) => `${f.name} at ${f.score} percent`)
    .join(", ")}. RBI, SOC 2 and GDPR are coming soon.`;

  return (
    <div
      className="hv-scene"
      onMouseMove={onMove}
      onMouseLeave={onLeave}
      role="img"
      aria-label={label}
    >
      <span className="hv-gridbg" aria-hidden="true" />
      <div ref={worldRef} className="hv-world">
        <span className="hv-oring hv-oring--3" aria-hidden="true" />
        <span className="hv-oring hv-oring--1" aria-hidden="true" />
        <span className="hv-oring hv-oring--2" aria-hidden="true" />

        <svg
          className="hv-orbit-svg"
          viewBox="0 0 600 600"
          width="600"
          height="600"
          fill="none"
          aria-hidden="true"
        >
          {frameworks.map((f) => (
            <g key={f.key}>
              <path d={LINKS[f.key]} stroke="var(--ln2)" strokeWidth="1.5" />
              <path
                className="hv-flow"
                d={LINKS[f.key]}
                stroke={`var(--${FW_STYLE[f.key].tone})`}
                strokeWidth="2.2"
                strokeLinecap="round"
                style={{ animationDelay: `0s, ${FW_STYLE[f.key].slot * 3}s` }}
              />
            </g>
          ))}
        </svg>

        {frameworks.map((f) => (
          <span
            key={f.key}
            className="hv-pkt"
            aria-hidden="true"
            style={
              {
                "--c": `var(--${FW_STYLE[f.key].tone})`,
                offsetPath: `path('${LINKS[f.key]}')`,
                animationDelay: `${FW_STYLE[f.key].slot * 0.7}s`,
              } as Vars
            }
          />
        ))}

        {SOON.map((s) => (
          <span
            key={s.label}
            className="hv-soon"
            aria-hidden="true"
            style={{ left: s.x, top: s.y, animationDelay: s.delay }}
          >
            {s.label}
          </span>
        ))}

        <div className="hv-hub">
          <div
            className="hv-ring hv-ring--grad"
            style={{ "--v": unified } as Vars}
          >
            <div>
              <b>
                {unified}
                <small>%</small>
              </b>
              <span>Unified readiness</span>
            </div>
          </div>
        </div>

        {frameworks.map((f) => {
          const st = FW_STYLE[f.key];
          const Icon = st.Icon;
          return (
            <div
              key={f.key}
              className="hv-fw"
              style={
                {
                  left: st.x,
                  top: st.y,
                  "--c": `var(--${st.tone})`,
                  "--cs": `var(--${st.tone}s)`,
                  "--ci": `var(${st.ink})`,
                  animationDelay: `${st.slot * 3}s`,
                } as Vars
              }
            >
              <span className="hv-fw__ico">
                <Icon size={17} strokeWidth={2} aria-hidden="true" />
              </span>
              <span className="hv-fw__txt">
                <b>{f.name}</b>
                <small>{f.meta}</small>
                <span className="hv-meter">
                  <i style={{ width: `${f.score}%` }} />
                </span>
              </span>
              <em>{f.score}%</em>
            </div>
          );
        })}
      </div>

      <div className="hv-floatcard" aria-hidden="true">
        <div>
          <span className="hv-spark">
            <Sparkles size={14} />
          </span>
          <span>
            <b>AI consultant</b>
            <br />
            <span style={{ color: "var(--tx3)" }}>
              drafted 3 remediation owners
            </span>
          </span>
        </div>
      </div>
    </div>
  );
}
