import Image from "next/image";

const SHOTS = [
  {
    src: "/marketing/shot-dpdp-dashboard.png",
    alt: "Readiness dashboard showing DPDP readiness, open gaps and days to the next filing",
    url: "governanceops.dataspacesecurity.com/dashboard",
    label: "Readiness dashboard",
    tone: "dp",
  },
  {
    src: "/marketing/shot-governance.png",
    alt: "Governance registers: data stores, data-principal requests, breaches, consent and processors",
    url: "governanceops.dataspacesecurity.com/governance",
    label: "Governance registers",
    tone: "is",
  },
  {
    src: "/marketing/shot-sebi-workspace.png",
    alt: "SEBI CSCRF workspace with the Cyber Capability Index and readiness by CSCRF function",
    url: "governanceops.dataspacesecurity.com/sebi",
    label: "SEBI CSCRF workspace",
    tone: "se",
  },
] as const;

/**
 * "One workspace. Every framework." — the real product screens on a slowly
 * turning 3D carousel. Pure CSS (hover pauses it); the screenshots are
 * real `<img>`s with alt text, so they are indexed and accessible.
 */
export function HomePreview() {
  return (
    <section className="band-pad hv-c3d-sec" id="product">
      <span className="hv-c3d-sec__glow" aria-hidden="true" />
      <div className="wrap">
        <div className="head-center">
          <p className="eyebrow rv">Inside the platform</p>
          <h2 className="title rv d1">
            One workspace. <span className="hv-grad">Every framework.</span>
          </h2>
          <p className="lede rv d2">
            The real product — readiness dashboard, governance registers and the
            SEBI CSCRF workspace, straight from the live platform.
          </p>
        </div>

        <div className="hv-c3d">
          <div className="hv-c3d__ring">
            {SHOTS.map((shot, i) => (
              <figure
                key={shot.src}
                className="hv-c3d__face"
                style={{ "--i": i } as React.CSSProperties}
              >
                <div className="hv-c3d__bar" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                  <span>{shot.url}</span>
                </div>
                <Image
                  src={shot.src}
                  alt={shot.alt}
                  width={1360}
                  height={850}
                  sizes="(max-width: 900px) 380px, 680px"
                />
              </figure>
            ))}
          </div>
          <span className="hv-c3d__floor" aria-hidden="true" />
        </div>

        {/* Phones: the carousel would be unreadably small, so the same
            screens become a swipeable row. */}
        <div className="hv-c3d-mob" tabIndex={0} aria-label="Product screens">
          {SHOTS.map((shot) => (
            <figure key={shot.src} className="hv-c3d__face">
              <div className="hv-c3d__bar" aria-hidden="true">
                <i />
                <i />
                <i />
                <span>{shot.label}</span>
              </div>
              <Image
                src={shot.src}
                alt={shot.alt}
                width={1360}
                height={850}
                sizes="85vw"
              />
            </figure>
          ))}
        </div>

        <div className="hv-c3d__legend rv">
          {SHOTS.map((shot) => (
            <span key={shot.label}>
              <i style={{ background: `var(--${shot.tone})` }} />
              {shot.label}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
