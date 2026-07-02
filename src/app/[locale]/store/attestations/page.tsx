import { redirect } from "next/navigation";
import Link from "next/link";
import { requireStoreScope } from "@/lib/store/scope";
import { getStoreWorkspace, getStoreAttestations } from "@/lib/store/queries";
import { Section, Card, StatusChip } from "@/components/ui";
import { ArrowLeft } from "lucide-react";

export const dynamic = "force-dynamic";

const TONE: Record<string, "ok" | "risk" | "bad" | "idle"> = {
  approved: "ok",
  submitted: "idle",
  pending: "risk",
  rejected: "bad",
};

export default async function StoreAttestationsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const scope = await requireStoreScope();
  if (!scope.ok) redirect(`/${locale}/dashboard`);

  const store = await getStoreWorkspace(
    scope.orgId,
    scope.storeLocationId,
    scope.userId,
  );
  const rows = await getStoreAttestations(scope.orgId, store?.vendorId ?? null);

  return (
    <Section>
      <Link
        href={`/${locale}/store`}
        className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 text-sm font-semibold"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> My store
      </Link>
      <h1 className="mt-3 text-3xl font-extrabold tracking-tight">
        My attestations
      </h1>
      <p className="text-muted-foreground mt-2">
        Processor self-attestations on file for this store.
      </p>

      {rows.length === 0 ? (
        <Card className="mt-8 text-center">
          <p className="text-muted-foreground text-sm">
            No attestations on file.
          </p>
        </Card>
      ) : (
        <Card className="mt-8 p-0">
          <ul className="divide-border divide-y">
            {rows.map((a) => (
              <li
                key={a.id}
                className="flex flex-wrap items-center gap-3 px-4 py-3"
              >
                <span className="min-w-0 flex-1 font-semibold">
                  {a.submittedAt
                    ? `Submitted ${a.submittedAt}`
                    : "Not submitted"}
                </span>
                {a.dueAt && (
                  <span className="text-muted-foreground text-xs">
                    due {a.dueAt}
                  </span>
                )}
                <StatusChip tone={TONE[a.status] ?? "idle"}>
                  {a.status}
                </StatusChip>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </Section>
  );
}
