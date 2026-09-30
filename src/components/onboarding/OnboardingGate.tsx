"use client";

import { useEffect, useState } from "react";
import { useRouter } from "@/i18n/navigation";
import toast from "react-hot-toast";
import { cn } from "@/lib/utils";
import { Button, Card } from "@/components/ui";
import { csrfHeaders } from "@/lib/csrf";
import { useSessionState } from "@/components/providers/Providers";

export function OnboardingGate() {
  const { user, loading: sessionLoading } = useSessionState();
  const router = useRouter();
  const [dismissed, setDismissed] = useState(false);
  const [formLoading, setFormLoading] = useState(false);
  const [orgName, setOrgName] = useState("");
  const [phone, setPhone] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [nameEdited, setNameEdited] = useState(false);
  const [profile, setProfile] = useState<{
    orgId: string | null;
    orgName: string | null;
    billingPhone: string | null;
  } | null>(null);

  useEffect(() => {
    if (sessionLoading || !user?.role || user.role !== "ADMIN") return;
    fetch("/api/account/profile", { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data) return;
        setProfile(data);
        setOrgName(data.orgName ?? "");
        setPhone(data.billingPhone ?? "");
      })
      .catch(() => {});
  }, [user?.role, sessionLoading]);

  // Accounts with no organisation complete onboarding (with explicit DPDP
  // consent) in the unified /login flow; this modal only backfills a missing
  // billing phone for admins that already have a workspace.
  const needsWorkspace = !sessionLoading && !!user && !!profile && !profile.orgId;
  useEffect(() => {
    if (needsWorkspace) router.replace("/login");
  }, [needsWorkspace, router]);

  const show =
    !dismissed &&
    !sessionLoading &&
    !!user &&
    !!profile &&
    !!profile.orgId &&
    user?.role === "ADMIN" &&
    !profile.billingPhone;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!orgName.trim() || !phone.trim()) return;

    setFormLoading(true);
    try {
      const res = await fetch(
        profile?.orgId ? "/api/account/profile" : "/api/auth/onboarding",
        {
          method: profile?.orgId ? "PATCH" : "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json", ...csrfHeaders() },
          body: JSON.stringify(
            profile?.orgId
              ? {
                  orgName: orgName.trim(),
                  billingPhone: phone.trim(),
                  name:
                    (nameEdited
                      ? displayName
                      : (user?.name ?? displayName)
                    ).trim() || undefined,
                }
              : {
                  orgName: orgName.trim(),
                  phone: phone.trim(),
                  name:
                    (nameEdited
                      ? displayName
                      : (user?.name ?? displayName)
                    ).trim() || undefined,
                },
          ),
        },
      );

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error ?? "Something went wrong");
        return;
      }

      toast.success("Workspace created!");
      setDismissed(true);
      router.push("/frameworks");
    } catch {
      toast.error("Network error. Please try again.");
    } finally {
      setFormLoading(false);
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
        <h2 id="onboarding-title" className="text-xl font-bold">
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
                "focus-visible:ring-ring bg-background w-full rounded-md border px-3 py-2 text-sm outline-none focus-visible:ring-2",
              )}
            />
          </div>

          <div>
            <label
              className="mb-1 block text-sm font-medium"
              htmlFor="billingPhone"
            >
              Mobile number <span className="text-danger">*</span>
            </label>
            <input
              id="billingPhone"
              required
              type="tel"
              autoComplete="tel"
              placeholder="+91 98765 43210"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className={cn(
                "focus-visible:ring-ring bg-background w-full rounded-md border px-3 py-2 text-sm outline-none focus-visible:ring-2",
              )}
            />
            <p className="text-muted-foreground mt-1 text-xs">
              Used for billing and Cashfree payment notifications.
            </p>
          </div>

          <div>
            <label
              className="mb-1 block text-sm font-medium"
              htmlFor="displayName"
            >
              Your name
            </label>
            <input
              id="displayName"
              placeholder="e.g. Aadesh Bhujbal"
              value={nameEdited ? displayName : (user?.name ?? displayName)}
              onChange={(e) => {
                setNameEdited(true);
                setDisplayName(e.target.value);
              }}
              className={cn(
                "focus-visible:ring-ring bg-background w-full rounded-md border px-3 py-2 text-sm outline-none focus-visible:ring-2",
              )}
            />
            <p className="text-muted-foreground mt-1 text-xs">
              Prefilled from your Google account. Change if needed.
            </p>
          </div>

          <Button
            type="submit"
            disabled={formLoading || !orgName.trim() || !phone.trim()}
            className="w-full"
          >
            {formLoading ? "Creating…" : "Create workspace"}
          </Button>
        </form>
      </Card>
    </div>
  );
}
