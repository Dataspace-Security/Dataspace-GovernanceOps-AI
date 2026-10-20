import { Check, Layers } from "lucide-react";
import { HomeMotion } from "@/components/landing/home";
import { FRAMEWORK_PRODUCTS } from "@/lib/framework-catalog";
import { SUPPORT_EMAIL } from "@/lib/company";
import {
  CROSSWALK_MATRIX,
  LIBRARY_FILTERS,
  LIVE_FRAMEWORKS,
  ROADMAP_FRAMEWORKS,
  SHARED_MODULES,
} from "@/lib/framework-content";
import { breadcrumbLd, jsonLd, SITE_URL } from "@/lib/seo";
import { CtaBand, PageHero, SectionHead } from "./site-ui";
import {
  FrameworkLibraryGrid,
  FrameworkRequestForm,
  type LibraryCard,
} from "./framework-library";

const TOTAL_CONTROLS = FRAMEWORK_PRODUCTS.reduce((n, p) => n + p.controls, 0);

function priceLabel(key: string) {
  const p = FRAMEWORK_PRODUCTS.find((x) => x.key === key);
  if (!p || p.planGranted) return "Included in every plan";
  return `₹${p.priceInr.toLocaleString("en-IN")} / year`;
}

/** Public framework library — what logged-out visitors see at /frameworks. */
export function PublicFrameworkLibrary({ locale }: { locale: string }) {
  const cards: LibraryCard[] = [
    ...LIVE_FRAMEWORKS.map((f) => {
      const product = FRAMEWORK_PRODUCTS.find((p) => p.key === f.key);
      return {
        live: true as const,
        code: f.code,
        name: product?.name ?? f.detail.title,
        category: f.category,
        filters: f.filters,
        scope: f.scope,
        tags: f.tags,
        tone: f.tone,
        controls: product?.controls ?? 0,
        price: priceLabel(f.key),
        slug: f.slug,
      };
    }),
    ...ROADMAP_FRAMEWORKS.map((r) => ({ live: false as const, ...r })),
  ];

  const itemList = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Compliance framework library",
    itemListElement: LIVE_FRAMEWORKS.map((f, i) => ({
      "@type": "ListItem",
      position: i + 1,
      url: `${SITE_URL}/${locale}/frameworks/${f.slug}`,
      name: f.detail.title,
    })),
  };

  return (
    <div className="lp sp">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={jsonLd(itemList)}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={jsonLd(
          breadcrumbLd(locale, [
            { name: "Home", path: "/" },
            { name: "Framework library", path: "/frameworks" },
          ]),
        )}
      />
      <HomeMotion />

      <PageHero
        eyebrow="Framework library"
        title={
          <>
            One platform. A growing <em>library of regulations.</em>
          </>
        }
        lede="Each framework ships as a complete compliance suite — assessment, registers, calendar and audit-ready reporting — on one shared control set. Answer once, and the crosswalk carries your evidence to every framework you run."
      >
        <dl className="sp-stats an">
          <div>
            <dt>Live suites</dt>
            <dd>
              <i className="sp-dot" aria-hidden="true" />
              {LIVE_FRAMEWORKS.length}
            </dd>
          </div>
          <div>
            <dt>Controls mapped</dt>
            <dd>{TOTAL_CONTROLS}</dd>
          </div>
          <div>
            <dt>Coming soon</dt>
            <dd>{ROADMAP_FRAMEWORKS.length}</dd>
          </div>
        </dl>
      </PageHero>

      <section className="band-pad" aria-label="All frameworks">
        <div className="wrap">
          <FrameworkLibraryGrid cards={cards} filters={LIBRARY_FILTERS} />
        </div>
      </section>

      <section className="band-pad soft">
        <div className="wrap">
          <SectionHead
            center
            eyebrow="How every suite is built"
            title={
              <>
                Six shared modules. <em>Any regulation.</em>
              </>
            }
            lede="A new framework plugs into the same engine, so your team never learns a new tool — and nothing is collected twice."
          />
          <div className="sp-hubline rv">
            <span className="sp-hubline__chip">
              <Layers size={16} aria-hidden="true" />
              <b>Shared control set</b>
              <small>
                {TOTAL_CONTROLS} controls · one answer set · one evidence base
              </small>
            </span>
          </div>
          <ul className="sp-mods">
            {SHARED_MODULES.map((m, i) => (
              <li key={m.name} className={`rv d${Math.min(i, 3)}`}>
                <span className="sp-mods__no">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <h3>{m.name}</h3>
                <p>{m.text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="band-pad">
        <div className="wrap sp-split sp-split--wide">
          <div>
            <p className="eyebrow rv">Shared control set</p>
            <h2 className="title rv d1">
              One control. <em>Every clause it satisfies.</em>
            </h2>
            <p className="lede rv d2">
              Common control themes are mapped once to the matching clause in
              each framework. When you add a new framework, your existing
              answers and evidence are already counted.
            </p>
            <ul className="sp-ticks rv d2">
              {[
                "Mappings reviewed by Dataspace Security practitioners",
                "Clause references shown on every question",
                "Readiness credit carried into new frameworks",
              ].map((t) => (
                <li key={t} className="sp-tick">
                  <Check size={16} color="var(--ok)" aria-hidden="true" />
                  <span>{t}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="sp-matrix rv d1">
            <table>
              <caption>Control themes mapped across frameworks</caption>
              <thead>
                <tr>
                  <th scope="col">Control theme</th>
                  <th scope="col" style={{ color: "var(--bri)" }}>
                    DPDP Act 2023
                  </th>
                  <th scope="col" style={{ color: "var(--sei)" }}>
                    SEBI CSCRF
                  </th>
                  <th scope="col" style={{ color: "var(--isi)" }}>
                    ISO 27001:2022
                  </th>
                  <th scope="col" className="sp-matrix__next">
                    + Next framework
                  </th>
                </tr>
              </thead>
              <tbody>
                {CROSSWALK_MATRIX.map((r) => (
                  <tr key={r.theme}>
                    <th scope="row">{r.theme}</th>
                    <td>{r.dpdp}</td>
                    <td>{r.sebi}</td>
                    <td>{r.iso}</td>
                    <td className="sp-matrix__next">Mapped on release</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="band-pad soft" id="request">
        <div className="wrap">
          <div className="sp-request rv">
            <div>
              <p className="eyebrow">Request a framework</p>
              <h2 className="title">
                Regulated by something <em>we don&apos;t cover yet?</em>
              </h2>
              <p className="lede">
                Tell us which regulation or standard you answer to. Requests
                from customers shape the order of the roadmap.
              </p>
            </div>
            <div>
              <FrameworkRequestForm />
              <p className="sp-note">
                Or email <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
              </p>
            </div>
          </div>
        </div>
      </section>

      <CtaBand
        title="Start with DPDP. Add frameworks as you grow."
        body="Every plan includes the DPDP suite. SEBI CSCRF and ISO 27001 add on with a 14-day trial."
        primary={{ label: "Start Assessment", href: "/signup" }}
        secondary={{ label: "View pricing", href: "/pricing" }}
      />
    </div>
  );
}
