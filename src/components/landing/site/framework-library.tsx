"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRight, Bell, Check, Send } from "lucide-react";
import toast from "react-hot-toast";
import { Link } from "@/i18n/navigation";
import { csrfHeaders } from "@/lib/csrf";
import type { LibraryFilter, Tone } from "@/lib/framework-content";

export type LibraryCard =
  | {
      live: true;
      code: string;
      name: string;
      category: string;
      filters: readonly LibraryFilter[];
      scope: string;
      tags: readonly string[];
      tone: Tone;
      controls: number;
      price: string;
      slug: string;
    }
  | {
      live: false;
      code: string;
      name: string;
      category: string;
      filters: readonly LibraryFilter[];
      scope: string;
    };

const INK: Record<Tone, string> = {
  dp: "var(--bri)",
  se: "var(--sei)",
  is: "var(--isi)",
};

/** Joins class names; immune to formatters that trim class strings. */
const cx = (...names: (string | false)[]) => names.filter(Boolean).join(" ");

/** Event the "Notify me" buttons send to the request form below. */
const NOTIFY_EVENT = "library:notify";

/**
 * Filterable grid of every framework — live suites first, then the roadmap.
 * Filters only hide cards visually; every card is in the server HTML.
 */
export function FrameworkLibraryGrid({
  cards,
  filters,
}: {
  cards: readonly LibraryCard[];
  filters: readonly LibraryFilter[];
}) {
  const [status, setStatus] = useState<"all" | "live" | "soon">("all");
  const [filter, setFilter] = useState<LibraryFilter | null>(null);

  const visible = cards.filter(
    (c) =>
      (status === "all" || (status === "live") === c.live) &&
      (!filter || c.filters.includes(filter)),
  );

  const notify = (name: string) => {
    window.dispatchEvent(new CustomEvent(NOTIFY_EVENT, { detail: name }));
    document
      .getElementById("request")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div>
      <div className="sp-filters rv">
        <div className="sp-seg" role="group" aria-label="Status">
          {(
            [
              ["all", "All"],
              ["live", "Live"],
              ["soon", "Coming soon"],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              aria-pressed={status === k}
              className={cx("sp-seg__btn", status === k && "on")}
              onClick={() => setStatus(k)}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="sp-chips" role="group" aria-label="Category">
          {filters.map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={filter === f}
              className={cx("sp-chip", filter === f && "on")}
              onClick={() => setFilter(filter === f ? null : f)}
            >
              {f}
            </button>
          ))}
        </div>
      </div>
      <p className="sp-count" aria-live="polite">
        Showing {visible.length} of {cards.length} frameworks
      </p>

      <ul className="sp-lib">
        {cards.map((c) => {
          const shown = visible.includes(c);
          return (
            <li
              key={c.code}
              className={cx("sp-fw", c.live ? "is-live" : "is-soon")}
              hidden={!shown}
              style={
                c.live
                  ? ({ "--c": `var(--${c.tone})` } as React.CSSProperties)
                  : undefined
              }
            >
              <div className="sp-fw__top">
                <span
                  className="sp-fw__code"
                  style={
                    c.live
                      ? { background: `var(--${c.tone}s)`, color: INK[c.tone] }
                      : undefined
                  }
                >
                  {c.code}
                </span>
                {c.live ? (
                  <span className="sp-badge sp-badge--live">
                    <i aria-hidden="true" />
                    Live
                  </span>
                ) : (
                  <span className="sp-badge">Coming soon</span>
                )}
              </div>
              <p className="sp-fw__cat">{c.category}</p>
              <h3>{c.name}</h3>
              <p className="sp-fw__scope">{c.scope}</p>
              {c.live ? (
                <>
                  <ul className="sp-tags" aria-label="Modules">
                    {c.tags.map((t) => (
                      <li key={t}>{t}</li>
                    ))}
                  </ul>
                  <dl className="sp-fw__facts">
                    <div>
                      <dt>Controls</dt>
                      <dd>{c.controls}</dd>
                    </div>
                    <div>
                      <dt>Pricing</dt>
                      <dd>{c.price}</dd>
                    </div>
                  </dl>
                  <Link
                    className="btn btn--outline sp-fw__cta"
                    href={`/frameworks/${c.slug}`}
                  >
                    Explore suite
                    <ArrowRight size={14} aria-hidden="true" />
                  </Link>
                </>
              ) : (
                <button
                  type="button"
                  className="btn btn--outline sp-fw__cta"
                  onClick={() => notify(c.name)}
                >
                  <Bell size={14} aria-hidden="true" />
                  Notify me
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/**
 * "Request a framework" form. Posts to the existing /api/contact endpoint
 * (type "framework"), so requests land in the same team inbox.
 */
export function FrameworkRequestForm() {
  const [framework, setFramework] = useState("");
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");

  const formRef = useRef<HTMLFormElement>(null);

  // Prefill from a card's "Notify me" button.
  useEffect(() => {
    const onNotify = (e: Event) => {
      setFramework((e as CustomEvent<string>).detail);
      setState("idle");
      window.setTimeout(
        () =>
          formRef.current
            ?.querySelector<HTMLInputElement>("input[type=email]")
            ?.focus(),
        450,
      );
    };
    window.addEventListener(NOTIFY_EVENT, onNotify);
    return () => window.removeEventListener(NOTIFY_EVENT, onNotify);
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setState("sending");
    const res = await fetch("/api/contact", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json", ...csrfHeaders() },
      body: JSON.stringify({
        type: "framework",
        name: email.split("@")[0] || "Framework request",
        email,
        message: `Framework request: ${framework}`,
        frameworks: [framework],
      }),
    }).catch(() => null);
    if (!res?.ok) {
      setState("idle");
      toast.error("Could not send your request. Please try again.");
      return;
    }
    setState("sent");
  }

  if (state === "sent") {
    return (
      <div className="sp-form sp-form--done" role="status">
        <span className="sp-done">
          <Check size={20} aria-hidden="true" />
        </span>
        <h3>Thanks — request received</h3>
        <p>
          We&apos;ll let you know when {framework || "that framework"} joins the
          library.
        </p>
        <button
          type="button"
          className="btn btn--outline"
          onClick={() => {
            setFramework("");
            setState("idle");
          }}
        >
          Request another
        </button>
      </div>
    );
  }

  return (
    <form ref={formRef} className="sp-form" onSubmit={onSubmit}>
      <label className="sp-field">
        <span>Framework or regulation</span>
        <input
          required
          maxLength={160}
          value={framework}
          onChange={(e) => setFramework(e.target.value)}
          placeholder="e.g. RBI Master Direction on IT Governance"
        />
      </label>
      <label className="sp-field">
        <span>Work email</span>
        <input
          required
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@company.com"
        />
      </label>
      <button
        type="submit"
        className="btn btn--primary"
        disabled={state === "sending"}
      >
        <Send size={15} aria-hidden="true" />
        {state === "sending" ? "Sending…" : "Submit request"}
      </button>
    </form>
  );
}
