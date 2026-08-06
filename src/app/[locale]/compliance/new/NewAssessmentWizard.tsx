"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { Sparkles, PencilLine, ArrowRight, ArrowLeft } from "lucide-react";
import { Button, Card, Input } from "@/components/ui";
import { useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { csrfHeaders } from "@/lib/csrf";
import { InterviewChat } from "./InterviewChat";

type Catalogs = Record<string, string[]>;
type Framework = { key: string; name: string };

const EMPLOYEE_BANDS = ["1–50", "50–250", "250–1000", "1000+"];
const REVENUE_BANDS = ["<₹10cr", "₹10–100cr", "₹100–500cr", "₹500cr+"];
const DATA_SUBJECTS = ["Employees", "Customers", "Vendors", "Partners"];

const REGULATORS: { key: RegKey; label: string }[] = [
  { key: "rbiRegulated", label: "RBI" },
  { key: "sebiRegulated", label: "SEBI" },
  { key: "irdaiRegulated", label: "IRDAI" },
  { key: "telecom", label: "Telecom" },
  { key: "healthcare", label: "Healthcare" },
  { key: "govtEntity", label: "Government entity" },
];

type RegKey =
  | "rbiRegulated"
  | "sebiRegulated"
  | "irdaiRegulated"
  | "telecom"
  | "healthcare"
  | "govtEntity";

const NATURE_FLAGS: { key: FlagKey; label: string; help: string }[] = [
  {
    key: "usesProcessors",
    label: "We use third-party processors / vendors",
    help: "Adds processor-contract (s.8(2)) and vendor due-diligence controls.",
  },
  {
    key: "doesMarketing",
    label: "We do marketing / advertising",
    help: "Adds separate-consent and communications controls.",
  },
  {
    key: "processesChildren",
    label: "We process children's data (under 18)",
    help: "Adds s.9 verifiable parental consent + no-tracking controls.",
  },
  {
    key: "processesEmployees",
    label: "We process employee data",
    help: "Brings employment-purpose processing into scope (s.7(i)).",
  },
  {
    key: "crossBorder",
    label: "We transfer data outside India",
    help: "Adds cross-border transfer controls (s.16).",
  },
  {
    key: "likelySDF",
    label: "High volume / sensitivity (likely Significant Data Fiduciary)",
    help: "Adds s.10 obligations: India DPO, independent audit, DPIA.",
  },
];

type FlagKey =
  | "usesProcessors"
  | "doesMarketing"
  | "processesChildren"
  | "processesEmployees"
  | "crossBorder"
  | "likelySDF";

export function NewAssessmentWizard({
  catalogs,
  frameworks,
  aiEntitled = false,
  multiFrameworkEntitled = false,
}: {
  catalogs: Catalogs;
  frameworks: Framework[];
  aiEntitled?: boolean;
  multiFrameworkEntitled?: boolean;
}) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [mode, setMode] = useState<"form" | "interview">("form");
  const [submitting, setSubmitting] = useState(false);

  // Frameworks in scope. DPDP is always included; any additional crosswalk
  // frameworks score from the SAME answers, gated to Pro+. SEBI CSCRF is a
  // standalone framework with its own workspace, so it isn't offered here.
  const [selectedFrameworks, setSelectedFrameworks] = useState<string[]>([
    "dpdp",
  ]);
  const extraFrameworks = frameworks.filter(
    (f) => f.key !== "dpdp" && f.key !== "sebi_cscrf",
  );
  const toggleFramework = (key: string) =>
    setSelectedFrameworks((cur) =>
      cur.includes(key) ? cur.filter((k) => k !== key) : [...cur, key],
    );

  // Step 1 — company
  const [name, setName] = useState("");
  const [industrySector, setIndustry] = useState("");
  const [employeeBand, setEmployeeBand] = useState(EMPLOYEE_BANDS[0]);
  const [revenueBand, setRevenueBand] = useState(REVENUE_BANDS[0]);
  const [website, setWebsite] = useState("");
  const [customerType, setCustomerType] = useState<"B2C" | "B2B" | "both">(
    "B2C",
  );

  // Step 2 — profile flags
  const [regs, setRegs] = useState<Record<RegKey, boolean>>({
    rbiRegulated: false,
    sebiRegulated: false,
    irdaiRegulated: false,
    telecom: false,
    healthcare: false,
    govtEntity: false,
  });
  const [flags, setFlags] = useState<Record<FlagKey, boolean>>({
    usesProcessors: false,
    doesMarketing: false,
    processesChildren: false,
    processesEmployees: false,
    crossBorder: false,
    likelySDF: false,
  });
  const [dataSubjects, setDataSubjects] = useState<string[]>(["Customers"]);

  // Step 3 — scope
  const [departments, setDepartments] = useState<string[]>([]);
  const [dataCategories, setDataCategories] = useState<string[]>([]);
  const [processingActivities, setActivities] = useState<string[]>([]);
  const [thirdPartyTypes, setThirdParties] = useState<string[]>([]);

  const toggle =
    (list: string[], set: (v: string[]) => void) => (value: string) =>
      set(
        list.includes(value)
          ? list.filter((v) => v !== value)
          : [...list, value],
      );

  async function submit() {
    if (!name.trim() || !industrySector.trim()) {
      toast.error("Company name and industry are required.");
      setStep(0);
      return;
    }
    setSubmitting(true);
    try {
      const profileRes = await fetch("/api/compliance/profile", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          name,
          industrySector,
          employeeBand,
          revenueBand,
          website,
          customerType,
          dataSubjectCategories: dataSubjects,
          ...regs,
          ...flags,
        }),
      });
      if (!profileRes.ok) throw new Error("profile");
      const { profileId } = await profileRes.json();

      const aRes = await fetch("/api/compliance/assessment", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          profileId,
          frameworkIds: selectedFrameworks.length
            ? selectedFrameworks
            : ["dpdp"],
          scope: {
            departments,
            dataCategories,
            processingActivities,
            thirdPartyTypes,
          },
        }),
      });
      if (aRes.status === 503) {
        // Plan gate (assessment quota reached).
        const data = await aRes.json().catch(() => ({}));
        toast.error(data.error ?? "Upgrade your plan to run more assessments.");
        router.push("/billing");
        return;
      }
      if (!aRes.ok) throw new Error("assessment");
      const { assessmentId } = await aRes.json();
      toast.success("Assessment created");
      router.push(`/compliance/${assessmentId}`);
    } catch {
      toast.error("Could not create the assessment. Please try again.");
      setSubmitting(false);
    }
  }

  return (
    <div className="mt-8">
      {/* Mode toggle — AI interview (gated to feature:ai) or static form */}
      <div className="border-border bg-card mb-6 inline-flex rounded-full border p-1 text-sm font-semibold">
        <button
          type="button"
          onClick={() => setMode("form")}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 transition",
            mode === "form"
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground",
          )}
        >
          <PencilLine className="h-4 w-4" /> Use form
        </button>
        {aiEntitled ? (
          <button
            type="button"
            onClick={() => setMode("interview")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 transition",
              mode === "interview"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground",
            )}
          >
            <Sparkles className="h-4 w-4" /> AI Interview
          </button>
        ) : (
          <span
            className="text-muted-foreground inline-flex cursor-not-allowed items-center gap-1.5 rounded-full px-4 py-1.5"
            title="AI Interview is available on the Professional plan"
          >
            <Sparkles className="h-4 w-4" /> AI Interview
            <span className="bg-muted ml-1 rounded-full px-2 py-0.5 text-[10px]">
              Pro
            </span>
          </span>
        )}
      </div>

      {mode === "interview" ? (
        <InterviewChat onUseForm={() => setMode("form")} />
      ) : (
        // Call as a function (not <FormBody />) so its JSX inlines into THIS
        // render tree. Mounting it as a component re-creates the subtree every
        // keystroke, which unmounts the inputs and steals focus.
        FormBody()
      )}
    </div>
  );

  function FormBody() {
    return (
      <>
        <Stepper step={step} />

        <Card className="mt-6">
          {step === 0 && (
            <div className="grid gap-4">
              <Field label="Company name *">
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Acme Broking Pvt Ltd"
                />
              </Field>
              <Field label="Industry / sector *">
                <Input
                  value={industrySector}
                  onChange={(e) => setIndustry(e.target.value)}
                  placeholder="Stock broking"
                />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Employees">
                  <Select
                    value={employeeBand}
                    onChange={setEmployeeBand}
                    options={EMPLOYEE_BANDS}
                  />
                </Field>
                <Field label="Annual revenue">
                  <Select
                    value={revenueBand}
                    onChange={setRevenueBand}
                    options={REVENUE_BANDS}
                  />
                </Field>
              </div>
              <Field label="Website">
                <Input
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  placeholder="https://example.com"
                />
              </Field>
              <Field label="Customers">
                <div className="flex gap-2">
                  {(["B2C", "B2B", "both"] as const).map((t) => (
                    <Chip
                      key={t}
                      active={customerType === t}
                      onClick={() => setCustomerType(t)}
                    >
                      {t}
                    </Chip>
                  ))}
                </div>
              </Field>
            </div>
          )}

          {step === 1 && (
            <div className="grid gap-6">
              <Field label="Regulated by / nature">
                <div className="flex flex-wrap gap-2">
                  {REGULATORS.map((r) => (
                    <Chip
                      key={r.key}
                      active={regs[r.key]}
                      onClick={() =>
                        setRegs({ ...regs, [r.key]: !regs[r.key] })
                      }
                    >
                      {r.label}
                    </Chip>
                  ))}
                </div>
              </Field>
              <Field label="Data subjects">
                <div className="flex flex-wrap gap-2">
                  {DATA_SUBJECTS.map((s) => (
                    <Chip
                      key={s}
                      active={dataSubjects.includes(s)}
                      onClick={() => toggle(dataSubjects, setDataSubjects)(s)}
                    >
                      {s}
                    </Chip>
                  ))}
                </div>
              </Field>
              <Field label="Processing characteristics">
                <div className="grid gap-2">
                  {NATURE_FLAGS.map((f) => (
                    <label
                      key={f.key}
                      className="border-border hover:bg-surface-muted rounded-btn flex cursor-pointer items-start gap-3 border p-3"
                    >
                      <input
                        type="checkbox"
                        checked={flags[f.key]}
                        onChange={() =>
                          setFlags({ ...flags, [f.key]: !flags[f.key] })
                        }
                        className="mt-0.5 h-4 w-4"
                      />
                      <span>
                        <span className="block text-sm font-medium">
                          {f.label}
                        </span>
                        <span className="text-muted-foreground block text-xs">
                          {f.help}
                        </span>
                      </span>
                    </label>
                  ))}
                </div>
              </Field>
            </div>
          )}

          {step === 2 && (
            <div className="grid gap-6">
              <MultiPick
                label="Departments in scope"
                options={catalogs.departments ?? []}
                selected={departments}
                onToggle={toggle(departments, setDepartments)}
              />
              <MultiPick
                label="Data categories"
                options={catalogs.data_categories ?? []}
                selected={dataCategories}
                onToggle={toggle(dataCategories, setDataCategories)}
              />
              <MultiPick
                label="Processing activities"
                options={catalogs.processing_activities ?? []}
                selected={processingActivities}
                onToggle={toggle(processingActivities, setActivities)}
              />
              <MultiPick
                label="Third-party types"
                options={catalogs.third_party_types ?? []}
                selected={thirdPartyTypes}
                onToggle={toggle(thirdPartyTypes, setThirdParties)}
              />
              <Field label="Frameworks in scope">
                <p className="text-muted-foreground mb-2 text-xs">
                  Answer once — your responses score every selected framework.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Chip active disabled onClick={() => {}}>
                    {frameworks.find((f) => f.key === "dpdp")?.name ?? "DPDP"} ·
                    always on
                  </Chip>
                  {extraFrameworks.map((f) =>
                    multiFrameworkEntitled ? (
                      <Chip
                        key={f.key}
                        active={selectedFrameworks.includes(f.key)}
                        onClick={() => toggleFramework(f.key)}
                      >
                        {f.name}
                      </Chip>
                    ) : (
                      <span
                        key={f.key}
                        title="Multi-framework scoring is available on the Professional plan"
                        className="border-border text-muted-foreground inline-flex cursor-not-allowed items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium"
                      >
                        {f.name}
                        <span className="bg-muted rounded-full px-2 py-0.5 text-[10px]">
                          Pro
                        </span>
                      </span>
                    ),
                  )}
                </div>
              </Field>
            </div>
          )}

          <div className="border-border mt-6 flex items-center justify-between border-t pt-5">
            <Button
              variant="ghost"
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              disabled={step === 0 || submitting}
            >
              <ArrowLeft className="h-4 w-4" /> Back
            </Button>
            {step < 2 ? (
              <Button onClick={() => setStep((s) => s + 1)}>
                Next <ArrowRight className="h-4 w-4" />
              </Button>
            ) : (
              <Button onClick={submit} disabled={submitting}>
                {submitting ? "Generating…" : "Generate checklist"}
                <ArrowRight className="h-4 w-4" />
              </Button>
            )}
          </div>
        </Card>
      </>
    );
  }
}

function Stepper({ step }: { step: number }) {
  const labels = ["Company", "Profile", "Scope"];
  return (
    <ol className="flex items-center gap-3 text-sm">
      {labels.map((l, i) => (
        <li key={l} className="flex items-center gap-3">
          <span
            className={cn(
              "grid h-7 w-7 place-items-center rounded-full text-xs font-bold",
              i <= step
                ? "bg-primary text-primary-foreground"
                : "bg-muted text-muted-foreground",
            )}
          >
            {i + 1}
          </span>
          <span
            className={cn(
              i === step ? "font-semibold" : "text-muted-foreground",
            )}
          >
            {l}
          </span>
          {i < labels.length - 1 && (
            <span className="bg-border h-px w-6" aria-hidden="true" />
          )}
        </li>
      ))}
    </ol>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium">{label}</span>
      {children}
    </label>
  );
}

function Select({
  value,
  onChange,
  options,
}: {
  value: string;
  onChange: (v: string) => void;
  options: string[];
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="border-border bg-card focus-visible:border-primary focus-visible:ring-ring/30 rounded-btn h-11 w-full border px-3 text-sm outline-none focus-visible:ring-2"
    >
      {options.map((o) => (
        <option key={o} value={o}>
          {o}
        </option>
      ))}
    </select>
  );
}

function Chip({
  active,
  onClick,
  children,
  disabled = false,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      disabled={disabled}
      className={cn(
        "rounded-full border px-3.5 py-1.5 text-sm font-medium transition",
        active
          ? "border-primary bg-primary text-primary-foreground"
          : "border-border hover:bg-surface-muted",
        disabled && "cursor-default opacity-90",
      )}
    >
      {children}
    </button>
  );
}

function MultiPick({
  label,
  options,
  selected,
  onToggle,
}: {
  label: string;
  options: string[];
  selected: string[];
  onToggle: (v: string) => void;
}) {
  return (
    <div>
      <p className="mb-2 text-sm font-medium">{label}</p>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <Chip
            key={o}
            active={selected.includes(o)}
            onClick={() => onToggle(o)}
          >
            {o}
          </Chip>
        ))}
      </div>
    </div>
  );
}
