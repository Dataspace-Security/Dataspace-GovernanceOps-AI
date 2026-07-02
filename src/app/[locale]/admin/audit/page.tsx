import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { ScrollText } from "lucide-react";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function AdminAuditPage() {
  const admin = await requireRole("ADMIN");
  if (admin.role !== "SUPER_ADMIN") redirect(`/${await getLocale()}/admin`);

  const logs = await prisma.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: 300,
    include: { actor: { select: { email: true } } },
  });

  return (
    <div>
      <PageHeader
        eyebrow="Audit log"
        icon={<ScrollText className="h-3.5 w-3.5" />}
        title="Audit log"
        subtitle="Sensitive actions are recorded here."
      />

      <div className="rounded-card mt-6 overflow-x-auto border">
        <table className="w-full text-sm">
          <thead className="bg-muted text-left">
            <tr>
              <th className="px-3 py-2">When</th>
              <th className="px-3 py-2">Actor</th>
              <th className="px-3 py-2">Action</th>
              <th className="px-3 py-2">Target</th>
              <th className="px-3 py-2">Meta</th>
            </tr>
          </thead>
          <tbody>
            {logs.length === 0 ? (
              <tr>
                <td className="text-muted-foreground px-3 py-4" colSpan={5}>
                  No audit entries yet.
                </td>
              </tr>
            ) : (
              logs.map((l) => (
                <tr key={l.id} className="border-t">
                  <td className="px-3 py-2 whitespace-nowrap">
                    {new Date(l.createdAt).toLocaleString()}
                  </td>
                  <td className="px-3 py-2">{l.actor?.email ?? "system"}</td>
                  <td className="px-3 py-2 font-mono text-xs">{l.action}</td>
                  <td className="px-3 py-2 font-mono text-xs">
                    {l.target ?? "—"}
                  </td>
                  <td className="text-muted-foreground px-3 py-2 text-xs">
                    {l.meta ? JSON.stringify(l.meta) : "—"}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
