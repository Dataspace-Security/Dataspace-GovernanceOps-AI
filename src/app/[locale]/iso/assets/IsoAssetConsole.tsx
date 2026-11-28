"use client";

import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { Button, Input, TableCard } from "@/components/ui";
import { Drawer } from "@/components/Drawer";
import {
  ISO_ASSET_TYPES,
  ISO_ASSET_CLASSIFICATIONS,
  assetTypeLabel,
} from "@/lib/iso/assets";
import { csrfHeaders } from "@/lib/csrf";
import { Plus, Trash2 } from "lucide-react";

type Asset = {
  id: string;
  name: string;
  assetType: string;
  description: string | null;
  ownerRole: string | null;
  classification: string;
  location: string | null;
  controlCodes: string[];
  status: string;
};

const CLASS_BADGE: Record<string, string> = {
  public: "bg-surface-muted text-muted-foreground",
  internal: "bg-surface-muted text-muted-foreground",
  confidential: "bg-warning-bg text-warning",
  restricted: "bg-danger-bg text-danger",
};

export function IsoAssetConsole({ assets }: { assets: Asset[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [assetType, setAssetType] = useState<string>("information");
  const [classification, setClassification] = useState<string>("internal");
  const [ownerRole, setOwnerRole] = useState("");
  const [location, setLocation] = useState("");
  const [controlCodes, setControlCodes] = useState("");
  const [description, setDescription] = useState("");

  async function create() {
    if (!name.trim()) {
      setError("An asset name is required.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/iso/assets", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          name,
          assetType,
          classification,
          ownerRole: ownerRole || null,
          location: location || null,
          description: description || null,
          controlCodes: controlCodes
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
        }),
      });
      if (!res.ok) {
        const b = await res.json().catch(() => null);
        setError(b?.error ?? "Could not add the asset.");
        return;
      }
      setName("");
      setAssetType("information");
      setClassification("internal");
      setOwnerRole("");
      setLocation("");
      setControlCodes("");
      setDescription("");
      setOpen(false);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Network error.");
    } finally {
      setBusy(false);
    }
  }

  async function patch(id: string, data: Record<string, unknown>) {
    setBusy(true);
    try {
      const res = await fetch(`/api/iso/assets/${id}`, {
        method: "PATCH",
        headers: { ...csrfHeaders(), "content-type": "application/json" },
        body: JSON.stringify(data),
      });
      if (res.ok) router.refresh();
    } catch (e) {
      console.error(e);
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    setBusy(true);
    try {
      const res = await fetch(`/api/iso/assets/${id}`, {
        method: "DELETE",
        headers: { ...csrfHeaders() },
      });
      if (res.ok) router.refresh();
    } catch (e) {
      console.error(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="mb-3 flex justify-end">
        <Button
          size="sm"
          onClick={() => {
            setError(null);
            setOpen(true);
          }}
        >
          <Plus className="mr-1 h-4 w-4" /> Add asset
        </Button>
      </div>

      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        ariaLabel="Add asset"
        title="Add asset"
        subtitle="Annex A 5.9 — an information or associated asset, its owner & classification"
        footer={
          <>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setOpen(false)}
              disabled={busy}
            >
              Cancel
            </Button>
            <Button size="sm" onClick={create} disabled={busy}>
              {busy ? "Saving…" : "Add asset"}
            </Button>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-medium sm:col-span-2">
            Asset
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Customer database"
              className="mt-1"
            />
          </label>
          <label className="text-sm font-medium">
            Type
            <select
              value={assetType}
              onChange={(e) => setAssetType(e.target.value)}
              className="border-border bg-card rounded-btn mt-1 block w-full border px-2 py-2 text-sm capitalize"
            >
              {ISO_ASSET_TYPES.map((t) => (
                <option key={t} value={t}>
                  {assetTypeLabel(t)}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium">
            Classification
            <select
              value={classification}
              onChange={(e) => setClassification(e.target.value)}
              className="border-border bg-card rounded-btn mt-1 block w-full border px-2 py-2 text-sm capitalize"
            >
              {ISO_ASSET_CLASSIFICATIONS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium">
            Owner (role)
            <Input
              value={ownerRole}
              onChange={(e) => setOwnerRole(e.target.value)}
              placeholder="e.g. Head of Engineering"
              className="mt-1"
            />
          </label>
          <label className="text-sm font-medium">
            Location / host
            <Input
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g. AWS ap-south-1"
              className="mt-1"
            />
          </label>
          <label className="text-sm font-medium sm:col-span-2">
            Annex A controls (comma-separated)
            <Input
              value={controlCodes}
              onChange={(e) => setControlCodes(e.target.value)}
              placeholder="A.8.12, A.5.9"
              className="mt-1"
            />
          </label>
          <label className="text-sm font-medium sm:col-span-2">
            Description (optional)
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              placeholder="What the asset is and why it matters"
              className="border-border bg-card rounded-btn mt-1 w-full border px-3 py-2 text-sm"
            />
          </label>
        </div>
        {error && <p className="text-danger mt-2 text-sm">{error}</p>}
      </Drawer>

      {assets.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          No assets recorded yet. Build the inventory of information and
          associated assets your ISMS protects (Annex A 5.9).
        </p>
      ) : (
        <TableCard>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-surface-muted/60 border-border text-text-tertiary border-b text-left text-[11px] tracking-wide uppercase">
                <tr>
                  <th className="px-4 py-3 font-semibold">Asset</th>
                  <th className="px-4 py-3 font-semibold">Type</th>
                  <th className="px-4 py-3 font-semibold">Classification</th>
                  <th className="px-4 py-3 font-semibold">Owner</th>
                  <th className="px-4 py-3 font-semibold">Location</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-border divide-y">
                {assets.map((asset) => (
                  <tr
                    key={asset.id}
                    className="hover:bg-surface-muted/60 transition"
                  >
                    <td className="px-4 py-3">
                      <p className="font-medium">{asset.name}</p>
                      {asset.controlCodes.length > 0 && (
                        <p className="text-muted-foreground font-mono text-xs">
                          {asset.controlCodes.join(", ")}
                        </p>
                      )}
                    </td>
                    <td className="text-muted-foreground px-4 py-3 capitalize">
                      {assetTypeLabel(asset.assetType)}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={asset.classification}
                        disabled={busy}
                        aria-label="Classification"
                        onChange={(e) =>
                          patch(asset.id, { classification: e.target.value })
                        }
                        className={`rounded-full border-0 px-2 py-1 text-xs font-medium capitalize ${
                          CLASS_BADGE[asset.classification] ??
                          "bg-surface-muted text-muted-foreground"
                        }`}
                      >
                        {ISO_ASSET_CLASSIFICATIONS.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <Input
                        defaultValue={asset.ownerRole ?? ""}
                        aria-label="Owner"
                        placeholder="—"
                        disabled={busy}
                        onBlur={(e) => {
                          const v = e.target.value.trim();
                          if (v !== (asset.ownerRole ?? "")) {
                            patch(asset.id, { ownerRole: v || null });
                          }
                        }}
                        className="w-40"
                      />
                    </td>
                    <td className="text-muted-foreground px-4 py-3 text-xs">
                      {asset.location ?? "—"}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={asset.status}
                        disabled={busy}
                        aria-label="Status"
                        onChange={(e) =>
                          patch(asset.id, { status: e.target.value })
                        }
                        className="border-border bg-card rounded-btn border px-2 py-1 text-xs capitalize"
                      >
                        <option value="active">active</option>
                        <option value="retired">retired</option>
                      </select>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => remove(asset.id)}
                        disabled={busy}
                        className="text-danger inline-flex items-center gap-1 text-xs"
                        aria-label="Delete asset"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </TableCard>
      )}
    </div>
  );
}
