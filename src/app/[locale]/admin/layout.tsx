import { requireRole } from "@/lib/session";
import { Link } from "@/i18n/navigation";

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
  { href: "/admin/licenses", label: "Licenses" },
  { href: "/admin/content", label: "Content" },
  { href: "/admin/library", label: "Control library" },
  { href: "/admin/regwatch", label: "Regulatory Watch" },
  { href: "/admin/payments", label: "Payments" },
  { href: "/admin/analytics", label: "Analytics" },
  { href: "/admin/audit", label: "Audit log" },
  { href: "/admin/logger", label: "System logs" },
];

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Admins and Super Admins only. Super-Admin-only sections are further
  // guarded inside their own pages.
  const user = await requireRole("ADMIN");

  return (
    <div className="layout-container flex flex-col gap-6 py-8 md:flex-row">
      <aside className="md:w-56 md:shrink-0">
        <p className="text-muted-foreground mb-3 px-3 text-xs font-semibold tracking-wide uppercase">
          {user.role === "SUPER_ADMIN" ? "Super Admin" : "Admin"}
        </p>
        <nav className="flex flex-col gap-1">
          {navItems
            .filter((item) => !item.superOnly || user.role === "SUPER_ADMIN")
            .map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="hover:bg-muted rounded-md px-3 py-2 text-sm"
              >
                {item.label}
              </Link>
            ))}
        </nav>
      </aside>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
