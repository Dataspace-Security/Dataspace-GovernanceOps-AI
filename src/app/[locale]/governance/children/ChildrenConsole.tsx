"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Plus, Check, ShieldCheck } from "lucide-react";
import { Card, Button, StatusChip } from "@/components/ui";
import { csrfHeaders } from "@/lib/csrf";
import type {
  ChildrenConfigRow,
  GuardianConsentRow,
} from "@/lib/governance/children-queries";
import type {
  ChildrenReadiness,
  GuardianConsentTally,
  GuardianVerifyMethod,
} from "@/lib/governance/children";

const METHODS: { value: GuardianVerifyMethod; label: string }[] = [
  { value: "self_declared", label: "Guardian self-declaration (basic)" },
  { value: "id_document", label: "Government ID check (strong)" },
  { value: "digital_locker", label: "DigiLocker / authorised token (strong)" },
  { value: "payment_card", label: "Payment-instrument check (strong)" },
  { value: "other", label: "Other" },
];
const METHOD_LABEL = Object.fromEntries(METHODS.map((m) => [m.value, m.label]));

const cls =
  "border-border focus:ring-primary/30 w-full rounded-md border px-2 py-1.5 text-sm focus:ring-2 focus:outline-none";

const STATUS_TONE = {
  pending: "risk",
  verified: "ok",
  withdrawn: "idle",
} as const;

function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-2 text-sm">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 h-4 w-4"
      />
      <span>{label}</span>
    </label>
  );
}

export function ChildrenConsole({
  config,
  consents,
  readiness,
  tally,
}: {
  config: ChildrenConfigRow | null;
  consents: GuardianConsentRow[];
  readiness: ChildrenReadiness;
  tally: GuardianConsentTally;
}) {
  return (
    <div className="mt-6 flex flex-col gap-4">
      <ReadinessBanner readiness={readiness} />
      <ConfigCard config={config} />
      <GuardianRegister consents={consents} tally={tally} />
    </div>
  );
}

function ReadinessBanner({ readiness }: { readiness: ChildrenReadiness }) {
  return (
    <Card>
      <div className="flex items-center justify-between gap-2">
        <p className="text-muted-foreground text-xs font-bold tracking-wide uppercase">
          §9 readiness
        </p>
        <StatusChip tone={readiness.configured ? "ok" : "risk"}>
          {readiness.configured
            ? "All §9 safeguards in place"
            : `${readiness.missing.length} to address`}
        </StatusChip>
      </div>
      {readiness.missing.length > 0 && (
        <ul className="text-muted-foreground mt-3 space-y-1 text-sm">
          {readiness.missing.map((m) => (
            <li key={m} className="flex items-start gap-2">
              <span className="text-danger mt-0.5">•</span>
              {m}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function ConfigCard({ config }: { config: ChildrenConfigRow | null }) {
  const router = useRouter();
  const [method, setMethod] = useState<GuardianVerifyMethod>(
    config?.ageVerificationMethod ?? "self_declared",
  );
  const [tracking, setTracking] = useState(config?.trackingRestricted ?? false);
  const [ads, setAds] = useState(config?.targetedAdsRestricted ?? false);
  const [detriment, setDetriment] = useState(
    config?.detrimentAssessed ?? false,
  );
  const [notes, setNotes] = useState(config?.notes ?? "");
  const [publicEnabled, setPublicEnabled] = useState(
    config?.publicEnabled ?? false,
  );
  const [token, setToken] = useState(config?.publicToken ?? null);
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    try {
      const res = await fetch("/api/governance/children", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          ageVerificationMethod: method,
          trackingRestricted: tracking,
          targetedAdsRestricted: ads,
          detrimentAssessed: detriment,
          notes,
          publicEnabled,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Failed");
      setToken(data.publicToken ?? null);
      toast.success("Saved");
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  const link =
    publicEnabled && token && typeof window !== "undefined"
      ? `${window.location.origin}/children/${token}`
      : null;

  return (
    <Card>
      <p className="text-muted-foreground mb-3 text-xs font-bold tracking-wide uppercase">
        §9 safeguards & age verification
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm">
          <span className="text-muted-foreground mb-1 block text-xs">
            Age-verification method (§9(1))
          </span>
          <select
            value={method}
            onChange={(e) => setMethod(e.target.value as GuardianVerifyMethod)}
            className={cls}
          >
            {METHODS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </label>
        <div className="flex flex-col gap-2 pt-5">
          <Toggle
            checked={detriment}
            onChange={setDetriment}
            label="We have assessed that processing is not detrimental to children (§9(2))"
          />
          <Toggle
            checked={tracking}
            onChange={setTracking}
            label="No behavioural monitoring / tracking of children (§9(3))"
          />
          <Toggle
            checked={ads}
            onChange={setAds}
            label="No targeted advertising directed at children (§9(3))"
          />
        </div>
      </div>
      <textarea
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        rows={2}
        placeholder="Notes (how verifiable consent is obtained, exemptions relied on, etc.)"
        className={`${cls} mt-3`}
      />
      <div className="border-border mt-4 border-t pt-3">
        <Toggle
          checked={publicEnabled}
          onChange={setPublicEnabled}
          label="Publish a public age-gate page that captures verifiable guardian consent"
        />
        {link && (
          <div className="mt-2 flex items-center gap-2">
            <input
              readOnly
              value={link}
              className={`${cls} font-mono text-xs`}
            />
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                navigator.clipboard?.writeText(link);
                toast.success("Link copied");
              }}
            >
              Copy
            </Button>
          </div>
        )}
      </div>
      <div className="mt-4">
        <Button disabled={busy} onClick={save}>
          <Check className="mr-1.5 h-4 w-4" />
          Save §9 configuration
        </Button>
      </div>
    </Card>
  );
}

function GuardianRegister({
  consents,
  tally,
}: {
  consents: GuardianConsentRow[];
  tally: GuardianConsentTally;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    childRef: "",
    childName: "",
    guardianName: "",
    guardianEmail: "",
    relationship: "",
    purpose: "",
    method: "self_declared" as GuardianVerifyMethod,
  });

  async function add() {
    if (!form.childRef.trim()) {
      toast.error("Child reference is required");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/governance/children/guardian", {
        method: "POST",
        credentials: "include",
        headers: { ...csrfHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Failed");
      toast.success("Consent record added");
      setOpen(false);
      setForm({
        childRef: "",
        childName: "",
        guardianName: "",
        guardianEmail: "",
        relationship: "",
        purpose: "",
        method: "self_declared",
      });
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function setStatus(id: string, status: string) {
    setBusy(true);
    try {
      const res = await fetch(`/api/governance/children/guardian?id=${id}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error("Failed");
      toast.success("Updated");
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    if (!confirm("Delete this consent record?")) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/governance/children/guardian?id=${id}`, {
        method: "DELETE",
        credentials: "include",
        headers: csrfHeaders(),
      });
      if (!res.ok) throw new Error("Failed");
      toast.success("Deleted");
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
        <div className="flex items-center gap-2">
          <ShieldCheck className="text-primary h-4 w-4" />
          <p className="text-muted-foreground text-xs font-bold tracking-wide uppercase">
            Guardian-consent register · {tally.verified} verified /{" "}
            {tally.total}
          </p>
        </div>
        <Button size="sm" variant="secondary" onClick={() => setOpen(!open)}>
          <Plus className="mr-1.5 h-4 w-4" />
          Add record
        </Button>
      </div>

      {open && (
        <div className="border-border mb-4 grid gap-2 rounded-lg border p-3 sm:grid-cols-2">
          <input
            placeholder="Child reference (pseudonymous) *"
            value={form.childRef}
            onChange={(e) => setForm({ ...form, childRef: e.target.value })}
            className={cls}
          />
          <input
            placeholder="Child name (optional)"
            value={form.childName}
            onChange={(e) => setForm({ ...form, childName: e.target.value })}
            className={cls}
          />
          <input
            placeholder="Guardian name"
            value={form.guardianName}
            onChange={(e) => setForm({ ...form, guardianName: e.target.value })}
            className={cls}
          />
          <input
            placeholder="Guardian email"
            value={form.guardianEmail}
            onChange={(e) =>
              setForm({ ...form, guardianEmail: e.target.value })
            }
            className={cls}
          />
          <input
            placeholder="Relationship (parent/guardian)"
            value={form.relationship}
            onChange={(e) => setForm({ ...form, relationship: e.target.value })}
            className={cls}
          />
          <select
            value={form.method}
            onChange={(e) =>
              setForm({
                ...form,
                method: e.target.value as GuardianVerifyMethod,
              })
            }
            className={cls}
          >
            {METHODS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
          <input
            placeholder="Purpose (optional)"
            value={form.purpose}
            onChange={(e) => setForm({ ...form, purpose: e.target.value })}
            className={`${cls} sm:col-span-2`}
          />
          <div className="sm:col-span-2">
            <Button disabled={busy} onClick={add}>
              Save record
            </Button>
          </div>
        </div>
      )}

      {consents.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          No guardian-consent records yet. Add one above, or enable the public
          age-gate so guardians can submit consent themselves.
        </p>
      ) : (
        <div className="border-border overflow-x-auto rounded-lg border">
          <table className="w-full text-sm">
            <thead className="bg-surface text-text-tertiary text-left text-xs">
              <tr>
                <th className="px-3 py-2 font-medium">Child</th>
                <th className="px-3 py-2 font-medium">Guardian</th>
                <th className="px-3 py-2 font-medium">Method</th>
                <th className="px-3 py-2 font-medium">Status</th>
                <th className="px-3 py-2 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody>
              {consents.map((c) => (
                <tr key={c.id} className="border-border border-t">
                  <td className="px-3 py-2">
                    <div className="font-medium">
                      {c.childName || c.childRef}
                    </div>
                    <div className="text-text-tertiary text-xs">
                      {c.source === "public" ? "Public age-gate" : "Portal"} ·{" "}
                      {c.createdAt}
                    </div>
                  </td>
                  <td className="text-muted-foreground px-3 py-2 text-xs">
                    {c.guardianName || "—"}
                    {c.relationship ? ` (${c.relationship})` : ""}
                  </td>
                  <td className="text-muted-foreground px-3 py-2 text-xs">
                    {METHOD_LABEL[c.method] ?? c.method}
                  </td>
                  <td className="px-3 py-2">
                    <StatusChip tone={STATUS_TONE[c.status]}>
                      {c.status}
                    </StatusChip>
                  </td>
                  <td className="px-3 py-2 text-right">
                    <div className="inline-flex gap-1.5">
                      {c.status !== "verified" && (
                        <button
                          disabled={busy}
                          onClick={() => setStatus(c.id, "verified")}
                          className="text-success text-xs hover:underline"
                        >
                          Verify
                        </button>
                      )}
                      {c.status !== "withdrawn" && (
                        <button
                          disabled={busy}
                          onClick={() => setStatus(c.id, "withdrawn")}
                          className="text-warning text-xs hover:underline"
                        >
                          Withdraw
                        </button>
                      )}
                      <button
                        disabled={busy}
                        onClick={() => remove(c.id)}
                        className="text-text-tertiary hover:text-danger text-xs"
                      >
                        Delete
                      </button>
                    </div>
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
