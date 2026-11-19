import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApi } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { writeAudit } from "@/lib/audit";

// Super-Admin management of the universal control library: frameworks, controls,
// plans and framework ↔ control crosswalk mappings.  All mutations are audited.

const framework = z.object({
  entity: z.literal("framework"),
  id: z.string().min(1),
  isActive: z.boolean().optional(),
  planTier: z.string().nullable().optional(),
});

const control = z.object({
  entity: z.literal("control"),
  id: z.string().min(1),
  title: z.string().min(1).optional(),
  riskWeight: z.number().int().min(1).max(5).optional(),
});

const createControl = z.object({
  entity: z.literal("create_control"),
  code: z.string().min(1).max(50),
  title: z.string().min(1).max(200),
  category: z.string().min(1).max(100).optional(),
  description: z.string().optional(),
  riskWeight: z.number().int().min(1).max(5).optional(),
  frameworkIds: z.array(z.string().uuid()).optional(),
  reference: z.string().optional(),
  weight: z.number().int().min(1).max(5).optional(),
});

const createMapping = z.object({
  entity: z.literal("create_mapping"),
  controlId: z.string().uuid(),
  frameworkId: z.string().uuid(),
  reference: z.string().optional(),
  weight: z.number().int().min(1).max(5).optional(),
});

const plan = z.object({
  entity: z.literal("plan"),
  id: z.string().min(1),
  priceMonthly: z.number().int().min(0).optional(),
  priceAnnual: z.number().int().min(0).optional(),
  seatLimit: z.number().int().min(1).optional(),
});

const schema = z.discriminatedUnion("entity", [
  framework,
  control,
  createControl,
  createMapping,
  plan,
]);

export async function PATCH(req: Request) {
  const auth = await requireAdminApi("SUPER_ADMIN");
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const admin = auth.user;
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  }
  const data = parsed.data;

  // ─── Create control ───────────────────────────────────────────────
  if (data.entity === "create_control") {
    // Guard against duplicate codes (case-sensitive unique on `code`).
    const dup = await prisma.universalControl.findUnique({
      where: { code: data.code },
      select: { id: true },
    });
    if (dup) {
      return NextResponse.json(
        { error: `Control code "${data.code}" already exists` },
        { status: 409 },
      );
    }

    const created = await prisma.universalControl.create({
      data: {
        code: data.code,
        title: data.title,
        category: data.category ?? "Uncategorized",
        description: data.description ?? "",
        riskWeight: data.riskWeight ?? 1,
        applicabilityRules: { always: true },
      },
      select: { id: true, code: true, title: true, category: true },
    });

    // Optionally map to frameworks in a single transaction.
    if (data.frameworkIds?.length) {
      await prisma.$transaction(
        data.frameworkIds.map((fid) =>
          prisma.frameworkMapping.create({
            data: {
              universalControlId: created.id,
              frameworkId: fid,
              reference: data.reference ?? data.code,
              weight: data.weight ?? 1,
            },
          }),
        ),
      );
    }

    await writeAudit(admin.id, "admin.library.create_control", created.id, {
      code: created.code,
      frameworkIds: data.frameworkIds,
    });
    return NextResponse.json(created, { status: 201 });
  }

  // ─── Create crosswalk mapping ─────────────────────────────────────
  if (data.entity === "create_mapping") {
    const mapping = await prisma.frameworkMapping.create({
      data: {
        universalControlId: data.controlId,
        frameworkId: data.frameworkId,
        reference: data.reference ?? "",
        weight: data.weight ?? 1,
      },
      select: { id: true, universalControlId: true, frameworkId: true },
    });
    await writeAudit(admin.id, "admin.library.create_mapping", mapping.id, {
      controlId: data.controlId,
      frameworkId: data.frameworkId,
    });
    return NextResponse.json(mapping, { status: 201 });
  }

  // ─── Update existing entities (framework / control / plan) ─────────
  const exists =
    data.entity === "framework"
      ? await prisma.framework.findUnique({
          where: { id: data.id },
          select: { id: true },
        })
      : data.entity === "control"
        ? await prisma.universalControl.findUnique({
            where: { id: data.id },
            select: { id: true },
          })
        : await prisma.plan.findUnique({
            where: { id: data.id },
            select: { id: true },
          });
  if (!exists) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (data.entity === "framework") {
    const updated = await prisma.framework.update({
      where: { id: data.id },
      data: {
        ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
        ...(data.planTier !== undefined ? { planTier: data.planTier } : {}),
      },
      select: { id: true, key: true, isActive: true, planTier: true },
    });
    await writeAudit(admin.id, "admin.library.framework", data.id, {
      isActive: updated.isActive,
      planTier: updated.planTier,
    });
    return NextResponse.json(updated);
  }

  if (data.entity === "control") {
    const updated = await prisma.universalControl.update({
      where: { id: data.id },
      data: {
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.riskWeight !== undefined
          ? { riskWeight: data.riskWeight }
          : {}),
      },
      select: { id: true, code: true, title: true, riskWeight: true },
    });
    await writeAudit(admin.id, "admin.library.control", data.id, {
      title: updated.title,
      riskWeight: updated.riskWeight,
    });
    return NextResponse.json(updated);
  }

  const updated = await prisma.plan.update({
    where: { id: data.id },
    data: {
      ...(data.priceMonthly !== undefined
        ? { priceMonthly: data.priceMonthly }
        : {}),
      ...(data.priceAnnual !== undefined
        ? { priceAnnual: data.priceAnnual }
        : {}),
      ...(data.seatLimit !== undefined ? { seatLimit: data.seatLimit } : {}),
    },
    select: {
      id: true,
      key: true,
      priceMonthly: true,
      priceAnnual: true,
      seatLimit: true,
    },
  });
  await writeAudit(admin.id, "admin.library.plan", data.id, {
    priceMonthly: updated.priceMonthly,
    priceAnnual: updated.priceAnnual,
    seatLimit: updated.seatLimit,
  });
  return NextResponse.json(updated);
}
