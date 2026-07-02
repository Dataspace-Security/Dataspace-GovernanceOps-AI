import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { Card, PageHeader } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { Plug, ArrowRight, LayoutDashboard } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const user = await requireRole("ADMIN");
  const isSuper = user.role === "SUPER_ADMIN";

  const [userCount, orgCount, assessmentCount] = await Promise.all([
    prisma.user.count({ where: isSuper ? {} : { orgId: user.orgId } }),
    isSuper ? prisma.organization.count() : Promise.resolve(1),
    prisma.assessment.count({
      where: isSuper ? {} : { orgId: user.orgId ?? "__none__" },
    }),
  ]);

  const stats = [
    { label: isSuper ? "Users" : "Team members", value: String(userCount) },
    ...(isSuper ? [{ label: "Organisations", value: String(orgCount) }] : []),
    { label: "Assessments", value: String(assessmentCount) },
  ];

  return (
    <div>
      <PageHeader
        eyebrow="Administration"
        icon={<LayoutDashboard className="h-3.5 w-3.5" />}
        title={`${isSuper ? "Platform" : "Organisation"} dashboard`}
        subtitle={
          <>
            Signed in as {user.name ?? user.email} (
            {user.role.replace("_", " ")}).
          </>
        }
      />
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {stats.map((s) => (
          <Card key={s.label}>
            <p className="text-muted-foreground text-sm">{s.label}</p>
            <p className="mt-1 text-3xl font-bold">{s.value}</p>
          </Card>
        ))}
      </div>

      <h2 className="mt-10 text-lg font-bold">Settings</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Link href="/admin/integrations">
          <Card hover className="flex items-center gap-3">
            <span className="bg-accent text-primary grid h-10 w-10 place-items-center rounded-xl">
              <Plug className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-bold">Integrations</p>
              <p className="text-muted-foreground text-sm">
                Automate evidence & ticketing
              </p>
            </div>
            <ArrowRight className="text-muted-foreground h-4 w-4" />
          </Card>
        </Link>
      </div>
    </div>
  );
}
