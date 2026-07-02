"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Button, Input, StatusChip } from "@/components/ui";

type Consultant = {
  id: string;
  label: string;
  maxClients: number | null;
  activeClients: number;
};
type Product = { key: string; name: string };
type Engagement = {
  consultantUserId: string;
  clientOrgId: string;
  clientName: string;
};
type License = {
  consultantUserId: string;
  frameworkKey: string;
  seatsTotal: number;
  seatsUsed: number;
};

export function ConsultantLicensesManager({
  consultants,
  products,
  engagements,
  licenses,
  assigned,
}: {
  consultants: Consultant[];
  products: Product[];
  engagements: Engagement[];
  licenses: License[];
  assigned: string[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [consultantId, setConsultantId] = useState(consultants[0]?.id ?? "");
  const [issueFramework, setIssueFramework] = useState(products[0]?.key ?? "");
  const [issueSeats, setIssueSeats] = useState("10");
  const [capInput, setCapInput] = useState("");
  const [reassign, setReassign] = useState<Record<string, string>>({});

  const assignedSet = new Set(assigned);
  const productName = (k: string) =>
    products.find((p) => p.key === k)?.name ?? k;

  const selected = consultants.find((c) => c.id === consultantId);
  const myLicenses = licenses.filter(
    (l) => l.consultantUserId === consultantId,
  );
  const myClients = engagements.filter(
    (e) => e.consultantUserId === consultantId,
  );

  async function send(url: string, method: string, body: object, ok: string) {
    setBusy(true);
    try {
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Failed");
      toast.success(ok);
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  if (consultants.length === 0) {
    return (
      <p className="text-muted-foreground mt-6 text-sm">
        No consultants yet. Create a CONSULTANT user first.
      </p>
    );
  }

  return (
    <div className="mt-6 flex flex-col gap-6">
      <label className="text-text-tertiary flex flex-col gap-1 text-xs font-medium">
        Consultant
        <select
          value={consultantId}
          onChange={(e) => setConsultantId(e.target.value)}
          className="border-border bg-card max-w-md rounded-md border px-3 py-2 text-sm"
        >
          {consultants.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
      </label>

      {/* Client capacity */}
      {selected && (
        <div className="border-border rounded-card border p-4">
          <p className="font-semibold">Client capacity</p>
          <p className="text-muted-foreground mt-1 text-sm">
            Currently holds{" "}
            <span className="text-foreground font-semibold">
              {selected.activeClients}
            </span>{" "}
            of{" "}
            <span className="text-foreground font-semibold">
              {selected.maxClients ?? "∞"}
            </span>{" "}
            clients. Blank = unlimited.
          </p>
          <div className="mt-3 flex flex-wrap items-end gap-2">
            <label className="text-text-tertiary flex flex-col gap-1 text-xs">
              Max clients
              <Input
                type="number"
                min={0}
                value={capInput}
                placeholder={
                  selected.maxClients === null
                    ? "unlimited"
                    : String(selected.maxClients)
                }
                onChange={(e) => setCapInput(e.target.value)}
                className="w-32"
              />
            </label>
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() =>
                send(
                  "/api/admin/consultant-capacity",
                  "PATCH",
                  {
                    consultantUserId: consultantId,
                    maxClients:
                      capInput.trim() === "" ? null : Number(capInput),
                  },
                  "Capacity updated",
                ).then(() => setCapInput(""))
              }
            >
              Set limit
            </Button>
          </div>
        </div>
      )}

      {/* Issue / resize a license */}
      <div className="border-border rounded-card border p-4">
        <p className="font-semibold">Issue framework seats</p>
        <div className="mt-3 flex flex-wrap items-end gap-2">
          <label className="text-text-tertiary flex flex-col gap-1 text-xs">
            Framework
            <select
              value={issueFramework}
              onChange={(e) => setIssueFramework(e.target.value)}
              className="border-border bg-card rounded-md border px-3 py-2 text-sm"
            >
              {products.map((p) => (
                <option key={p.key} value={p.key}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <label className="text-text-tertiary flex flex-col gap-1 text-xs">
            Seats
            <Input
              type="number"
              value={issueSeats}
              onChange={(e) => setIssueSeats(e.target.value)}
              className="w-24"
            />
          </label>
          <Button
            disabled={busy || !consultantId || !issueFramework}
            onClick={() =>
              send(
                "/api/admin/consultant-licenses",
                "POST",
                {
                  consultantUserId: consultantId,
                  frameworkKey: issueFramework,
                  seatsTotal: Number(issueSeats) || 0,
                },
                "License issued",
              )
            }
          >
            Issue / update
          </Button>
        </div>

        {myLicenses.length > 0 && (
          <ul className="mt-4 flex flex-col gap-1.5">
            {myLicenses.map((l) => (
              <li
                key={l.frameworkKey}
                className="flex items-center gap-2 text-sm"
              >
                <span className="flex-1">{productName(l.frameworkKey)}</span>
                <StatusChip tone={l.seatsUsed < l.seatsTotal ? "ok" : "risk"}>
                  {l.seatsUsed}/{l.seatsTotal} seats used
                </StatusChip>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Assign frameworks to engaged client orgs */}
      <div className="border-border rounded-card border p-4">
        <p className="font-semibold">Assign to client organisations</p>
        {myClients.length === 0 ? (
          <p className="text-muted-foreground mt-2 text-sm">
            This consultant has no active engagements. Create one under
            Engagements first.
          </p>
        ) : myLicenses.length === 0 ? (
          <p className="text-muted-foreground mt-2 text-sm">
            Issue at least one framework license above first.
          </p>
        ) : (
          <div className="mt-3 flex flex-col gap-3">
            {myClients.map((client) => (
              <div
                key={client.clientOrgId}
                className="border-border rounded-md border p-3"
              >
                <p className="text-sm font-medium">{client.clientName}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {myLicenses.map((l) => {
                    const isAssigned = assignedSet.has(
                      `${client.clientOrgId}:${l.frameworkKey}`,
                    );
                    const seatsLeft = l.seatsTotal - l.seatsUsed;
                    return (
                      <Button
                        key={l.frameworkKey}
                        size="sm"
                        variant={isAssigned ? "secondary" : "primary"}
                        disabled={busy || (!isAssigned && seatsLeft <= 0)}
                        onClick={() =>
                          send(
                            "/api/consultant/assign",
                            isAssigned ? "DELETE" : "POST",
                            {
                              consultantUserId: consultantId,
                              clientOrgId: client.clientOrgId,
                              frameworkKey: l.frameworkKey,
                            },
                            isAssigned ? "Revoked" : "Assigned",
                          )
                        }
                      >
                        {isAssigned ? "✓ " : ""}
                        {productName(l.frameworkKey)}
                        {!isAssigned && seatsLeft <= 0 ? " (no seats)" : ""}
                      </Button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Reassign a client to another consultant */}
      <div className="border-border rounded-card border p-4">
        <p className="font-semibold">Reassign a client</p>
        <p className="text-muted-foreground mt-1 text-sm">
          Move a client to another consultant — the client&apos;s data is kept;
          framework seats migrate (released here, consumed there).
        </p>
        {myClients.length === 0 ? (
          <p className="text-muted-foreground mt-2 text-sm">
            This consultant has no clients to reassign.
          </p>
        ) : consultants.length < 2 ? (
          <p className="text-muted-foreground mt-2 text-sm">
            Add another consultant to reassign clients to.
          </p>
        ) : (
          <div className="mt-3 flex flex-col gap-2">
            {myClients.map((client) => (
              <div
                key={client.clientOrgId}
                className="border-border flex flex-wrap items-center gap-2 rounded-md border p-3"
              >
                <span className="flex-1 text-sm font-medium">
                  {client.clientName}
                </span>
                <select
                  value={reassign[client.clientOrgId] ?? ""}
                  onChange={(e) =>
                    setReassign((r) => ({
                      ...r,
                      [client.clientOrgId]: e.target.value,
                    }))
                  }
                  className="border-border bg-card rounded-md border px-3 py-2 text-sm"
                >
                  <option value="">Reassign to…</option>
                  {consultants
                    .filter((c) => c.id !== consultantId)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                </select>
                <Button
                  size="sm"
                  disabled={busy || !reassign[client.clientOrgId]}
                  onClick={() =>
                    send(
                      "/api/admin/reassign-client",
                      "POST",
                      {
                        clientOrgId: client.clientOrgId,
                        fromConsultantUserId: consultantId,
                        toConsultantUserId: reassign[client.clientOrgId],
                      },
                      "Client reassigned",
                    )
                  }
                >
                  Reassign
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
