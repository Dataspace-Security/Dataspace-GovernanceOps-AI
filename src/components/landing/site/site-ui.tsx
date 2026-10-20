import { ArrowRight, ChevronRight } from "lucide-react";
import { Link } from "@/i18n/navigation";

/**
 * Building blocks shared by the public marketing pages (frameworks,
 * pricing, security, about, contact). They reuse the landing-page system in
 * landing.css (`.lp` scope: band-pad, wrap, head-center, eyebrow, title,
 * lede, faq/qa, cta) so every page looks like the home page.
 */

type Href = Parameters<typeof Link>[0]["href"];

export function SectionHead({
  eyebrow,
  title,
  lede,
  center = false,
  id,
}: {
  eyebrow: string;
  title: React.ReactNode;
  lede?: React.ReactNode;
  center?: boolean;
  id?: string;
}) {
  if (center) {
    return (
      <div className="head-center">
        <p className="eyebrow rv">{eyebrow}</p>
        <h2 id={id} className="title rv d1">
          {title}
        </h2>
        {lede && <p className="lede rv d2">{lede}</p>}
      </div>
    );
  }
  return (
    <div className="head-row">
      <div>
        <p className="eyebrow rv">{eyebrow}</p>
        <h2 id={id} className="title rv d1">
          {title}
        </h2>
      </div>
      {lede && (
        <p className="lede rv d2" style={{ maxWidth: "46ch", margin: 0 }}>
          {lede}
        </p>
      )}
    </div>
  );
}

/** Centred page hero with the soft glow used across the site. */
export function PageHero({
  eyebrow,
  title,
  lede,
  children,
}: {
  eyebrow: string;
  title: React.ReactNode;
  lede: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <section className="sp-hero">
      <span className="sp-hero__glow" aria-hidden="true" />
      <div className="wrap sp-hero__in">
        <p className="eyebrow an">{eyebrow}</p>
        <h1 className="sp-hero__h an">{title}</h1>
        <p className="lede an sp-hero__lede">{lede}</p>
        {children}
      </div>
    </section>
  );
}

export function Breadcrumb({
  items,
}: {
  items: readonly { label: string; href?: Href }[];
}) {
  return (
    <nav aria-label="Breadcrumb" className="sp-crumb an">
      <ol>
        {items.map((it, i) => (
          <li key={it.label}>
            {it.href ? (
              <Link href={it.href}>{it.label}</Link>
            ) : (
              <span aria-current="page">{it.label}</span>
            )}
            {i < items.length - 1 && (
              <ChevronRight size={13} aria-hidden="true" />
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** Exclusive accordion of questions (native <details>, no JS). */
export function FaqSection({
  eyebrow = "FAQ",
  title,
  faqs,
  name,
  soft = true,
}: {
  eyebrow?: string;
  title: string;
  faqs: readonly { q: string; a: React.ReactNode }[];
  name: string;
  soft?: boolean;
}) {
  return (
    <section className={soft ? "band-pad soft" : "band-pad"}>
      <div className="wrap">
        <SectionHead eyebrow={eyebrow} title={title} center />
        <div className="faq">
          {faqs.map(({ q, a }, index) => (
            <details
              className={`qa rv${index ? ` d${Math.min(index, 3)}` : ""}`}
              key={q}
              name={name}
              open={index === 0}
            >
              <summary>{q}</summary>
              <div className="qa__a">{a}</div>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

/** Closing violet banner (same look as the home page's final CTA). */
export function CtaBand({
  eyebrow = "Get started",
  title,
  body,
  primary,
  secondary,
}: {
  eyebrow?: string;
  title: string;
  body: string;
  primary: { label: string; href: Href };
  secondary?: { label: string; href: Href };
}) {
  return (
    <section className="band-pad">
      <div className="wrap">
        <div className="cta rv">
          <p className="eyebrow">{eyebrow}</p>
          <h2>{title}</h2>
          <p>{body}</p>
          <div className="cta__btns">
            <Link className="btn btn--onband" href={primary.href}>
              {primary.label}
              <ArrowRight
                className="arrow"
                size={16}
                strokeWidth={2.5}
                aria-hidden="true"
              />
            </Link>
            {secondary && (
              <Link className="btn btn--onband-ghost" href={secondary.href}>
                {secondary.label}
              </Link>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

/** Tick list item with a coloured check. */
export function Tick({
  children,
  color = "var(--primary)",
}: {
  children: React.ReactNode;
  color?: string;
}) {
  return (
    <li className="sp-tick">
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke={color}
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M5 12l5 5L20 7" />
      </svg>
      <span>{children}</span>
    </li>
  );
}
