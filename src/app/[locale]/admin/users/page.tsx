import { Users } from "lucide-react";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/ui";
import { UsersTable } from "./UsersTable";
import { CreateUser } from "./CreateUser";
import { InviteUser } from "./InviteUser";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  const admin = await requireRole("ADMIN");
  const isSuper = admin.role === "SUPER_ADMIN";

  const [users, orgs] = await Promise.all([
    prisma.user.findMany({
      where: isSuper ? {} : { orgId: admin.orgId },
      orderBy: { createdAt: "desc" },
      include: { org: { select: { name: true } } },
      take: 200,
    }),
    isSuper
      ? prisma.organization.findMany({
          orderBy: { name: "asc" },
          select: { id: true, name: true },
        })
      : Promise.resolve([]),
  ]);

  return (
    <div>
      <PageHeader
        eyebrow="Access control"
        icon={<Users className="h-3.5 w-3.5" />}
        title="Users"
        subtitle={
          isSuper
            ? "All users across the platform."
            : "Members of your organisation."
        }
      />

      <div className="mt-6">
        <div className="flex flex-wrap gap-2">
          <CreateUser orgs={orgs} canSetSuper={isSuper} />
          <InviteUser orgs={orgs} canSetSuper={isSuper} />
        </div>
        <UsersTable
          canSetSuper={isSuper}
          users={users.map((u) => ({
            id: u.id,
            name: u.name,
            email: u.email,
            role: u.role,
            orgName: u.org?.name ?? null,
          }))}
        />
      </div>
    </div>
  );
}
