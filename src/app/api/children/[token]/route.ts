import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { rateLimit, clientIp } from "@/lib/rateLimit";
import { isMinor } from "@/lib/governance/children";
import { getOrgByChildrenToken } from "@/lib/governance/children-queries";

/**
 * Public age-gate → guardian verifiable-consent capture (DPDP §9; CHL). No auth:
 * a guardian provides the child's date of birth (age-gate) and, if the child is
 * a minor, a verifiable-consent declaration. Rate-limited; the child's DOB is
 * used only to gate and is NEVER stored.
 */
const schema = z.object({
  dob: z.string().min(4).max(40), // ISO date; used to age-gate, not stored
  childRef: z.string().max(200).optional().nullable(),
  childName: z.string().max(160).optional().nullable(),
  guardianName: z.string().min(1).max(160),
  guardianEmail: z.string().max(200).optional().nullable(),
  relationship: z.string().max(80).optional().nullable(),
  purpose: z.string().max(300).optional().nullable(),
  declaration: z.literal(true),
});

export async function POST(
  req: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;

  if (!rateLimit(`children:${clientIp(req)}`, 20, 60_000).ok) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }
  const org = await getOrgByChildrenToken(token);
  if (!org) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 422 });
  }
  const d = parsed.data;

  const now = new Date();
  const dob = new Date(d.dob);
  // Reject unparseable or future dates of birth.
  if (Number.isNaN(dob.getTime()) || dob.getTime() > now.getTime()) {
    return NextResponse.json({ error: "Invalid date" }, { status: 422 });
  }
  // Adults don't need guardian consent — tell the client so it can proceed.
  if (!isMinor(dob, now)) {
    return NextResponse.json({ ok: true, minor: false });
  }

  // A public self-declaration is captured as PENDING — it isn't a "verifiable"
  // §9(1) method until an admin confirms it (verificationStrength: basic).
  await prisma.guardianConsent.create({
    data: {
      orgId: org.orgId,
      childRef: d.childRef?.trim() || `child-${randomUUID().slice(0, 8)}`,
      childName: d.childName?.trim() || null,
      guardianName: d.guardianName.trim(),
      guardianEmail: d.guardianEmail?.trim() || null,
      relationship: d.relationship?.trim() || null,
      purpose: d.purpose?.trim() || null,
      method: "self_declared",
      status: "pending",
      source: "public",
    },
  });
  return NextResponse.json({ ok: true, minor: true });
}
