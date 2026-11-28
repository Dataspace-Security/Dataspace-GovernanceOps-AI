import { NextResponse } from "next/server";
import { requireOrg } from "@/lib/compliance/tenant";
import { prisma } from "@/lib/prisma";

type Group = {
  key: string;
  label: string;
  items: { label: string; href: string }[];
};

/**
 * Global search across controls (library), vendors, policies and risks. Org-scoped
 * for org-owned entities; per-group capped. Powers the top-bar search box.
 */
export async function GET(req: Request) {
  const { orgId } = await requireOrg();
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim();
  if (q.length < 2) return NextResponse.json({ groups: [] });

  const contains = { contains: q, mode: "insensitive" as const };

  const [controls, vendors, policies, risks] = await Promise.all([
    prisma.universalControl.findMany({
      where: { OR: [{ title: contains }, { code: contains }] },
      take: 5,
      select: { code: true, title: true },
    }),
    prisma.vendor.findMany({
      where: { orgId, name: contains },
      take: 5,
      select: { id: true, name: true },
    }),
    prisma.generatedPolicy.findMany({
      where: { orgId },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: { id: true, type: true },
    }),
    prisma.remediationTask.findMany({
      where: { orgId, title: contains },
      take: 5,
      select: { id: true, title: true },
    }),
  ]);

  const groups: Group[] = [];
  if (controls.length)
    groups.push({
      key: "controls",
      label: "Controls",
      items: controls.map((c) => ({
        label: `${c.code} · ${c.title}`,
        href: "/compliance",
      })),
    });
  if (vendors.length)
    groups.push({
      key: "vendors",
      label: "Vendors",
      items: vendors.map((v) => ({ label: v.name, href: "/governance" })),
    });
  const policyMatches = policies.filter((p) =>
    p.type.toLowerCase().includes(q.toLowerCase()),
  );
  if (policyMatches.length)
    groups.push({
      key: "policies",
      label: "Policies",
      items: policyMatches
        .slice(0, 5)
        .map((p) => ({ label: p.type, href: "/ai" })),
    });
  if (risks.length)
    groups.push({
      key: "risks",
      label: "Risks",
      items: risks.map((r) => ({ label: r.title, href: "/action-center" })),
    });

  return NextResponse.json({ groups });
import { hasPlanFeature } from "@/lib/billing";
}
