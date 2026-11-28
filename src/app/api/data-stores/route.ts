import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { hasRole } from "@/lib/utils";
import { syncDataStoreEvidence } from "@/lib/governance/program-evidence";

/**
 * Data Store register CRUD (Sprint 39). Admin + governance org. A store's
 * data categories carry the sensitive / children's-data flags that drive the
 * risk score; on create/update we replace the category set wholesale.
 */
const STORE_TYPES = [
  "database",
  "object_storage",
  "saas",
  "file_share",
  "spreadsheet",
] as const;

const schema = z.object({
  name: z.string().min(1).max(200),
  type: z.enum(STORE_TYPES),
  region: z.string().max(80).optional(),
  environment: z.enum(["prod", "staging", "dev"]).default("prod"),
  encryptionAtRest: z.boolean().default(false),
  retentionDays: z.number().int().positive().max(36500).nullable().optional(),
  categories: z.array(z.string().min(1).max(120)).max(40).default([]),
  sensitive: z.boolean().default(false),
  childrensData: z.boolean().default(false),
});

async function requireAdminOrg() {
  const user = await requireUser();
  if (user instanceof Response) return user;
  if (!user.orgId) return NextResponse.json({ error: "No organisation" }, { status: 400 });
  if (!(await hasPlanFeature(user.orgId, "governance")))
    return NextResponse.json({ error: "This feature requires a higher plan." }, { status: 403 });
  if (!user.orgId || !hasRole(user.role, "ADMIN")) return null;
  return user;
}

function categoryRows(
  categories: string[],
  sensitive: boolean,
  childrensData: boolean,
) {
  const clean = [...new Set(categories.map((c) => c.trim()).filter(Boolean))];
  return clean.map((category) => ({ category, sensitive, childrensData }));
}

export async function POST(req: Request) {
  const user = await requireAdminOrg();
  if (!user) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 422 });
  }
  const d = parsed.data;
  const store = await prisma.dataStore.create({
    data: {
      orgId: user.orgId!,
      name: d.name,
      type: d.type,
      region: d.region || null,
      environment: d.environment,
      encryptionAtRest: d.encryptionAtRest,
      retentionDays: d.retentionDays ?? null,
      categories: {
        create: categoryRows(d.categories, d.sensitive, d.childrensData),
      },
    },
  });
  await prisma.auditLog.create({
    data: { actorId: user.id, action: "data-store.create", target: store.id },
  });
  await syncDataStoreEvidence(user.orgId!);
  return NextResponse.json({ ok: true, id: store.id });
}

export async function PATCH(req: Request) {
  const user = await requireAdminOrg();
  if (!user) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 422 });
  }
  // Tenant guard: the store must belong to this admin's org.
  const existing = await prisma.dataStore.findFirst({
    where: { id, orgId: user.orgId! },
    select: { id: true },
  });
  if (!existing)
    return NextResponse.json({ error: "Not found" }, { status: 404 });

  const d = parsed.data;
  await prisma.$transaction([
    prisma.dataStoreCategory.deleteMany({ where: { dataStoreId: id } }),
    prisma.dataStore.update({
      where: { id },
      data: {
        name: d.name,
        type: d.type,
        region: d.region || null,
        environment: d.environment,
        encryptionAtRest: d.encryptionAtRest,
        retentionDays: d.retentionDays ?? null,
        categories: {
          create: categoryRows(d.categories, d.sensitive, d.childrensData),
        },
      },
    }),
  ]);
  await prisma.auditLog.create({
    data: { actorId: user.id, action: "data-store.update", target: id },
  });
  await syncDataStoreEvidence(user.orgId!);
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const user = await requireAdminOrg();
  if (!user) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
  const existing = await prisma.dataStore.findFirst({
    where: { id, orgId: user.orgId! },
    select: { id: true },
  });
  if (!existing)
    return NextResponse.json({ error: "Not found" }, { status: 404 });

  await prisma.dataStore.delete({ where: { id } });
  await prisma.auditLog.create({
    data: { actorId: user.id, action: "data-store.delete", target: id },
  });
  await syncDataStoreEvidence(user.orgId!);
  return NextResponse.json({ ok: true });
import { hasPlanFeature } from "@/lib/billing";
}
