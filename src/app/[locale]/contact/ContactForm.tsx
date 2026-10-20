"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import toast from "react-hot-toast";
import { ArrowRight, Check, Lock } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { csrfHeaders } from "@/lib/csrf";

export type EnquiryType = "demo" | "sales" | "support" | "partnership";

const TYPES: { key: EnquiryType; label: string; submit: string }[] = [
  { key: "demo", label: "Book a demo", submit: "Request a demo" },
  { key: "sales", label: "Sales", submit: "Contact sales" },
  { key: "support", label: "Support", submit: "Contact support" },
  {
    key: "partnership",
    label: "Partnership",
    submit: "Send partnership enquiry",
  },
];

const FRAMEWORKS = [
  "DPDP Act 2023",
  "SEBI CSCRF",
  "ISO/IEC 27001:2022",
  "Other / upcoming",
] as const;

const TEAM_SIZES = ["1–10", "11–50", "51–250", "251–1,000", "1,000+"] as const;

/** Joins class names; immune to formatters that trim class strings. */
const cx = (...names: (string | false)[]) => names.filter(Boolean).join(" ");

/**
 * Contact & demo form. Posts to /api/contact (same endpoint and inbox as
 * before), now with enquiry type, phone, team size and frameworks.
 */
export function ContactForm({
  initialType = "demo",
  initialMessage = "",
}: {
  initialType?: EnquiryType;
  initialMessage?: string;
}) {
  const t = useTranslations("Contact");
  const [type, setType] = useState<EnquiryType>(initialType);
  const [form, setForm] = useState({
    name: "",
    email: "",
    company: "",
    phone: "",
    teamSize: "11–50",
    message: initialMessage,
  });
  const [picked, setPicked] = useState<string[]>(["DPDP Act 2023"]);
  const [consent, setConsent] = useState(false);
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");

  const update = (k: keyof typeof form, v: string) =>
    setForm((f) => ({ ...f, [k]: v }));
  const toggle = (fw: string) =>
    setPicked((p) => (p.includes(fw) ? p.filter((x) => x !== fw) : [...p, fw]));

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setState("sending");
    const res = await fetch("/api/contact", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json", ...csrfHeaders() },
      body: JSON.stringify({
        type,
        name: form.name,
        email: form.email,
        company: form.company || undefined,
        phone: form.phone || undefined,
        teamSize: form.teamSize,
        frameworks: picked,
        message: form.message,
      }),
    }).catch(() => null);
    if (!res?.ok) {
      setState("idle");
      toast.error(t("error"));
      return;
    }
    setState("sent");
  }

  if (state === "sent") {
    return (
      <div className="sp-cform sp-form--done" role="status">
        <span className="sp-done">
          <Check size={20} aria-hidden="true" />
        </span>
        <h2>Thanks — we have your request</h2>
        <p>
          A specialist will reply by email. Look out for a message from the
          Dataspace Security team.
        </p>
        <button
          type="button"
          className="btn btn--outline"
          onClick={() => {
            setForm((f) => ({ ...f, message: "" }));
            setState("idle");
          }}
        >
          Send another enquiry
        </button>
      </div>
    );
  }

  const submit = TYPES.find((x) => x.key === type)?.submit ?? t("send");

  return (
    <form className="sp-cform" onSubmit={onSubmit}>
      <fieldset className="sp-cform__types">
        <legend>Enquiry type</legend>
        <div className="sp-seg sp-seg--full">
          {TYPES.map((x) => (
            <button
              key={x.key}
              type="button"
              aria-pressed={type === x.key}
              className={cx("sp-seg__btn", type === x.key && "on")}
              onClick={() => setType(x.key)}
            >
              {x.label}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="sp-cform__row">
        <label className="sp-field">
          <span>Full name</span>
          <input
            required
            maxLength={120}
            autoComplete="name"
            value={form.name}
            onChange={(e) => update("name", e.target.value)}
            placeholder="Priya Sharma"
          />
        </label>
        <label className="sp-field">
          <span>Work email</span>
          <input
            required
            type="email"
            autoComplete="email"
            value={form.email}
            onChange={(e) => update("email", e.target.value)}
            placeholder="priya@company.in"
          />
        </label>
      </div>
      <div className="sp-cform__row">
        <label className="sp-field">
          <span>Company</span>
          <input
            maxLength={160}
            autoComplete="organization"
            value={form.company}
            onChange={(e) => update("company", e.target.value)}
            placeholder="Company name"
          />
        </label>
        <label className="sp-field">
          <span>
            Phone <small>(optional)</small>
          </span>
          <input
            type="tel"
            maxLength={40}
            autoComplete="tel"
            value={form.phone}
            onChange={(e) => update("phone", e.target.value)}
            placeholder="+91"
          />
        </label>
      </div>
      <label className="sp-field">
        <span>Team size</span>
        <select
          value={form.teamSize}
          onChange={(e) => update("teamSize", e.target.value)}
        >
          {TEAM_SIZES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </label>
      <fieldset className="sp-cform__fw">
        <legend>Frameworks of interest</legend>
        <div className="sp-chips">
          {FRAMEWORKS.map((fw) => (
            <button
              key={fw}
              type="button"
              aria-pressed={picked.includes(fw)}
              className={cx("sp-chip", picked.includes(fw) && "on")}
              onClick={() => toggle(fw)}
            >
              {picked.includes(fw) && <Check size={13} aria-hidden="true" />}
              {fw}
            </button>
          ))}
        </div>
      </fieldset>
      <label className="sp-field">
        <span>Message</span>
        <textarea
          required
          maxLength={4000}
          value={form.message}
          onChange={(e) => update("message", e.target.value)}
          placeholder="Tell us about your regulatory scope, timelines and current tooling."
        />
      </label>
      <label className="sp-consent">
        <input
          type="checkbox"
          required
          checked={consent}
          onChange={(e) => setConsent(e.target.checked)}
        />
        <span>
          I agree to be contacted about Dataspace GovernanceOps AI. See the{" "}
          <Link href="/privacy">Privacy Policy</Link>.
        </span>
      </label>
      <button
        type="submit"
        className="btn btn--primary"
        disabled={state === "sending"}
      >
        {state === "sending" ? t("sending") : submit}
        <ArrowRight className="arrow" size={15} aria-hidden="true" />
      </button>
      <p className="sp-cform__fine">
        <Lock size={13} aria-hidden="true" />
        Your details are used only to respond to this enquiry.
      </p>
    </form>
  );
}
