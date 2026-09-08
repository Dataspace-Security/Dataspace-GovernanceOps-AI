"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "@/i18n/navigation";
import toast from "react-hot-toast";
import { cn } from "@/lib/utils";
import { Button, Card } from "@/components/ui";
import { csrfHeaders } from "@/lib/csrf";

export function OnboardingGate() {
  const { data: session, status, update } = useSession();
  const router = useRouter();
  const [dismissed, setDismissed] = useState(false);
  const [loading, setLoading] = useState(false);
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
    if (status !== "authenticated" || session?.user?.role !== "ADMIN") return;
    fetch("/api/account/profile", { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data) return;
        setProfile(data);
        setOrgName(data.orgName ?? "");
        setPhone(data.billingPhone ?? "");
      })
      .catch(() => {});
  }, [session?.user?.role, status]);

  const show =
    !dismissed &&
    status === "authenticated" &&
    !!session?.user &&
    !!profile &&
    (!profile.orgId ||
      (session.user.role === "ADMIN" && !profile.billingPhone));

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!orgName.trim() || !phone.trim()) return;

    setLoading(true);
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
                      : (session?.user.name ?? displayName)
                    ).trim() || undefined,
                }
              : {
                  orgName: orgName.trim(),
                  phone: phone.trim(),
                  name:
                    (nameEdited
                      ? displayName
                      : (session?.user.name ?? displayName)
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
      // Hide the modal immediately, then refresh the session JWT.
      setDismissed(true);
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
              value={
                nameEdited ? displayName : (session?.user.name ?? displayName)
              }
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
            disabled={loading || !orgName.trim() || !phone.trim()}
            className="w-full"
          >
            {loading ? "Creating…" : "Create workspace"}
          </Button>
        </form>
      </Card>
    </div>
  );
}
