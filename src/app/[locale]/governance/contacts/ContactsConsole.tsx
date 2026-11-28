"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Plus, Trash2, User, Users, FileText } from "lucide-react";
import { Button, Card, StatusChip } from "@/components/ui";
import { csrfHeaders } from "@/lib/csrf";
import type {
  GovernanceContactRow,
  NomineeRow,
} from "@/lib/governance/contacts-queries";
import type { ContactRole } from "@/lib/governance/contacts";

const cls =
  "border-border focus:ring-primary/30 w-full rounded-md border px-2 py-1.5 text-sm focus:ring-2 focus:outline-none";

interface Props {
  contacts: GovernanceContactRow[];
  nominees: NomineeRow[];
}

type Tab = "dpo" | "grievance" | "nominees";

const TABS: { id: Tab; label: string; icon: typeof User }[] = [
  { id: "dpo", label: "DPO / Contact", icon: User },
  { id: "grievance", label: "Grievance Officer", icon: Users },
  { id: "nominees", label: "Nominee Register", icon: FileText },
];

export function ContactsConsole({ contacts, nominees }: Props) {
  const [tab, setTab] = useState<Tab>("dpo");
  const dpo = contacts.find((c) => c.role === "dpo") ?? null;
  const grievance = contacts.find((c) => c.role === "grievance") ?? null;

  return (
    <div className="mt-6">
      {/* Tab nav */}
      <div
        role="tablist"
        className="border-border flex flex-wrap gap-1 border-b"
      >
        {TABS.map((tb) => (
          <button
            key={tb.id}
            role="tab"
            aria-selected={tab === tb.id}
            onClick={() => setTab(tb.id)}
            className={[
              "-mb-px border-b-2 px-3.5 py-2 text-sm font-semibold transition",
              tab === tb.id
                ? "border-primary text-primary"
                : "text-muted-foreground hover:text-foreground border-transparent",
            ].join(" ")}
          >
            <tb.icon className="mr-1.5 inline h-4 w-4" />
            {tb.label}
          </button>
        ))}
      </div>

      <div className="mt-6">
        {tab === "dpo" && (
          <ContactForm
            role="dpo"
            contact={dpo}
            title="Data Protection Officer / contact"
            section="DPDP §8"
            blurb="The published point of contact who answers data principals' questions. Mark as published once it's on your notice / Trust Center."
            fields={["name", "designation", "email", "phone", "address"]}
            checkboxLabel="Published to data principals (notice / Trust Center)"
          />
        )}
        {tab === "grievance" && (
          <ContactForm
            role="grievance"
            contact={grievance}
            title="Grievance officer"
            section="DPDP §13"
            blurb="The officer who handles grievances, with an escalation path and a redressal SLA."
            fields={[
              "name",
              "designation",
              "email",
              "phone",
              "address",
              "escalationEmail",
              "slaDays",
            ]}
            checkboxLabel="Published"
          />
        )}
        {tab === "nominees" && <NomineeTab nominees={nominees} />}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Shared contact form                                                  */
/* ------------------------------------------------------------------ */

function ContactForm({
  role,
  contact,
  title,
  section,
  blurb,
  fields,
  checkboxLabel,
}: {
  role: ContactRole;
  contact: GovernanceContactRow | null;
  title: string;
  section: string;
  blurb: string;
  fields: string[];
  checkboxLabel: string;
}) {
  const router = useRouter();
  const [name, setName] = useState(contact?.name ?? "");
  const [designation, setDesignation] = useState(contact?.designation ?? "");
  const [email, setEmail] = useState(contact?.email ?? "");
  const [phone, setPhone] = useState(contact?.phone ?? "");
  const [address, setAddress] = useState(contact?.address ?? "");
  const [escalationEmail, setEscalationEmail] = useState(
    contact?.escalationEmail ?? "",
  );
  const [slaDays, setSlaDays] = useState(
    contact?.slaDays != null ? String(contact.slaDays) : "",
  );
  const [published, setPublished] = useState(contact?.published ?? false);
  const [busy, setBusy] = useState(false);

  const vals: Record<string, string> = {
    name,
    designation,
    email,
    phone,
    address,
    escalationEmail,
    slaDays,
  };
  const setters: Record<string, (v: string) => void> = {
    name: setName,
    designation: setDesignation,
    email: setEmail,
    phone: setPhone,
    address: setAddress,
    escalationEmail: setEscalationEmail,
    slaDays: setSlaDays,
  };

  async function save() {
    if (!name.trim() || !email.trim()) {
      toast.error("Name and email are required");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/governance/contact", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          role,
          name: name.trim(),
          designation: designation.trim() || null,
          email: email.trim(),
          phone: phone.trim() || null,
          address: address.trim() || null,
          escalationEmail:
            role === "grievance" ? escalationEmail.trim() || null : null,
          slaDays:
            role === "grievance" && slaDays.trim()
              ? parseInt(slaDays, 10)
              : null,
          published,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Failed");
      toast.success("Saved");
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  const designated = !!(contact?.name && contact?.email);
  const statusTone =
    role === "dpo"
      ? designated && contact?.published
        ? "ok"
        : "bad"
      : designated
        ? "ok"
        : "bad";
  const statusLabel =
    role === "dpo"
      ? designated && contact?.published
        ? "Published"
        : designated
          ? "Draft"
          : "Not set up"
      : designated
        ? "Set up"
        : "Not set up";

  return (
    <Card>
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-semibold">{title}</h2>
            <span className="text-text-tertiary text-xs">{section}</span>
          </div>
          <p className="text-muted-foreground mt-0.5 text-xs">{blurb}</p>
        </div>
        <StatusChip tone={statusTone}>{statusLabel}</StatusChip>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        {fields.map((f) => {
          if (f === "escalationEmail" || f === "slaDays") return null;
          return (
            <label key={f} className="flex flex-col gap-1 text-xs font-medium">
              {capitalize(f)}
              <input
                value={vals[f]}
                onChange={(e) => setters[f](e.target.value)}
                type={f === "email" ? "email" : "text"}
                className={cls}
              />
            </label>
          );
        })}
        {fields.includes("escalationEmail") && (
          <label className="flex flex-col gap-1 text-xs font-medium">
            Escalates to (email)
            <input
              type="email"
              value={vals.escalationEmail}
              onChange={(e) => setters.escalationEmail(e.target.value)}
              className={cls}
            />
          </label>
        )}
        {fields.includes("slaDays") && (
          <label className="flex flex-col gap-1 text-xs font-medium">
            Redressal SLA (days)
            <input
              type="number"
              min={0}
              max={365}
              value={vals.slaDays}
              onChange={(e) => setters.slaDays(e.target.value)}
              className={cls}
            />
          </label>
        )}
      </div>

      <label className="mt-3 flex items-center gap-2 text-xs font-medium">
        <input
          type="checkbox"
          checked={published}
          onChange={(e) => setPublished(e.target.checked)}
        />
        {checkboxLabel}
      </label>

      <div className="mt-4">
        <Button onClick={save} disabled={busy || !name.trim()}>
          {busy ? "…" : "Save"}
        </Button>
      </div>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Nominee tab                                                          */
/* ------------------------------------------------------------------ */

function NomineeTab({ nominees }: { nominees: NomineeRow[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [principalRef, setPrincipalRef] = useState("");
  const [principalName, setPrincipalName] = useState("");
  const [nomineeName, setNomineeName] = useState("");
  const [nomineeEmail, setNomineeEmail] = useState("");
  const [relationship, setRelationship] = useState("");
  const [busy, setBusy] = useState(false);

  async function add() {
    if (!principalRef.trim() || !nomineeName.trim()) return;
    setBusy(true);
    try {
      const res = await fetch("/api/governance/nominee", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          principalRef: principalRef.trim(),
          principalName: principalName.trim() || null,
          nomineeName: nomineeName.trim(),
          nomineeEmail: nomineeEmail.trim() || null,
          relationship: relationship.trim() || null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Failed");
      toast.success("Nominee recorded");
      setPrincipalRef("");
      setPrincipalName("");
      setNomineeName("");
      setNomineeEmail("");
      setRelationship("");
      setOpen(false);
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    if (!confirm("Remove this nomination?")) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/governance/nominee?id=${id}`, {
        method: "DELETE",
        credentials: "include",
        headers: { ...csrfHeaders() },
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Failed");
      }
      toast.success("Removed");
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-semibold">Nominee register</h2>
            <span className="text-text-tertiary text-xs">DPDP §14</span>
          </div>
          <p className="text-muted-foreground mt-0.5 text-xs">
            Data principals who have nominated someone to exercise their rights.
          </p>
        </div>
        <Button size="sm" onClick={() => setOpen((v) => !v)}>
          <Plus className="mr-1 h-4 w-4" /> Add nomination
        </Button>
      </div>

      {open && (
        <div className="border-border bg-surface-muted mb-3 grid gap-2 rounded-lg border p-3 sm:grid-cols-2">
          <NomineeField
            label="Data principal (email / id)"
            value={principalRef}
            onChange={setPrincipalRef}
          />
          <NomineeField
            label="Principal name"
            value={principalName}
            onChange={setPrincipalName}
          />
          <NomineeField
            label="Nominee name"
            value={nomineeName}
            onChange={setNomineeName}
          />
          <NomineeField
            label="Nominee email"
            type="email"
            value={nomineeEmail}
            onChange={setNomineeEmail}
          />
          <NomineeField
            label="Relationship"
            value={relationship}
            onChange={setRelationship}
          />
          <div className="flex items-end">
            <Button onClick={add} disabled={busy || !nomineeName.trim()}>
              {busy ? "…" : "Save nomination"}
            </Button>
          </div>
        </div>
      )}

      {nominees.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          No nominations recorded yet.
        </p>
      ) : (
        <div className="border-border overflow-x-auto rounded-lg border">
          <table className="w-full text-sm">
            <thead className="bg-surface text-text-tertiary text-left text-xs">
              <tr>
                <th className="px-3 py-2 font-medium">Data principal</th>
                <th className="px-3 py-2 font-medium">Nominee</th>
                <th className="px-3 py-2 font-medium">Relationship</th>
                <th className="px-3 py-2 font-medium">Recorded</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {nominees.map((n) => (
                <tr key={n.id} className="border-border border-t">
                  <td className="px-3 py-2">
                    {n.principalName || n.principalRef}
                  </td>
                  <td className="px-3 py-2">
                    {n.nomineeName}
                    {n.nomineeEmail ? (
                      <span className="text-text-tertiary">
                        {" "}
                        · {n.nomineeEmail}
                      </span>
                    ) : null}
                  </td>
                  <td className="text-muted-foreground px-3 py-2">
                    {n.relationship ?? "—"}
                  </td>
                  <td className="px-3 py-2 tabular-nums">{n.createdAt}</td>
                  <td className="px-3 py-2 text-right">
                    <button
                      onClick={() => remove(n.id)}
                      aria-label="Remove"
                      className="text-text-tertiary hover:text-danger"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

function NomineeField({
  label,
  value,
  onChange,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
}) {
  return (
    <label className="flex flex-col gap-1 text-xs font-medium">
      {label}
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={cls}
      />
    </label>
  );
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1).replace(/([A-Z])/g, " $1");
}
