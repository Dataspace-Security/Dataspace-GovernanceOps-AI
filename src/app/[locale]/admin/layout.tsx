import { requireRole } from "@/lib/session";
import { AdminSideNav } from "./AdminSideNav";

export const dynamic = "force-dynamic";

const navItems = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/users", label: "Users" },
  { href: "/admin/auditors", label: "External auditors" },
  { href: "/admin/orgs", label: "Organisations" },
  { href: "/admin/engagements", label: "Engagements", superOnly: true },
  {
    href: "/admin/consultant-licenses",
    label: "Framework Licensing",
    superOnly: true,
  },
  { href: "/admin/content", label: "Content" },
  { href: "/admin/library", label: "Control library" },
  { href: "/admin/regwatch", label: "Regulatory Watch" },
  { href: "/admin/payments", label: "Payments" },
  { href: "/admin/billing", label: "Billing", superOnly: true },
  { href: "/admin/analytics", label: "Analytics" },
  { href: "/admin/audit", label: "Audit log" },
  { href: "/admin/logger", label: "System logs" },
];

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireRole("ADMIN");

  const items = navItems.filter(
    (item) => !item.superOnly || user.role === "SUPER_ADMIN",
  );

  return (
    // Lock the admin shell to the viewport: left rail stays put,
    // only the right content column scrolls.
    <div className="flex h-full min-h-0 flex-col overflow-hidden md:flex-row">
      <AdminSideNav
        title={user.role === "SUPER_ADMIN" ? "Super Admin" : "Admin"}
        items={items}
      />
      <div className="layout-container min-h-0 min-w-0 flex-1 overflow-y-auto py-6 md:py-8">
        {children}
      </div>
    </div>
  );
}
