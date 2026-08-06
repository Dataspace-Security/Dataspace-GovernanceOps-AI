"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { Badge, Button, Card, Input } from "@/components/ui";
import { useRouter } from "@/i18n/navigation";
import { csrfHeaders } from "@/lib/csrf";

type Framework = {
  id: string;
  key: string;
  name: string;
  version: string | null;
  isActive: boolean;
  planTier: string | null;
  mappingCount: number;
};
type Control = {
  id: string;
  code: string;
  category: string;
  title: string;
  riskWeight: number;
  frameworks: string[];
};
type Plan = {
  id: string;
  key: string;
  name: string;
  priceMonthly: number;
  seatLimit: number;
};

const TIERS = ["free", "professional", "enterprise"];

async function patch(body: unknown): Promise<boolean> {
  const res = await fetch("/api/admin/library", {
    method: "PATCH",
    credentials: "include",
    headers: { "content-type": "application/json", ...csrfHeaders() },
    body: JSON.stringify(body),
  });
  return res.ok;
}

export function LibraryManager({
  frameworks,
  controls,
  plans,
}: {
  frameworks: Framework[];
  controls: Control[];
  plans: Plan[];
}) {
  const categories = [...new Set(controls.map((c) => c.category))];

  return (
    <div className="mt-8 space-y-10">
      {/* Frameworks */}
      <section>
        <h2 className="text-lg font-bold">Frameworks ({frameworks.length})</h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {frameworks.map((f) => (
            <FrameworkCard key={f.id} framework={f} />
          ))}
        </div>
      </section>

      {/* Controls */}
      <section>
        <h2 className="text-lg font-bold">
          Universal controls ({controls.length})
        </h2>
        <p className="text-muted-foreground mt-1 text-sm">
          Each control maps to one or more frameworks via the crosswalk.
        </p>
        <div className="mt-3 space-y-6">
          {categories.map((cat) => (
            <div key={cat}>
              <h3 className="text-muted-foreground mb-2 text-xs font-bold tracking-wide uppercase">
                {cat}
              </h3>
              <div className="space-y-2">
                {controls
                  .filter((c) => c.category === cat)
                  .map((c) => (
                    <ControlRow key={c.id} control={c} />
                  ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Plans */}
      <section>
        <h2 className="text-lg font-bold">Plans ({plans.length})</h2>
        <div className="mt-3 space-y-2">
          {plans.map((p) => (
            <PlanRow key={p.id} plan={p} />
          ))}
        </div>
      </section>
    </div>
  );
}

function FrameworkCard({ framework }: { framework: Framework }) {
  const router = useRouter();
  const [isActive, setIsActive] = useState(framework.isActive);
  const [planTier, setPlanTier] = useState(framework.planTier ?? "free");
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    const ok = await patch({
      entity: "framework",
      id: framework.id,
      isActive,
      planTier,
    });
    setBusy(false);
    if (ok) {
      toast.success(`${framework.key} updated`);
      router.refresh();
    } else toast.error("Could not update framework");
  }

  return (
    <Card>
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-semibold">{framework.name}</p>
          <p className="text-muted-foreground text-xs">
            {framework.key}
            {framework.version ? ` · v${framework.version}` : ""} ·{" "}
            {framework.mappingCount} controls
          </p>
        </div>
        <Badge variant={isActive ? "success" : "neutral"}>
          {isActive ? "Active" : "Off"}
        </Badge>
      </div>
      <label className="mt-3 flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={isActive}
          onChange={(e) => setIsActive(e.target.checked)}
          className="h-4 w-4"
        />
        Active (selectable in assessments)
      </label>
      <label className="mt-2 block text-sm">
        <span className="text-muted-foreground mb-1 block text-xs">
          Unlocks at plan
        </span>
        <select
          value={planTier}
          onChange={(e) => setPlanTier(e.target.value)}
          className="border-border bg-card rounded-btn h-9 w-full border px-2 text-sm"
        >
          {TIERS.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </label>
      <Button size="sm" className="mt-3" onClick={save} disabled={busy}>
        {busy ? "Saving…" : "Save"}
      </Button>
    </Card>
  );
}

function ControlRow({ control }: { control: Control }) {
  const router = useRouter();
  const [title, setTitle] = useState(control.title);
  const [riskWeight, setRiskWeight] = useState(control.riskWeight);
  const [busy, setBusy] = useState(false);
  const dirty = title !== control.title || riskWeight !== control.riskWeight;

  async function save() {
    setBusy(true);
    const ok = await patch({
      entity: "control",
      id: control.id,
      title,
      riskWeight,
    });
    setBusy(false);
    if (ok) {
      toast.success(`${control.code} updated`);
      router.refresh();
    } else toast.error("Could not update control");
  }

  return (
    <Card padded={false} className="px-4 py-3">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-muted-foreground w-24 shrink-0 font-mono text-xs">
          {control.code}
        </span>
        <Input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="min-w-0 flex-1"
        />
        <label className="flex items-center gap-1.5 text-sm">
          <span className="text-muted-foreground text-xs">Risk</span>
          <select
            value={riskWeight}
            onChange={(e) => setRiskWeight(Number(e.target.value))}
            className="border-border bg-card rounded-btn h-9 border px-2 text-sm"
          >
            {[1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <div className="flex gap-1">
          {control.frameworks.map((k) => (
            <Badge key={k} variant="neutral">
              {k}
            </Badge>
          ))}
        </div>
        <Button size="sm" onClick={save} disabled={busy || !dirty}>
          {busy ? "…" : "Save"}
        </Button>
      </div>
    </Card>
  );
}

function PlanRow({ plan }: { plan: Plan }) {
  const router = useRouter();
  // Stored as paise; edit in rupees.
  const [rupees, setRupees] = useState(Math.round(plan.priceMonthly / 100));
  const [seatLimit, setSeatLimit] = useState(plan.seatLimit);
  const [busy, setBusy] = useState(false);
  const dirty =
    rupees !== Math.round(plan.priceMonthly / 100) ||
    seatLimit !== plan.seatLimit;

  async function save() {
    setBusy(true);
    const ok = await patch({
      entity: "plan",
      id: plan.id,
      priceMonthly: rupees * 100,
      seatLimit,
    });
    setBusy(false);
    if (ok) {
      toast.success(`${plan.key} updated`);
      router.refresh();
    } else toast.error("Could not update plan");
  }

  return (
    <Card padded={false} className="px-4 py-3">
      <div className="flex flex-wrap items-center gap-3">
        <span className="w-40 shrink-0 font-semibold">{plan.name}</span>
        <label className="flex items-center gap-1.5 text-sm">
          <span className="text-muted-foreground text-xs">₹/mo</span>
          <Input
            type="number"
            value={rupees}
            onChange={(e) => setRupees(Number(e.target.value))}
            className="w-28"
          />
        </label>
        <label className="flex items-center gap-1.5 text-sm">
          <span className="text-muted-foreground text-xs">Seats</span>
          <Input
            type="number"
            value={seatLimit}
            onChange={(e) => setSeatLimit(Number(e.target.value))}
            className="w-20"
          />
        </label>
        <Button size="sm" onClick={save} disabled={busy || !dirty}>
          {busy ? "…" : "Save"}
        </Button>
      </div>
    </Card>
  );
}
