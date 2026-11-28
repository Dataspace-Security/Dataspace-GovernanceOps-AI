import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { hasFrameworkEntitlement } from "@/lib/entitlements";
import { ISO_27001_ANNEX_A } from "@/lib/iso/catalog";
import { getOrgConnectorEvidence } from "@/lib/connectors/queries";
import { getProvider } from "@/lib/connectors/registry";
import { connectorProvenanceNote } from "@/lib/connectors/provenance";
import { writeAudit } from "@/lib/audit";

const VALID_CODES = new Set(ISO_27001_ANNEX_A.map((c) => c.code));

const schema = z.object({
  controlCode: z.string().refine((c) => VALID_CODES.has(c), "Unknown control"),
  // Required for manual evidence; ignored when attaching connector evidence.
  label: z.string().trim().min(1).max(200).optional(),
  // http(s) only — reject javascript:/data:/etc. (the link is rendered clickable).
  url: z
    .string()
    .trim()
    .max(2000)
    .url()
    .refine((u) => /^https?:\/\//i.test(u), "Must be an http(s) URL")
    .optional()
    .or(z.literal("")),
  note: z.string().trim().max(1000).optional(),
  /** Next-review / expiry date (strictly YYYY-MM-DD) — drives freshness flags. */
  validUntil: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD")
    .optional()
    .nullable(),
  /** Attach evidence already collected by one of the org's connectors. */
  connectorEvidenceId: z.string().trim().optional(),
});

/**
 * Attach evidence to an Annex A control. Either a manual reference (label +
 * optional link/expiry) or one of the org's connector-collected Evidence rows
 * (by connectorEvidenceId). Org-scoped + entitlement-gated.
 */
export async function POST(req: Request) {
  try {
    const { user, orgId } = await requireOrg();
    if (!(await hasFrameworkEntitlement(orgId, "iso_27001"))) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const parsed = schema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid input" }, { status: 422 });
    }
    const d = parsed.data;

    // ── Connector-sourced evidence ──
    if (d.connectorEvidenceId) {
      const ev = await getOrgConnectorEvidence(orgId, d.connectorEvidenceId);
      if (!ev) {
        return NextResponse.json(
          { error: "Connector evidence not found" },
          { status: 404 },
        );
      }
      const providerLabel = getProvider(ev.source)?.label ?? ev.source;
      const created = await prisma.isoControlEvidence.create({
        data: {
          orgId,
          controlCode: d.controlCode,
          label: ev.fileName ?? `${providerLabel} evidence`,
          url: null, // connector evidence has no public click-through URL
          note: connectorProvenanceNote(
            providerLabel,
            ev.uploadedAt.toISOString().slice(0, 10),
            ev.note,
          ),
          source: ev.source,
          reviewedAt: ev.uploadedAt,
          validUntil: d.validUntil ? new Date(d.validUntil) : null,
        },
        select: { id: true },
      });
      await writeAudit(user.id, "iso.soa.evidence.add", d.controlCode, {
        orgId,
        source: ev.source,
      });
      return NextResponse.json({ ok: true, id: created.id }, { status: 201 });
    }

    // ── Manual reference ──
    if (!d.label) {
      return NextResponse.json(
        { error: "A label is required." },
        { status: 422 },
      );
    }
    const created = await prisma.isoControlEvidence.create({
      data: {
        orgId,
        controlCode: d.controlCode,
        label: d.label,
        url: d.url || null,
        note: d.note || null,
        source: "manual",
        reviewedAt: new Date(),
        validUntil: d.validUntil ? new Date(d.validUntil) : null,
      },
      select: { id: true },
    });
    await writeAudit(user.id, "iso.soa.evidence.add", d.controlCode, { orgId });
    return NextResponse.json({ ok: true, id: created.id }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Evidence add failed";
    console.error("[iso-evidence] POST failed:", message, err);
    return NextResponse.json({ error: message }, { status: 500 });
import { hasPlanFeature } from "@/lib/billing";
  }
}
