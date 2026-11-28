import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { hasRole } from "@/lib/utils";
import { getProvider, type EvidenceDraft } from "@/lib/connectors/registry";
import {
  runConnectorSync,
  NoEvidenceSourceError,
} from "@/lib/connectors/sync";

const schema = z.object({
  action: z.enum(["connect", "disconnect", "sync", "import"]),
  provider: z.string().min(1),
  csv: z.string().max(20000).optional(),
});

/** Parse "label,category" CSV lines into evidence drafts. */
function parseCsv(csv: string): EvidenceDraft[] {
  return csv
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((line) => {
      const [label, categoryHint = "governance"] = line
        .split(",")
        .map((s) => s.trim());
      return { label, categoryHint };
    })
    .filter((d) => d.label);
}

export async function POST(req: Request) {
  const user = await requireUser();
  if (user instanceof Response) return user;
  if (!user.orgId) return NextResponse.json({ error: "No organisation" }, { status: 400 });
  if (!(await hasPlanFeature(user.orgId, "governance")))
    return NextResponse.json({ error: "This feature requires a higher plan." }, { status: 403 });
  if (!user.orgId || !hasRole(user.role, "ADMIN")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 422 });
  }
  const { action, provider, csv } = parsed.data;
  if (!getProvider(provider)) {
    return NextResponse.json({ error: "Unknown provider" }, { status: 404 });
  }

  const orgId = user.orgId;
  await prisma.auditLog.create({
    data: {
      actorId: user.id,
      action: `integration.${action}`,
      target: provider,
    },
  });

  if (action === "connect") {
    await prisma.connector.upsert({
      where: { orgId_provider: { orgId, provider } },
      update: { status: "mock" },
      create: { orgId, provider, status: "mock" },
    });
    return NextResponse.json({ ok: true, status: "mock" });
  }

  if (action === "disconnect") {
    await prisma.connector
      .delete({ where: { orgId_provider: { orgId, provider } } })
      .catch(() => null);
    return NextResponse.json({ ok: true });
  }

  // sync | import → run a connector sync (manual CSV drafts, or a live API
  // pull when connected). API-14: when there is no real source (not
  // connected and the simulated fallback is disabled — always in
  // production) the run is recorded as an error and nothing is written.
  const drafts = action === "import" && csv ? parseCsv(csv) : undefined;
  try {
    const result = await runConnectorSync(orgId, provider, drafts);
    return NextResponse.json({ ok: true, ...result });
  } catch (e) {
    if (e instanceof NoEvidenceSourceError) {
      return NextResponse.json(
        {
          ok: false,
          error: e.message,
          simulated: false,
        },
        { status: 409 },
      );
    }
    throw e;
import { hasPlanFeature } from "@/lib/billing";
  }
}
