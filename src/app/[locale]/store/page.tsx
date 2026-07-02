import { redirect } from "next/navigation";
import Link from "next/link";
import { requireStoreScope } from "@/lib/store/scope";
import { getStoreWorkspace } from "@/lib/store/queries";
import { Section, Card } from "@/components/ui";
import { ClipboardList, FileCheck2, ShieldCheck } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function StoreHome({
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
  if (!store) redirect(`/${locale}/dashboard`);

  const tiles = [
    {
      href: `/${locale}/store/dsr`,
      label: "My data requests",
      value: store.counts.dsrOpen,
      hint: "open",
      icon: ClipboardList,
    },
    {
      href: `/${locale}/store/evidence`,
      label: "My evidence",
      value: store.counts.evidence,
      hint: "uploaded",
      icon: FileCheck2,
    },
    {
      href: `/${locale}/store/attestations`,
      label: "My attestations",
      value: store.counts.attestations,
      hint: "on file",
      icon: ShieldCheck,
    },
  ];

  return (
    <Section>
      <p className="text-text-tertiary text-[11px] font-semibold tracking-wide uppercase">
        Store workspace
      </p>
      <h1 className="mt-1 text-3xl font-extrabold tracking-tight">
        {store.name}
      </h1>
      <p className="text-muted-foreground mt-2">
        {store.code}
        {store.region ? ` · ${store.region}` : ""} ·{" "}
        {store.kind === "franchise" ? "Franchise" : "Owned store"}
      </p>

      <div className="mt-8 grid gap-3 sm:grid-cols-3">
        {tiles.map((t) => (
          <Link key={t.href} href={t.href}>
            <Card className="hover:border-primary/40 transition">
              <span className="bg-accent text-primary grid h-9 w-9 place-items-center rounded-lg">
                <t.icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <p className="mt-3 text-3xl font-extrabold tabular-nums">
                {t.value}
              </p>
              <p className="text-sm font-semibold">{t.label}</p>
              <p className="text-muted-foreground text-xs">{t.hint}</p>
            </Card>
          </Link>
        ))}
      </div>
    </Section>
  );
}
