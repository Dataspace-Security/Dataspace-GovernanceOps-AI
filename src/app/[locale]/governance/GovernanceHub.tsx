"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import {
  Plus,
  Trash2,
  Server,
  Building2,
  ArrowRight,
  FolderArchive,
  Link2,
  Paperclip,
} from "lucide-react";
import { Badge, Button, Card, Input } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { csrfHeaders } from "@/lib/csrf";

type Vendor = {
  id: string;
  name: string;
  type: string | null;
  processesPII: boolean;
  dpaSigned: boolean;
  securityAssessed: boolean;
  dataLocation: string | null;
  riskRating: string;
};
type SystemAsset = {
  id: string;
  name: string;
  owner: string | null;
  dataTypes: string[];
  criticality: string;
  hostingType: string | null;
};
type AssessmentRef = { id: string; name: string; readiness: number };
type EvidenceRef = {
  id: string;
  label: string;
  kind: string;
  status: string;
  control: string;
};

const EV_STATUS_VARIANT = {
  verified: "success",
  rejected: "danger",
  uploaded: "default",
  pending: "neutral",
} as const;

const RISK_VARIANT = {
  high: "danger",
  med: "warning",
  low: "success",
} as const;
const CRIT_VARIANT = {
  critical: "danger",
  high: "warning",
  med: "default",
  low: "neutral",
} as const;

export function GovernanceHub({
  initialVendors,
  initialSystems,
  assessments,
  evidence,
}: {
  initialVendors: Vendor[];
  initialSystems: SystemAsset[];
  assessments: AssessmentRef[];
  evidence: EvidenceRef[];
}) {
  const [vendors, setVendors] = useState(initialVendors);
  const [systems, setSystems] = useState(initialSystems);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<
    "overview" | "vendors" | "systems" | "evidence"
  >("overview");

  // Vendor form
  const [vName, setVName] = useState("");
  const [vType, setVType] = useState("");
  const [vPII, setVPII] = useState(true);
  const [vDPA, setVDPA] = useState(false);
  const [vSec, setVSec] = useState(false);
  const [vLoc, setVLoc] = useState("India");

  // System form
  const [sName, setSName] = useState("");
  const [sOwner, setSOwner] = useState("");
  const [sData, setSData] = useState("");
  const [sCrit, setSCrit] = useState("med");
  const [sHost, setSHost] = useState("");

  async function addVendor() {
    if (!vName.trim()) return;
    setBusy(true);
    try {
      const res = await fetch("/api/compliance/vendors", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          name: vName,
          type: vType || undefined,
          processesPII: vPII,
          dpaSigned: vDPA,
          securityAssessed: vSec,
          dataLocation: vLoc || undefined,
        }),
      });
      if (!res.ok) throw new Error();
      const { vendor } = await res.json();
      setVendors((v) =>
        [...v, vendor].sort((a, b) => a.name.localeCompare(b.name)),
      );
      setVName("");
      setVType("");
      toast.success("Vendor added");
    } catch {
      toast.error("Could not add vendor");
    } finally {
      setBusy(false);
    }
  }

  async function delVendor(id: string) {
    setVendors((v) => v.filter((x) => x.id !== id));
    await fetch(`/api/compliance/vendors/${id}`, {
      method: "DELETE",
      credentials: "include",
      headers: csrfHeaders(),
    });
  }

  async function addSystem() {
    if (!sName.trim()) return;
    setBusy(true);
    try {
      const res = await fetch("/api/compliance/systems", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          name: sName,
          owner: sOwner || undefined,
          dataTypes: sData
            ? sData
                .split(",")
                .map((x) => x.trim())
                .filter(Boolean)
            : [],
          criticality: sCrit,
          hostingType: sHost || undefined,
        }),
      });
      if (!res.ok) throw new Error();
      const { system } = await res.json();
      setSystems((s) =>
        [...s, system].sort((a, b) => a.name.localeCompare(b.name)),
      );
      setSName("");
      setSOwner("");
      setSData("");
      setSHost("");
      toast.success("System added");
    } catch {
      toast.error("Could not add system");
    } finally {
      setBusy(false);
    }
  }

  async function delSystem(id: string) {
    setSystems((s) => s.filter((x) => x.id !== id));
    await fetch(`/api/compliance/systems/${id}`, {
      method: "DELETE",
      credentials: "include",
      headers: csrfHeaders(),
    });
  }

  const TABS = [
    { id: "overview", label: "Overview" },
    { id: "vendors", label: "Vendors" },
    { id: "systems", label: "Systems" },
    { id: "evidence", label: "Evidence" },
  ] as const;

  return (
    <div>
      <div
        role="tablist"
        className="border-border mt-8 flex flex-wrap gap-1 border-b"
      >
        {TABS.map((tb) => (
          <button
            key={tb.id}
            role="tab"
            aria-selected={tab === tb.id}
            onClick={() => setTab(tb.id)}
            className={cn(
              "-mb-px border-b-2 px-3.5 py-2 text-sm font-semibold transition",
              tab === tb.id
                ? "border-primary text-primary"
                : "text-muted-foreground hover:text-foreground border-transparent",
            )}
          >
            {tb.label}
          </button>
        ))}
      </div>

      <div className="mt-6 space-y-10">
        {/* Per-assessment governance entry points */}
        {tab === "overview" && assessments.length > 0 && (
          <section>
            <h2 className="mb-3 text-lg font-bold">Assessment governance</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {assessments.map((a) => (
                <Link key={a.id} href={`/compliance/${a.id}/governance`}>
                  <Card hover className="flex items-center justify-between">
                    <div>
                      <p className="font-semibold">{a.name}</p>
                      <p className="text-muted-foreground text-sm">
                        RoPA · data flow · maturity · heat map
                      </p>
                    </div>
                    <ArrowRight className="text-muted-foreground h-4 w-4" />
                  </Card>
                </Link>
              ))}
            </div>
          </section>
        )}

        {tab === "vendors" && (
          <section>
            <h2 className="mb-3 flex items-center gap-2 text-lg font-bold">
              <Building2 className="h-5 w-5" /> Vendor risk register
            </h2>
            <Card padded={false} className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-muted-foreground bg-surface-muted text-left text-xs uppercase">
                  <tr>
                    <th className="px-4 py-2">Vendor</th>
                    <th className="px-2 py-2">Type</th>
                    <th className="px-2 py-2">PII</th>
                    <th className="px-2 py-2">DPA</th>
                    <th className="px-2 py-2">Sec.</th>
                    <th className="px-2 py-2">Location</th>
                    <th className="px-2 py-2">Risk</th>
                    <th className="px-4 py-2" />
                  </tr>
                </thead>
                <tbody>
                  {vendors.map((v) => (
                    <tr key={v.id} className="border-border border-t">
                      <td className="px-4 py-2.5 font-medium">{v.name}</td>
                      <td className="text-muted-foreground px-2 py-2.5">
                        {v.type ?? "—"}
                      </td>
                      <td className="px-2 py-2.5">
                        {v.processesPII ? "Yes" : "No"}
                      </td>
                      <td className="px-2 py-2.5">
                        {v.dpaSigned ? "Yes" : "No"}
                      </td>
                      <td className="px-2 py-2.5">
                        {v.securityAssessed ? "Yes" : "No"}
                      </td>
                      <td className="text-muted-foreground px-2 py-2.5">
                        {v.dataLocation ?? "—"}
                      </td>
                      <td className="px-2 py-2.5">
                        <Badge
                          variant={
                            RISK_VARIANT[
                              v.riskRating as keyof typeof RISK_VARIANT
                            ]
                          }
                        >
                          {v.riskRating.toUpperCase()}
                        </Badge>
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          onClick={() => delVendor(v.id)}
                          aria-label="Remove vendor"
                          className="text-muted-foreground hover:text-danger"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {vendors.length === 0 && (
                    <tr>
                      <td
                        colSpan={8}
                        className="text-muted-foreground px-4 py-4 text-sm"
                      >
                        No vendors yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
              <div className="border-border flex flex-wrap items-end gap-2 border-t p-3">
                <Input
                  placeholder="Vendor name"
                  value={vName}
                  onChange={(e) => setVName(e.target.value)}
                  className="w-40"
                />
                <Input
                  placeholder="Type (cloud…)"
                  value={vType}
                  onChange={(e) => setVType(e.target.value)}
                  className="w-32"
                />
                <CheckPill label="PII" on={vPII} set={setVPII} />
                <CheckPill label="DPA" on={vDPA} set={setVDPA} />
                <CheckPill label="Security" on={vSec} set={setVSec} />
                <Input
                  placeholder="Location"
                  value={vLoc}
                  onChange={(e) => setVLoc(e.target.value)}
                  className="w-28"
                />
                <Button size="sm" onClick={addVendor} disabled={busy}>
                  <Plus className="h-4 w-4" /> Add
                </Button>
              </div>
            </Card>
          </section>
        )}

        {tab === "systems" && (
          <section>
            <h2 className="mb-3 flex items-center gap-2 text-lg font-bold">
              <Server className="h-5 w-5" /> Asset & system inventory
            </h2>
            <Card padded={false} className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-muted-foreground bg-surface-muted text-left text-xs uppercase">
                  <tr>
                    <th className="px-4 py-2">System</th>
                    <th className="px-2 py-2">Owner</th>
                    <th className="px-2 py-2">Data types</th>
                    <th className="px-2 py-2">Criticality</th>
                    <th className="px-2 py-2">Hosting</th>
                    <th className="px-4 py-2" />
                  </tr>
                </thead>
                <tbody>
                  {systems.map((s) => (
                    <tr key={s.id} className="border-border border-t">
                      <td className="px-4 py-2.5 font-medium">{s.name}</td>
                      <td className="text-muted-foreground px-2 py-2.5">
                        {s.owner ?? "—"}
                      </td>
                      <td className="text-muted-foreground px-2 py-2.5">
                        {s.dataTypes.join(", ") || "—"}
                      </td>
                      <td className="px-2 py-2.5">
                        <Badge
                          variant={
                            CRIT_VARIANT[
                              s.criticality as keyof typeof CRIT_VARIANT
                            ]
                          }
                        >
                          {s.criticality}
                        </Badge>
                      </td>
                      <td className="text-muted-foreground px-2 py-2.5">
                        {s.hostingType ?? "—"}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          onClick={() => delSystem(s.id)}
                          aria-label="Remove system"
                          className="text-muted-foreground hover:text-danger"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {systems.length === 0 && (
                    <tr>
                      <td
                        colSpan={6}
                        className="text-muted-foreground px-4 py-4 text-sm"
                      >
                        No systems yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
              <div className="border-border flex flex-wrap items-end gap-2 border-t p-3">
                <Input
                  placeholder="System name"
                  value={sName}
                  onChange={(e) => setSName(e.target.value)}
                  className="w-40"
                />
                <Input
                  placeholder="Owner"
                  value={sOwner}
                  onChange={(e) => setSOwner(e.target.value)}
                  className="w-28"
                />
                <Input
                  placeholder="Data types (comma)"
                  value={sData}
                  onChange={(e) => setSData(e.target.value)}
                  className="w-44"
                />
                <select
                  value={sCrit}
                  onChange={(e) => setSCrit(e.target.value)}
                  className="border-border bg-card rounded-btn h-9 border px-2 text-sm"
                >
                  {["low", "med", "high", "critical"].map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <Input
                  placeholder="Hosting"
                  value={sHost}
                  onChange={(e) => setSHost(e.target.value)}
                  className="w-28"
                />
                <Button size="sm" onClick={addSystem} disabled={busy}>
                  <Plus className="h-4 w-4" /> Add
                </Button>
              </div>
            </Card>
          </section>
        )}

        {tab === "evidence" && (
          <section>
            <h2 className="mb-3 flex items-center gap-2 text-lg font-bold">
              <FolderArchive className="h-5 w-5" /> Evidence library
            </h2>
            <Card padded={false} className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-muted-foreground bg-surface-muted text-left text-xs uppercase">
                  <tr>
                    <th className="px-4 py-2">Evidence</th>
                    <th className="px-2 py-2">Control</th>
                    <th className="px-2 py-2">Type</th>
                    <th className="px-4 py-2">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {evidence.map((e) => (
                    <tr key={e.id} className="border-border border-t">
                      <td className="px-4 py-2.5">
                        <span className="inline-flex items-center gap-1.5">
                          {e.kind === "link" ? (
                            <Link2 className="h-3.5 w-3.5" />
                          ) : (
                            <Paperclip className="h-3.5 w-3.5" />
                          )}
                          <span className="max-w-[16rem] truncate">
                            {e.label}
                          </span>
                        </span>
                      </td>
                      <td className="text-muted-foreground px-2 py-2.5">
                        {e.control}
                      </td>
                      <td className="text-muted-foreground px-2 py-2.5">
                        {e.kind}
                      </td>
                      <td className="px-4 py-2.5">
                        <Badge
                          variant={
                            EV_STATUS_VARIANT[
                              e.status as keyof typeof EV_STATUS_VARIANT
                            ]
                          }
                        >
                          {e.status}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                  {evidence.length === 0 && (
                    <tr>
                      <td
                        colSpan={4}
                        className="text-muted-foreground px-4 py-4 text-sm"
                      >
                        No evidence yet — attach evidence from an assessment
                        checklist.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </Card>
          </section>
        )}
      </div>
    </div>
  );
}

function CheckPill({
  label,
  on,
  set,
}: {
  label: string;
  on: boolean;
  set: (v: boolean) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => set(!on)}
      className={cn(
        "rounded-full border px-3 py-1.5 text-xs font-semibold transition",
        on
          ? "border-primary bg-primary text-primary-foreground"
          : "border-border",
      )}
    >
      {label}
    </button>
  );
}
