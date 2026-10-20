import Image from "next/image";
import { Sparkles } from "lucide-react";

/* =================================================================== */
/* AI CONSULTANT                                                        */
/* =================================================================== */
export function HomeConsultant() {
  return (
    <section className="band-pad soft" aria-labelledby="hv-ai-h">
      <div className="wrap hv-two hv-two--ai">
        <div>
          <p className="eyebrow rv">AI compliance consultant</p>
          <h2 id="hv-ai-h" className="title rv d1">
            AI that understands regulations, so you don&apos;t have to.
          </h2>
          <p className="lede rv d2" style={{ marginBottom: 24 }}>
            Ask in English or हिन्दी. Every answer cites the clause it relies
            on, turns into owned tasks, and waits for a human approval before
            anything changes.
          </p>
          <div
            className="rv d2"
            style={{ display: "flex", flexWrap: "wrap", gap: 8 }}
          >
            {[
              "Cites the clause",
              "Drafts the remediation",
              "Human approval on every change",
              "Never trains on your data",
            ].map((c) => (
              <span
                key={c}
                className="hv-chip"
                style={{
                  background: "var(--sf)",
                  border: "1px solid var(--ln)",
                }}
              >
                {c}
              </span>
            ))}
          </div>
          <div className="hv-person rv d3">
            <span className="hv-person__bg" aria-hidden="true" />
            <Image
              src="/marketing/hero-consultant.png"
              alt="A compliance professional working with the AI consultant"
              width={1200}
              height={800}
              sizes="420px"
              loading="lazy"
            />
          </div>
        </div>
        <div
          className="hv-app hv-tilt rv"
          style={{ boxShadow: "0 50px 90px -46px var(--shs)" }}
        >
          <div
            className="hv-app__bar"
            style={{ padding: "14px 18px", background: "var(--sf)" }}
          >
            <span className="hv-spark">
              <Sparkles size={15} aria-hidden="true" />
            </span>
            <span style={{ lineHeight: 1.2 }}>
              <b style={{ fontSize: 14 }}>AI consultant</b>
              <br />
              <small style={{ fontSize: 11.5, color: "var(--tx3)" }}>
                Grounded on DPDP · SEBI CSCRF · ISO 27001
              </small>
            </span>
            <span className="hv-pill" style={{ marginLeft: "auto" }}>
              EN · हिन्दी
            </span>
          </div>
          <div className="hv-chat__body">
            <div
              className="hv-msg hv-msg--me"
              style={{ animationDelay: ".2s" }}
            >
              We&apos;re a SEBI-registered broker processing customer KYC. What
              applies to us?
            </div>
            <div className="hv-typing" aria-hidden="true">
              <i />
              <i />
              <i />
            </div>
            <div
              className="hv-msg hv-msg--ai"
              style={{ animationDelay: "2.6s" }}
            >
              Three frameworks apply — and most of the work overlaps:
              <ul
                style={{
                  margin: "8px 0 10px",
                  paddingLeft: 18,
                  color: "var(--tx2)",
                }}
              >
                <li>
                  <b style={{ color: "var(--dp)" }}>DPDP Act 2023</b> —
                  you&apos;re a Data Fiduciary for KYC data{" "}
                  <span
                    className="hv-mono"
                    style={{ fontSize: 12, color: "var(--br)" }}
                  >
                    § 8
                  </span>
                </li>
                <li>
                  <b style={{ color: "var(--sei)" }}>SEBI CSCRF</b> — scoped by
                  RE category, plus your CCI score
                </li>
                <li>
                  <b style={{ color: "var(--isi)" }}>ISO 27001</b> — optional,
                  and much of it is already covered by the two above
                </li>
              </ul>
              I&apos;ve built a readiness plan, ranked by regulatory risk.
            </div>
            <div
              className="hv-msg"
              style={{
                animationDelay: "3.2s",
                display: "flex",
                flexWrap: "wrap",
                gap: 8,
              }}
            >
              <span
                className="hv-chip"
                style={{
                  background: "var(--sf)",
                  border: "1px solid var(--ln2)",
                }}
              >
                Open readiness plan
              </span>
              <span
                className="hv-chip"
                style={{ background: "var(--iss)", color: "var(--isi)" }}
              >
                Mapped to 3 frameworks
              </span>
              <span
                className="hv-chip"
                style={{ background: "var(--ses)", color: "var(--sei)" }}
              >
                Awaiting DPO approval
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
