"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Plus, Trash2 } from "lucide-react";
import { Button, Card, StatusChip } from "@/components/ui";
import { csrfHeaders } from "@/lib/csrf";
import type {
  GovernanceContactRow,
  NomineeRow,
} from "@/lib/governance/contacts-queries";
import type { ContactRole } from "@/lib/governance/contacts";

const cls =
  "border-border focus:ring-primary/30 w-full rounded-md border px-2 py-1.5 text-sm focus:ring-2 focus:outline-none";

const ROLE_META: Record<
  ContactRole,
  { title: string; section: string; blurb: string }
> = {
  dpo: {
    title: "Data Protection Officer / contact",
    section: "DPDP §8",
    blurb:
      "The published point of contact who answers data principals' questions. Mark as published once it's on your notice / Trust Center.",
  },
  grievance: {
    title: "Grievance officer",
    section: "DPDP §13",
    blurb:
      "The officer who handles grievances, with an escalation path and a redressal SLA.",
  },
};

export function ContactsConsole({
  contacts,
  nominees,
}: {
  contacts: GovernanceContactRow[];
  nominees: NomineeRow[];
}) {
  return (
    <div className="mt-6 grid gap-4">
      <div className="grid gap-4 lg:grid-cols-2">
        <ContactCard
          role="dpo"
          contact={contacts.find((c) => c.role === "dpo") ?? null}
        />
        <ContactCard
          role="grievance"
          contact={contacts.find((c) => c.role === "grievance") ?? null}
        />
      </div>
      <NomineeRegister nominees={nominees} />
    </div>
  );
}

function ContactCard({
  role,
  contact,
}: {
  role: ContactRole;
  contact: GovernanceContactRow | null;
}) {
  const router = useRouter();
  const meta = ROLE_META[role];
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
  return (
    <Card>
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-semibold">{meta.title}</h2>
            <span className="text-text-tertiary text-xs">{meta.section}</span>
          </div>
          <p className="text-muted-foreground mt-0.5 text-xs">{meta.blurb}</p>
        </div>
        <StatusChip
          tone={
            role === "dpo"
              ? designated && contact?.published
                ? "ok"
                : "bad"
              : designated
                ? "ok"
                : "bad"
          }
        >
          {role === "dpo"
            ? designated && contact?.published
              ? "Published"
              : designated
                ? "Draft"
                : "Not set up"
            : designated
              ? "Set up"
              : "Not set up"}
        </StatusChip>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-xs font-medium">
          Name
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={cls}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium">
          Designation
          <input
            value={designation}
            onChange={(e) => setDesignation(e.target.value)}
            className={cls}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium">
          Email
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={cls}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium">
          Phone
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className={cls}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium sm:col-span-2">
          Address
          <input
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className={cls}
          />
        </label>
        {role === "grievance" && (
          <>
            <label className="flex flex-col gap-1 text-xs font-medium">
              Escalates to (email)
              <input
                type="email"
                value={escalationEmail}
                onChange={(e) => setEscalationEmail(e.target.value)}
                className={cls}
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium">
              Redressal SLA (days)
              <input
                type="number"
                min={0}
                max={365}
                value={slaDays}
                onChange={(e) => setSlaDays(e.target.value)}
                className={cls}
              />
            </label>
          </>
        )}
      </div>

      <label className="mt-3 flex items-center gap-2 text-xs font-medium">
        <input
          type="checkbox"
          checked={published}
          onChange={(e) => setPublished(e.target.checked)}
        />
        {role === "dpo"
          ? "Published to data principals (notice / Trust Center)"
          : "Published"}
      </label>

      <div className="mt-4">
        <Button onClick={save} disabled={busy || !name.trim()}>
          {busy ? "…" : "Save"}
        </Button>
      </div>
    </Card>
  );
}

function NomineeRegister({ nominees }: { nominees: NomineeRow[] }) {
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
        headers: { "Content-Type": "application/json" },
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
    try {
      const res = await fetch(`/api/governance/nominee?id=${id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed");
      toast.success("Removed");
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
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
          <label className="flex flex-col gap-1 text-xs font-medium">
            Data principal (email / id)
            <input
              value={principalRef}
              onChange={(e) => setPrincipalRef(e.target.value)}
              className={cls}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium">
            Principal name
            <input
              value={principalName}
              onChange={(e) => setPrincipalName(e.target.value)}
              className={cls}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium">
            Nominee name
            <input
              value={nomineeName}
              onChange={(e) => setNomineeName(e.target.value)}
              className={cls}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium">
            Nominee email
            <input
              value={nomineeEmail}
              onChange={(e) => setNomineeEmail(e.target.value)}
              className={cls}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium">
            Relationship
            <input
              value={relationship}
              onChange={(e) => setRelationship(e.target.value)}
              className={cls}
            />
          </label>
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
                <th className="px-3 py-2"></th>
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
