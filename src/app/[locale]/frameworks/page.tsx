import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { requireUser } from "@/lib/session";
import { entitledFrameworks } from "@/lib/entitlements";
import { FRAMEWORK_PRODUCTS } from "@/lib/framework-catalog";
import { Eyebrow } from "@/components/ui";
import { FrameworkCatalog } from "./FrameworkCatalog";

export const dynamic = "force-dynamic";

export default async function FrameworksPage() {
  const user = await requireUser();
  // A pure consultant has no own-org framework marketplace — send them to their
  // workspace, where they pick a framework per client (S43).
  if (user.role === "CONSULTANT") {
    redirect(`/${await getLocale()}/consultant`);
  }
  const entitled = user.orgId ? await entitledFrameworks(user.orgId) : [];
  const isAdmin = user.role === "ADMIN" || user.role === "SUPER_ADMIN";

  const ownedSet = new Set(entitled);
  const isOpen = (p: (typeof FRAMEWORK_PRODUCTS)[number]) =>
    ownedSet.has(p.key) || Boolean(p.planGranted);
  const activeCount = FRAMEWORK_PRODUCTS.filter(isOpen).length;
  const availableCount = FRAMEWORK_PRODUCTS.length - activeCount;
  const controlsLive = FRAMEWORK_PRODUCTS.filter(isOpen).reduce(
    (sum, p) => sum + p.controls,
    0,
  );

  const summary = [
    { label: "Active", value: activeCount },
    { label: "Controls live", value: controlsLive },
    { label: "To add", value: availableCount },
  ];

  return (
    <div className="mx-auto w-full max-w-[80rem] px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Eyebrow>Compliance frameworks</Eyebrow>
          <h1 className="mt-1.5 text-3xl font-extrabold tracking-tight sm:text-4xl">
            Framework workspaces
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {summary.map((s) => (
            <span
              key={s.label}
              className="rounded-btn border-border bg-card text-muted-foreground border px-3 py-2 text-sm shadow-sm"
            >
              {s.label}{" "}
              <b className="text-foreground font-semibold tabular-nums">
                {s.value}
              </b>
            </span>
          ))}
        </div>
      </div>

      <FrameworkCatalog
        products={FRAMEWORK_PRODUCTS}
        entitled={entitled}
        canBuy={isAdmin}
      />
    </div>
  );
}
