import { ShieldCheck } from "lucide-react";
/** Live frameworks first, then the sectors the platform is built for. */
const STRIP = [
  "DPDP Act 2023",
  "SEBI CSCRF",
  "ISO/IEC 27001:2022",
  "Stock brokers",
  "Depositories",
  "AMCs & mutual funds",
  "Fintech",
  "BFSI",
  "Insurance",
  "Healthcare",
  "SaaS & IT/ITES",
  "Retail & jewellery",
] as const;

const STATS = [
  { count: 3, suffix: "", label: "Live Framework Suites — and growing" },
  { count: 250, suffix: "cr", label: "Maximum Penalty under the DPDP Act (₹)" },
  { count: 2, suffix: "", label: "Languages (EN · हिन्दी)" },
] as const;

/** Outer ring: [monogram, name, brand colour]. Monograms, not logos. */
const RING_OUTER = [
  ["AWS", "AWS", "#ff9900"],
  ["Az", "Azure", "#0078d4"],
  ["GC", "Google Cloud", "#4285f4"],
  ["Ok", "Okta", "#1a1a6e"],
  ["Ji", "Jira", "#0052cc"],
  ["Sl", "Slack", "#4a154b"],
  ["GH", "GitHub", "#24292f"],
  ["SN", "ServiceNow", "#1f8476"],
] as const;
const RING_INNER = [
  ["AD", "Azure AD", "#0062ad"],
  ["GW", "Google Workspace", "#34a853"],
  ["365", "Microsoft 365", "#d83b01"],
  ["SF", "Salesforce", "#00a1e0"],
] as const;

const STACK = [
  { title: "Cloud", body: "AWS · Azure · GCP" },
  { title: "Identity", body: "Okta · Azure AD" },
  { title: "Work", body: "Jira · Slack · M365" },
] as const;

/**
 * Scrolling strip under the hero: the live frameworks, then the regulated
 * sectors they serve. The visual track is decorative (duplicated for a
 * seamless loop); a screen-reader list carries the same names once.
 */
export function HomeIndustries() {
  return (
    <section className="hv-strip" aria-label="Frameworks and sectors">
      <ul className="sr-only">
        {STRIP.map((name) => (
          <li key={name}>{name}</li>
        ))}
      </ul>
      <div className="marquee">
        <div className="marquee__track hv-strip__track" aria-hidden="true">
          {[0, 1].map((pass) =>
            STRIP.map((name, i) => (
              <span
                key={`${pass}-${name}`}
                className={i < 3 ? "is-fw" : undefined}
              >
                <i />
                {name}
              </span>
            )),
          )}
        </div>
      </div>
    </section>
  );
}

/** Three-up counting stats band. */
export function HomeStats() {
  return (
    <section
      className="band-pad"
      style={{ paddingBlock: "clamp(44px,5.5vw,68px)" }}
    >
      <div className="wrap">
        <div className="stats rv">
          {STATS.map(({ count, suffix, label }) => (
            <div className="stat" key={label}>
              <b data-count={count} data-suffix={suffix}>
                {count}
                {suffix}
              </b>
              <p>{label}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/**
 * "Plugs into the stack you already run" — integrations orbiting the
 * platform. Two counter-rotating rings; every tile counter-spins so its
 * monogram and label stay upright. Pure CSS, no client JavaScript.
 */
export function HomeIntegrations() {
  const all = [...RING_OUTER, ...RING_INNER].map(([, name]) => name);
  return (
    <section className="band-pad hv-ints" id="integrations">
      <div className="wrap hv-two">
        <div>
          <p className="eyebrow rv">Integrations</p>
          <h2 className="title rv d1">
            Plugs into the stack <em>you already run</em>
          </h2>
          <p className="lede rv d2" style={{ marginBottom: 26 }}>
            Pull evidence straight from your cloud, identity and ticketing
            tools, and push remediation tasks back to where your teams work.
          </p>
          <div className="hv-stack rv d2">
            {STACK.map(({ title, body }) => (
              <div key={title}>
                <b>{title}</b>
                <span>{body}</span>
              </div>
            ))}
          </div>
          <ul className="hv-ilist" aria-hidden="true">
            {[...RING_OUTER, ...RING_INNER].map(([mono, name, bg]) => (
              <li key={name}>
                <i style={{ background: bg }}>{mono}</i>
                {name}
              </li>
            ))}
          </ul>
        </div>

        <div
          className="hv-iorb rv d1"
          role="img"
          aria-label={`Integrations orbiting the platform: ${all.join(", ")}.`}
        >
          <span className="hv-iorb__ring" aria-hidden="true" />
          <span
            className="hv-iorb__ring hv-iorb__ring--in"
            aria-hidden="true"
          />
          <span className="hv-iorb__glow" aria-hidden="true" />
          <div className="hv-iorb__spin" aria-hidden="true">
            {RING_OUTER.map(([mono, name, bg], i) => (
              <div
                key={name}
                className="hv-iorb__at"
                style={{ "--deg": `${i * 45}deg` } as React.CSSProperties}
              >
                <div className="hv-iorb__tile">
                  <span className="hv-iorb__ico">
                    <i style={{ background: bg }}>{mono}</i>
                  </span>
                  <small>{name}</small>
                </div>
              </div>
            ))}
          </div>
          <div className="hv-iorb__spin hv-iorb__spin--in" aria-hidden="true">
            {RING_INNER.map(([mono, name, bg], i) => (
              <div
                key={name}
                className="hv-iorb__at"
                style={{ "--deg": `${i * 90 + 45}deg` } as React.CSSProperties}
              >
                <div className="hv-iorb__tile">
                  <span className="hv-iorb__ico hv-iorb__ico--sm">
                    <i style={{ background: bg }}>{mono}</i>
                  </span>
                </div>
              </div>
            ))}
          </div>
          <div className="hv-iorb__hub">
            <ShieldCheck
              size={40}
              strokeWidth={1.8}
              color="var(--br)"
              aria-hidden="true"
            />
            <b>GovernanceOps AI</b>
            <span>Evidence hub</span>
          </div>
        </div>
      </div>
    </section>
  );
}
