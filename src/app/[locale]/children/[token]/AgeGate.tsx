"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { Card, Button } from "@/components/ui";
import { ageInYears } from "@/lib/governance/children";
import { csrfHeaders } from "@/lib/csrf";

const cls =
  "border-border focus:ring-primary/30 w-full rounded-md border px-3 py-2 text-sm focus:ring-2 focus:outline-none";

type Step = "dob" | "adult" | "guardian" | "done";

export function AgeGate({ token }: { token: string }) {
  const [step, setStep] = useState<Step>("dob");
  const [dob, setDob] = useState("");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    childName: "",
    guardianName: "",
    guardianEmail: "",
    relationship: "",
    declaration: false,
  });

  function checkAge() {
    const d = new Date(dob);
    if (Number.isNaN(d.getTime())) {
      toast.error("Please enter a valid date of birth");
      return;
    }
    setStep(ageInYears(d, new Date()) < 18 ? "guardian" : "adult");
  }

  async function submit() {
    if (!form.declaration) {
      toast.error("Please confirm the guardian declaration");
      return;
    }
    if (!form.guardianName.trim()) {
      toast.error("Guardian name is required");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`/api/children/${token}`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          dob,
          childName: form.childName,
          guardianName: form.guardianName,
          guardianEmail: form.guardianEmail,
          relationship: form.relationship,
          declaration: true,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Failed");
      setStep("done");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  if (step === "done") {
    return (
      <Card className="mt-6">
        <h2 className="text-lg font-semibold">Thank you</h2>
        <p className="text-muted-foreground mt-1 text-sm">
          Your guardian consent has been recorded. You may close this page.
        </p>
      </Card>
    );
  }

  if (step === "adult") {
    return (
      <Card className="mt-6">
        <h2 className="text-lg font-semibold">No guardian consent needed</h2>
        <p className="text-muted-foreground mt-1 text-sm">
          Based on the date of birth provided, you are not a child under the
          DPDP Act. You can continue to use the service normally.
        </p>
        <Button
          variant="secondary"
          className="mt-3"
          onClick={() => setStep("dob")}
        >
          Back
        </Button>
      </Card>
    );
  }

  if (step === "guardian") {
    return (
      <Card className="mt-6">
        <h2 className="text-lg font-semibold">Guardian consent</h2>
        <p className="text-muted-foreground mt-1 mb-3 text-sm">
          A parent or lawful guardian must provide consent on the child&apos;s
          behalf.
        </p>
        <div className="flex flex-col gap-2">
          <input
            placeholder="Child's name (optional)"
            aria-label="Child's name (optional)"
            value={form.childName}
            onChange={(e) => setForm({ ...form, childName: e.target.value })}
            className={cls}
          />
          <input
            placeholder="Your name (parent/guardian)"
            aria-label="Your name (parent/guardian)"
            value={form.guardianName}
            onChange={(e) => setForm({ ...form, guardianName: e.target.value })}
            className={cls}
          />
          <input
            placeholder="Your email (optional)"
            aria-label="Your email (optional)"
            value={form.guardianEmail}
            onChange={(e) =>
              setForm({ ...form, guardianEmail: e.target.value })
            }
            className={cls}
          />
          <input
            placeholder="Relationship to the child"
            aria-label="Relationship to the child"
            value={form.relationship}
            onChange={(e) => setForm({ ...form, relationship: e.target.value })}
            className={cls}
          />
          <label className="mt-1 flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.declaration}
              onChange={(e) =>
                setForm({ ...form, declaration: e.target.checked })
              }
              className="mt-0.5 h-4 w-4"
            />
            <span>
              I confirm I am the parent or lawful guardian of this child and I
              consent to the processing of their personal data.
            </span>
          </label>
        </div>
        <div className="mt-4 flex gap-2">
          <Button disabled={busy} onClick={submit}>
            Give consent
          </Button>
          <Button variant="secondary" onClick={() => setStep("dob")}>
            Back
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <Card className="mt-6">
      <label className="text-sm">
        <span className="mb-1 block font-medium">Date of birth</span>
        <input
          type="date"
          value={dob}
          onChange={(e) => setDob(e.target.value)}
          className={cls}
        />
      </label>
      <p className="text-text-tertiary mt-2 text-xs">
        We use your date of birth only to check whether guardian consent is
        required. It is not stored.
      </p>
      <Button className="mt-4" disabled={!dob} onClick={checkAge}>
        Continue
      </Button>
    </Card>
  );
}
