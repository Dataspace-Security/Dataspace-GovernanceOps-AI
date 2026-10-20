import { Check, Paperclip, Sparkles } from "lucide-react";
import { FRAMEWORK_PRODUCTS } from "@/lib/framework-catalog";

const TOTAL_CONTROLS = FRAMEWORK_PRODUCTS.reduce((n, p) => n + p.controls, 0);

/* =================================================================== */
/* CROSSWALK                                                            */
/* =================================================================== */
const TARGETS = [
  {
    tone: "dp",
    ink: "var(--dp)",
    fw: "DPDP Act 2023",
    ref: "§ 8(5)",
    control: "Reasonable security safeguards",
  },
  {
    tone: "se",
    ink: "var(--sei)",
    fw: "SEBI CSCRF",
    ref: "PR.AA",
    control: "Identity management, authentication & access control",
  },
  {
    tone: "is",
    ink: "var(--isi)",
    fw: "ISO/IEC 27001:2022",
    ref: "A.5.15 · A.8.2",
    control: "Access control · Privileged access rights",
  },
] as const;
const CURVES = [
  "M0 150 C 90 150, 100 50, 200 50",
  "M0 150 C 90 150, 110 150, 200 150",
  "M0 150 C 90 150, 100 250, 200 250",
];

export function HomeCrosswalk() {
  return (
    <section className="band-pad" id="crosswalk" aria-labelledby="hv-xw-h">
      <div className="wrap" style={{ maxWidth: "75rem" }}>
        <div className="head-center">
          <p className="eyebrow rv">Multi-framework crosswalk</p>
          <h2 id="hv-xw-h" className="title rv d1">
            Answer once.{" "}
            <span className="hv-grad">Satisfy every framework.</span>
          </h2>
          <p className="lede rv d2">
            Every question is pre-mapped to the matching controls in each
            framework you run. One answer and one piece of evidence move every
            readiness score — and each framework you add inherits the work
            you&apos;ve already done.
          </p>
        </div>
        <div className="hv-xw rv">
          <div
            className="hv-card hv-tilt"
            style={{ padding: 26, boxShadow: "0 24px 50px -34px var(--shs)" }}
          >
            <p
              className="hv-mono"
              style={{
                fontSize: 11,
                letterSpacing: ".1em",
                textTransform: "uppercase",
                color: "var(--tx3)",
                marginBottom: 12,
              }}
            >
              Question 114 · Access control
            </p>
            <p
              style={{
                fontSize: 18,
                fontWeight: 600,
                lineHeight: 1.42,
                letterSpacing: "-0.015em",
              }}
            >
              Is access to personal and sensitive data restricted on a
              least-privilege basis, and reviewed at least quarterly?
            </p>
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 8,
                marginTop: 18,
              }}
            >
              <span
                className="hv-chip"
                style={{ background: "var(--iss)", color: "var(--isi)" }}
              >
                <Check size={13} strokeWidth={3} aria-hidden="true" /> Yes
              </span>
              <span
                className="hv-chip"
                style={{
                  border: "1px solid var(--ln)",
                  color: "var(--tx2)",
                  fontWeight: 500,
                }}
              >
                <Paperclip size={13} aria-hidden="true" /> Access-Review-Q3.pdf
              </span>
            </div>
            <p className="hv-aibar" style={{ marginTop: 18 }}>
              <Sparkles size={14} aria-hidden="true" /> AI check: evidence
              covers every mapped control
            </p>
          </div>
          <svg
            className="hv-xw__svg"
            aria-hidden="true"
            viewBox="0 0 200 300"
            width="200"
            height="300"
            fill="none"
          >
            {CURVES.map((d) => (
              <path key={`b${d}`} d={d} stroke="var(--ln2)" strokeWidth="1.5" />
            ))}
            {CURVES.map((d, i) => (
              <path
                key={`w${d}`}
                className={`hv-xw__wire w${i + 1}`}
                pathLength={1}
                d={d}
                stroke={`var(--${TARGETS[i].tone})`}
                strokeWidth="2.2"
              />
            ))}
            {CURVES.map((d) => (
              <path
                key={`f${d}`}
                className="hv-xw__flow"
                d={d}
                stroke="var(--bg)"
                strokeWidth="2.2"
              />
            ))}
            <circle cx="2" cy="150" r="5" fill="var(--br)" />
          </svg>
          <ul
            style={{
              listStyle: "none",
              padding: 0,
              margin: 0,
              display: "grid",
              gap: 14,
            }}
          >
            {TARGETS.map((t) => (
              <li key={t.fw} className="hv-tgt hv-tilt">
                <span
                  style={{
                    fontSize: 12,
                    fontWeight: 600,
                    color: t.ink,
                    display: "flex",
                    alignItems: "center",
                    gap: 7,
                  }}
                >
                  <i
                    className="hv-dot"
                    style={{
                      width: 7,
                      height: 7,
                      background: `var(--${t.tone})`,
                    }}
                  />
                  {t.fw}
                </span>
                <span className="hv-ok" role="img" aria-label="Satisfied">
                  <Check size={12} strokeWidth={3.4} aria-hidden="true" />
                </span>
                <b className="hv-mono" style={{ fontSize: 14.5 }}>
                  {t.ref}
                </b>
                <span style={{ fontSize: 13, color: "var(--tx2)" }}>
                  {t.control}
                </span>
              </li>
            ))}
            <li
              style={{
                padding: "12px 18px",
                borderRadius: 14,
                border: "1px dashed var(--ln2)",
                color: "var(--tx3)",
                fontSize: 13,
              }}
            >
              + The next framework inherits this answer automatically
            </li>
          </ul>
        </div>
        <div className="hv-sum rv">
          {FRAMEWORK_PRODUCTS.map((p, i) => (
            <div key={p.key}>
              <b
                style={{ color: ["var(--dp)", "var(--sei)", "var(--isi)"][i] }}
              >
                {p.controls}
              </b>
              <small>{p.name} controls</small>
            </div>
          ))}
          <div style={{ background: "var(--brs)", borderRight: 0 }}>
            <b style={{ color: "var(--bri)" }}>{TOTAL_CONTROLS}</b>
            <small style={{ color: "var(--bri)" }}>
              controls · one answer set
            </small>
          </div>
        </div>
      </div>
    </section>
  );
}
