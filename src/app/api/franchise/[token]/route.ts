import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { FRANCHISE_ATTESTATION_ITEMS } from "@/lib/campaign/token";
import { rateLimit, clientIp } from "@/lib/rateLimit";

/**
 * Public, token-scoped franchise self-attestation (EN-5/EN-2). No login: a
 * franchise opens its unique campaign link, sees the checklist, and submits.
 * The token maps to exactly one CampaignRecipient (one franchise), so there is
 * no cross-tenant exposure.
 */

async function loadRecipient(token: string) {
  return prisma.campaignRecipient.findUnique({
    where: { token },
    include: {
      campaign: {
        select: { orgId: true, status: true, name: true, dueAt: true },
      },
    },
  });
}

export async function GET(
  req: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const limit = rateLimit(`franchise:${clientIp(req)}`, 30, 60_000);
  if (!limit.ok) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }
  const { token } = await params;
  const r = await loadRecipient(token);
  if (!r || r.campaign.status === "closed")
    return NextResponse.json({ error: "Link not found" }, { status: 404 });

  // Mark opened on first view (atomic: only flips a still-"sent" recipient,
  // never downgrades a submitted one).
  await prisma.campaignRecipient.updateMany({
    where: { id: r.id, status: "sent" },
    data: { status: "opened", openedAt: new Date() },
  });

  // Vendor is org-scoped to the campaign's org (defence in depth).
  const vendor = await prisma.vendor.findFirst({
    where: { id: r.vendorId, orgId: r.campaign.orgId },
    select: { name: true },
  });

  return NextResponse.json({
    campaignName: r.campaign.name,
    franchiseName: vendor?.name ?? "Franchise",
    items: FRANCHISE_ATTESTATION_ITEMS,
    alreadySubmitted: r.status === "submitted",
  });
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const limit = rateLimit(`franchise:${clientIp(req)}`, 10, 60_000);
  if (!limit.ok) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }
  const { token } = await params;
  const r = await loadRecipient(token);
  if (!r || r.campaign.status === "closed")
    return NextResponse.json({ error: "Link not found" }, { status: 404 });
  if (r.status === "submitted")
    return NextResponse.json({ error: "Already submitted" }, { status: 409 });

  const body = await req.json().catch(() => ({}));

  // Reconstruct answers from the known checklist keys only — never persist
  // arbitrary client JSON.
  const raw =
    body.answers && typeof body.answers === "object" ? body.answers : {};
  const answers = Object.fromEntries(
    FRANCHISE_ATTESTATION_ITEMS.map((it) => [it.key, !!raw[it.key]]),
  );

  // Accept only a well-formed http(s) evidence URL.
  let documentUrl: string | null = null;
  if (typeof body.documentUrl === "string" && body.documentUrl.trim()) {
    try {
      const u = new URL(body.documentUrl.trim());
      if (u.protocol === "http:" || u.protocol === "https:")
        documentUrl = u.toString();
    } catch {
      documentUrl = null;
    }
  }

  const now = new Date();
  // Atomic idempotency gate: only the first concurrent request flips the
  // recipient to submitted; the rest get count 0 → 409 (no duplicate attestation).
  const claim = await prisma.campaignRecipient.updateMany({
    where: { id: r.id, status: { not: "submitted" } },
    data: { status: "submitted", submittedAt: now },
  });
  if (claim.count === 0)
    return NextResponse.json({ error: "Already submitted" }, { status: 409 });

  await prisma.franchiseAttestation.create({
    data: {
      orgId: r.campaign.orgId,
      vendorId: r.vendorId,
      answers,
      evidenceUrls: documentUrl ? [documentUrl] : [],
      status: "submitted",
      submittedAt: now,
      dueAt: r.campaign.dueAt,
    },
  });

  return NextResponse.json({ ok: true });
}
