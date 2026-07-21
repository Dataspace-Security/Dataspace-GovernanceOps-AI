"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "@/i18n/navigation";
import toast from "react-hot-toast";
import { cn } from "@/lib/utils";
import { Input, Button, Card } from "@/components/ui";

export function OnboardingGate() {
  const { data: session, status, update } = useSession();
  const router = useRouter();
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [orgName, setOrgName] = useState("");
  const [displayName, setDisplayName] = useState("");

  // After session loads, check if the user needs onboarding.
  useEffect(() => {
    if (status === "authenticated" && session?.user && !session.user.orgId) {
      setShow(true);
      // Prefill name from the OAuth profile if available.
      if (session.user.name && !displayName) {
        setDisplayName(session.user.name);
      }
    }
  }, [status, session, displayName]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!orgName.trim()) return;

    setLoading(true);
    try {
      const res = await fetch("/api/auth/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orgName: orgName.trim(),
          name: displayName.trim() || undefined,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error ?? "Something went wrong");
        return;
      }

      toast.success("Workspace created!");
      // Hide the modal immediately, refresh the session JWT so the
      // useEffect sees the new orgId and doesn't re-show the modal.
      setShow(false);
      await update();
      router.push("/frameworks");
      router.refresh();
    } catch {
      toast.error("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  if (!show) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
    >
      <Card className="w-full max-w-md">
        <h2
          id="onboarding-title"
          className="text-xl font-bold"
        >
          Create your workspace
        </h2>
        <p className="text-muted-foreground mt-1 text-sm">
          Set up your organisation to get started.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium" htmlFor="orgName">
              Organisation name <span className="text-danger">*</span>
            </label>
            <input
              id="orgName"
              required
              autoFocus
              placeholder="e.g. Acme Compliance"
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
              className={cn(
                "focus-visible:ring-ring w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2"
              )}
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium" htmlFor="displayName">
              Your name
            </label>
            <input
              id="displayName"
              placeholder="e.g. Aadesh Bhujbal"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className={cn(
                "focus-visible:ring-ring w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2"
              )}
            />
            <p className="text-muted-foreground mt-1 text-xs">
              Prefilled from your Google account. Change if needed.
            </p>
          </div>

          <Button type="submit" disabled={loading || !orgName.trim()} className="w-full">
            {loading ? "Creating…" : "Create workspace"}
          </Button>
        </form>
      </Card>
    </div>
  );
}
