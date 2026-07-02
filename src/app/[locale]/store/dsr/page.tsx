import { redirect } from "next/navigation";
import Link from "next/link";
import { requireStoreScope } from "@/lib/store/scope";
import { getStoreDsrs } from "@/lib/store/queries";
import { Section, Card, StatusChip } from "@/components/ui";
import { ArrowLeft } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function StoreDsrPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const scope = await requireStoreScope();
  if (!scope.ok) redirect(`/${locale}/dashboard`);

  const rows = await getStoreDsrs(scope.orgId, scope.storeLocationId);

  return (
    <Section>
      <Link
        href={`/${locale}/store`}
        className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 text-sm font-semibold"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> My store
      </Link>
      <h1 className="mt-3 text-3xl font-extrabold tracking-tight">
        My data requests
      </h1>
      <p className="text-muted-foreground mt-2">
        Data principal requests raised at this store.
      </p>

      {rows.length === 0 ? (
        <Card className="mt-8 text-center">
          <p className="text-muted-foreground text-sm">
            No requests from this store yet.
          </p>
        </Card>
      ) : (
        <Card className="mt-8 p-0">
          <ul className="divide-border divide-y">
            {rows.map((r) => (
              <li
                key={r.id}
                className="flex flex-wrap items-center gap-3 px-4 py-3"
              >
                <span className="min-w-0 flex-1">
                  <span className="font-semibold">{r.principalName}</span>
                  <span className="text-muted-foreground text-sm">
                    {" "}
                    · {r.type}
                  </span>
                </span>
                <span className="text-muted-foreground text-xs">
                  due {r.slaDueAt}
                </span>
                <StatusChip tone="idle">{r.status}</StatusChip>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </Section>
  );
}
