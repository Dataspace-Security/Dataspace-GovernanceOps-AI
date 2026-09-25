const INDUSTRIES = [
  "Fintech India",
  "Healthcare",
  "Manufacturing",
  "SaaS",
  "Consulting",
  "BFSI",
  "Insurance",
  "EdTech",
] as const;

const STATS = [
  { count: 15, suffix: "+", label: "Frameworks Supported" },
  { count: 250, suffix: "cr", label: "Maximum Penalty under the Act" },
  { count: 2, suffix: "", label: "Languages (EN · हिन्दी)" },
] as const;

const INTEGRATIONS = [
  "AWS",
  "Azure",
  "Google Cloud",
  "Okta",
  "Azure AD",
  "Google Workspace",
  "Jira",
  "Slack",
  "GitHub",
  "ServiceNow",
  "Microsoft 365",
  "Salesforce",
] as const;

/** "Trusted by teams at" pill row. */
export function HomeIndustries() {
  return (
    <section
      className="band-pad soft"
      style={{ paddingBlock: "clamp(36px,4.5vw,52px)" }}
    >
      <div className="wrap">
        <p className="strip__label">Trusted by teams at</p>
        <div className="industries rv">
          {INDUSTRIES.map((industry) => (
            <span key={industry}>{industry}</span>
          ))}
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
 * Infinite integration marquee. The list is rendered twice so the CSS
 * `translateX(-50%)` loop is seamless.
 */
export function HomeIntegrations() {
  return (
    <section
      className="band-pad soft"
      style={{ paddingBlock: "clamp(36px,4.5vw,52px)" }}
    >
      <div className="wrap">
        <p className="strip__label">
          Seamlessly integrates with your existing tech stack
        </p>
      </div>
      <div className="marquee">
        <div className="marquee__track" aria-hidden="true">
          {[0, 1].map((pass) =>
            INTEGRATIONS.map((name) => (
              <span className="chip" key={`${pass}-${name}`}>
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
