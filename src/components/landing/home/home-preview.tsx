import {
  Bell,
  Calendar,
  Check,
  FileText,
  Import,
  LayoutDashboard,
  Lock,
  ShieldCheck,
  Sparkles,
  Table,
} from "lucide-react";

const SIDEBAR_ITEMS = [
  { label: "Dashboard", Icon: LayoutDashboard, active: true },
  { label: "Assessment", Icon: Import, active: false },
  { label: "Registers", Icon: Table, active: false },
  { label: "Calendar", Icon: Calendar, active: false },
  { label: "Reports", Icon: FileText, active: false },
  { label: "Evidence", Icon: Lock, active: false },
] as const;

const KPIS: readonly { label: string; value: string; delta?: string }[] = [
  { label: "Readiness", value: "78%", delta: "+6" },
  { label: "Open Gaps", value: "12" },
  { label: "Days to Filing", value: "24" },
];

const FRAMEWORK_ROWS = [
  { name: "DPDP Act 2023", score: 86, color: "#534ab7" },
  { name: "SEBI CSCRF", score: 74, color: "#3c3489" },
  { name: "ISO 27001:2022", score: 81, color: "#0f8a5f" },
  { name: "SOC 2 Type II", score: 69, color: "#9a6700" },
] as const;

const PREVIEW_ALT =
  "Product screenshot: the GovernanceOps AI dashboard showing 78 percent readiness, " +
  "12 open gaps, 24 days to the next filing, and progress across DPDP, SEBI CSCRF, " +
  "ISO 27001 and SOC 2.";

/**
 * The in-platform dashboard preview. Drawn as real markup rather than an
 * image so it stays crisp at any resolution and follows the active theme.
 */
export function HomePreview() {
  return (
    <section
      className="band-pad"
      id="preview"
      style={{ paddingBlock: "clamp(20px,3vw,40px) clamp(44px,5.5vw,68px)" }}
    >
      <div className="wrap">
        <div className="head-center">
          <p className="eyebrow rv">Inside the platform</p>
          <h2 className="title rv d1">
            One Workspace, <em>Every Framework</em>
          </h2>
          <p className="lede rv d2">
            Assessment, registers, calendar and reporting for each framework —
            sharing one evidence base and one answer set.
          </p>
        </div>

        <div className="appshot rv d1" role="img" aria-label={PREVIEW_ALT}>
          <div className="appshot__bar">
            <span className="dots" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            <span className="appshot__url">
              <Lock size={10} strokeWidth={2.4} aria-hidden="true" />
              app.governanceops.ai/dashboard
            </span>
            <span className="live">
              <i aria-hidden="true" />
              Live
            </span>
          </div>

          <div className="appshot__body">
            <aside className="appsb">
              <p className="appsb__brand">
                <span className="appsb__mark" aria-hidden="true">
                  <ShieldCheck size={13} strokeWidth={2.6} color="#fff" />
                </span>
                GovernanceOps AI
              </p>
              <nav className="appsb__nav">
                {SIDEBAR_ITEMS.map(({ label, Icon, active }) => (
                  <a className={active ? "is-active" : undefined} key={label}>
                    <Icon size={13} strokeWidth={2.1} />
                    {label}
                  </a>
                ))}
              </nav>
            </aside>

            <div className="appmain">
              <div className="apptop">
                <b>DPDP Act 2023</b>
                <span className="apptop__r">
                  <span className="bell" aria-hidden="true">
                    <Bell size={15} />
                    <em>2</em>
                  </span>
                  <span className="avat" aria-hidden="true">
                    PS
                  </span>
                </span>
              </div>

              <div className="kpis">
                {KPIS.map(({ label, value, delta }) => (
                  <div className="kpi" key={label}>
                    <span>{label}</span>
                    <b>
                      {value}
                      {delta ? <small>{delta}</small> : null}
                    </b>
                  </div>
                ))}
              </div>

              <div className="posture">
                <div className="posture__hd">
                  <span className="ring">
                    <svg
                      width="72"
                      height="72"
                      viewBox="0 0 72 72"
                      aria-hidden="true"
                    >
                      <circle
                        cx="36"
                        cy="36"
                        r="31"
                        fill="none"
                        stroke="var(--border)"
                        strokeWidth="6"
                      />
                      <circle
                        cx="36"
                        cy="36"
                        r="31"
                        fill="none"
                        stroke="url(#postureRing)"
                        strokeWidth="6"
                        strokeLinecap="round"
                        strokeDasharray="194.8"
                        strokeDashoffset="42.9"
                      />
                      <defs>
                        <linearGradient
                          id="postureRing"
                          x1="0"
                          y1="0"
                          x2="1"
                          y2="1"
                        >
                          <stop offset="0%" stopColor="#534ab7" />
                          <stop offset="100%" stopColor="#0f8a5f" />
                        </linearGradient>
                      </defs>
                    </svg>
                    <b>78%</b>
                  </span>
                  <div>
                    <h4>Compliance Posture</h4>
                    <p>Across 4 active frameworks · 1,412 controls mapped</p>
                    <span className="chip-ok">
                      <Check size={10} strokeWidth={3} aria-hidden="true" />
                      Audit Pack Ready
                    </span>
                  </div>
                </div>

                <div className="fwrows">
                  {FRAMEWORK_ROWS.map(({ name, score, color }) => (
                    <div className="fwrow" key={name}>
                      <span>
                        <i style={{ background: color }} />
                        {name}
                      </span>
                      <em>{score}%</em>
                      <span className="bar">
                        <i
                          data-fill={score}
                          style={
                            {
                              background: color,
                              "--fill": `${score}%`,
                            } as React.CSSProperties
                          }
                        />
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <p className="aihint">
                <Sparkles size={15} aria-hidden="true" />
                AI consultant flagged 3 SEBI gaps and drafted remediation owners
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
