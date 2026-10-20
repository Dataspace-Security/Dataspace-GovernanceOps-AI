"use client";

import { useId, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check, Sparkles } from "lucide-react";
import { PERSONAS, TONE_INK, TONE_VAR } from "./home-content";

/**
 * "Built for the Modern Security Team" — a role switcher. Each role (CISO,
 * DPO, compliance head, auditor) sees its own view of the product; the panel
 * swaps with a 3D flip (a plain crossfade under reduced motion).
 */
export function HomeSolutions() {
  const [active, setActive] = useState(0);
  const reduce = useReducedMotion();
  const baseId = useId();
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const p = PERSONAS[active];

  const onKey = (e: React.KeyboardEvent) => {
    const n = PERSONAS.length;
    let next = active;
    if (e.key === "ArrowRight") next = (active + 1) % n;
    else if (e.key === "ArrowLeft") next = (active - 1 + n) % n;
    else return;
    e.preventDefault();
    setActive(next);
    tabs.current[next]?.focus();
  };

  return (
    <section
      className="band-pad soft"
      id="solutions"
      aria-labelledby={`${baseId}-h`}
    >
      <div className="wrap">
        <div className="head-center">
          <p className="eyebrow rv">Built around your role</p>
          <h2 id={`${baseId}-h`} className="title rv d1">
            Built for the Modern <em>Security Team</em>
          </h2>
          <p className="lede rv d2">
            Pick your role and see your Monday morning in Dataspace
            GovernanceOps AI — the same platform shows each person exactly what
            they&apos;re accountable for.
          </p>
        </div>

        <div
          className="hv-ptabs rv"
          role="tablist"
          aria-label="Choose your role"
          onKeyDown={onKey}
        >
          {PERSONAS.map((x, i) => (
            <button
              key={x.key}
              ref={(el) => {
                tabs.current[i] = el;
              }}
              type="button"
              role="tab"
              id={`${baseId}-t${i}`}
              aria-selected={i === active}
              aria-controls={`${baseId}-p`}
              tabIndex={i === active ? 0 : -1}
              className="hv-ptab"
              onClick={() => setActive(i)}
            >
              {x.role}
            </button>
          ))}
        </div>

        <div style={{ perspective: 1400 }}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={p.key}
              id={`${baseId}-p`}
              role="tabpanel"
              aria-labelledby={`${baseId}-t${active}`}
              className="hv-two hv-pview"
              initial={
                reduce ? { opacity: 0 } : { opacity: 0, rotateY: -14, x: 40 }
              }
              animate={{ opacity: 1, rotateY: 0, x: 0 }}
              exit={
                reduce ? { opacity: 0 } : { opacity: 0, rotateY: 10, x: -30 }
              }
              transition={{ duration: 0.5, ease: [0.2, 0.8, 0.3, 1] }}
            >
              <div>
                <p
                  style={{
                    marginBottom: 10,
                    fontSize: 13,
                    fontWeight: 600,
                    color: "var(--br)",
                  }}
                >
                  {p.who}
                </p>
                <h3
                  style={{
                    fontSize: "clamp(24px, 2.6vw, 32px)",
                    lineHeight: 1.15,
                    letterSpacing: "-0.035em",
                  }}
                >
                  {p.headline}
                </h3>
                <p
                  style={{
                    margin: "14px 0 24px",
                    fontSize: 16,
                    color: "var(--tx2)",
                  }}
                >
                  {p.body}
                </p>
                <ul className="hv-ticks">
                  {p.outcomes.map((o) => (
                    <li key={o}>
                      <i aria-hidden="true">
                        <Check size={13} strokeWidth={3} />
                      </i>
                      {o}
                    </li>
                  ))}
                </ul>
              </div>

              <div
                className="hv-app hv-tilt"
                aria-label={`Example ${p.short} dashboard`}
              >
                <div className="hv-app__bar">
                  <span
                    aria-hidden="true"
                    style={{
                      width: 30,
                      height: 30,
                      borderRadius: "50%",
                      background: "var(--br)",
                      color: "var(--primary-foreground)",
                      display: "grid",
                      placeItems: "center",
                      fontSize: 11,
                      fontWeight: 700,
                    }}
                  >
                    {p.initials}
                  </span>
                  <span style={{ lineHeight: 1.2 }}>
                    <b style={{ fontSize: 13.5 }}>Good morning — {p.short}</b>
                    <br />
                    <small style={{ fontSize: 11.5, color: "var(--tx3)" }}>
                      Monday · your view
                    </small>
                  </span>
                  <span className="hv-app__url" style={{ marginRight: 0 }}>
                    governanceops.dataspacesecurity.com
                  </span>
                </div>
                <div style={{ padding: 20 }}>
                  <div className="hv-kpis" style={{ marginBottom: 16 }}>
                    {p.kpis.map((k, i) => (
                      <motion.div
                        key={k.label}
                        className="hv-kpi"
                        initial={
                          reduce ? { opacity: 0 } : { opacity: 0, y: 12 }
                        }
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.15 + i * 0.07 }}
                      >
                        <small>{k.label}</small>
                        <br />
                        <b>{k.value}</b>{" "}
                        <span
                          style={{
                            fontSize: 11,
                            fontWeight: 600,
                            color: TONE_INK[k.tone],
                          }}
                        >
                          {k.note}
                        </span>
                      </motion.div>
                    ))}
                  </div>
                  <p
                    style={{
                      marginBottom: 10,
                      fontSize: 12,
                      fontWeight: 600,
                      color: "var(--tx3)",
                    }}
                  >
                    Needs you today
                  </p>
                  <ul
                    style={{
                      listStyle: "none",
                      padding: 0,
                      margin: 0,
                      display: "grid",
                      gap: 8,
                    }}
                  >
                    {p.tasks.map((t, i) => (
                      <motion.li
                        key={t.title}
                        className="hv-task"
                        initial={
                          reduce ? { opacity: 0 } : { opacity: 0, x: -14 }
                        }
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.3 + i * 0.07 }}
                      >
                        <i
                          className="hv-dot"
                          style={{ background: TONE_VAR[t.tone] }}
                          aria-hidden="true"
                        />
                        <span>
                          <b>{t.title}</b>{" "}
                          <span style={{ color: "var(--tx3)" }}>· {t.fw}</span>
                        </span>
                        <span className="hv-pill">{t.when}</span>
                      </motion.li>
                    ))}
                  </ul>
                  <p className="hv-aibar">
                    <Sparkles size={14} aria-hidden="true" />
                    {p.ai}
                  </p>
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
