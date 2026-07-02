import { NextResponse } from "next/server";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { winAnsi } from "@/lib/pdf/winansi";
import { prisma } from "@/lib/prisma";
import { requireConsultant } from "@/lib/consultant";
import { canAccessClient } from "@/lib/consultant-rbac";
import { buildReportModel } from "@/lib/compliance/report";
import { writeAudit } from "@/lib/audit";

const INK = rgb(0.06, 0.09, 0.16);
const MUTED = rgb(0.4, 0.45, 0.5);
const VIOLET = rgb(0.337, 0.141, 0.816);

function clean(s: string) {
  return s
    .replace(/₹/g, "Rs ")
    .replace(/[–—]/g, "-")
    .replace(/[•]/g, "-")
    .replace(/[^\x00-\xFF]/g, "");
}

/** White-label executive report for a client (engagement-checked). */
export async function GET(
  req: Request,
  { params }: { params: Promise<{ orgId: string }> },
) {
  const user = await requireConsultant();
  const { orgId } = await params;

  const ids =
    user.role === "SUPER_ADMIN"
      ? [orgId]
      : (
          await prisma.clientEngagement.findMany({
            where: { consultantUserId: user.id },
            select: { clientOrgId: true },
          })
        ).map((e) => e.clientOrgId);
  if (!canAccessClient(user.role, ids, orgId)) {
    return NextResponse.json({ error: "No engagement" }, { status: 403 });
  }

  const assessmentId = new URL(req.url).searchParams.get("assessmentId");
  if (!assessmentId) {
    return NextResponse.json(
      { error: "assessmentId required" },
      { status: 422 },
    );
  }
  const m = await buildReportModel(assessmentId, orgId);
  if (!m) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const pdf = await PDFDocument.create();
  let page = pdf.addPage([595, 842]);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  let y = 792;
  const text = (s: string, size: number, f = font, color = INK) => {
    if (y < 60) {
      page = pdf.addPage([595, 842]);
      y = 792;
    }
    page.drawText(winAnsi(clean(s)), { x: 50, y, size, font: f, color });
    y -= size + 6;
  };

  text("DPDP Compliance Report", 20, bold, VIOLET);
  text(m.company, 14, bold);
  text(
    `${m.roleLabel}  ·  ${m.generatedAt.toISOString().slice(0, 10)}`,
    9,
    font,
    MUTED,
  );
  text(
    `Prepared by ${user.name ?? "Consultant"} (managed compliance)`,
    9,
    font,
    MUTED,
  );
  y -= 6;
  text(`Readiness: ${m.readiness}%  (${m.maturityLabel})`, 16, bold, VIOLET);
  text(
    `Effort ${m.effort ?? "-"} · Timeline ${m.estimatedDays ?? "-"} days · Budget ${m.budgetBand ?? "-"}`,
    10,
  );
  text(
    `Open gaps ${m.counts.openGaps} · Blocked ${m.counts.blocked} · Controls ${m.counts.controls}`,
    10,
  );
  y -= 6;
  text("Top risks", 12, bold);
  if (!m.topRisks.length) text("None open.", 10, font, MUTED);
  for (const r of m.topRisks)
    text(`- [${r.rating.toUpperCase()}] ${r.control}`, 10);
  y -= 6;
  text("Management action plan", 12, bold);
  for (const e of m.actionPlan.slice(0, 12))
    text(
      `- [${e.priority}] ${e.activity} (${e.ownerRole ?? "owner TBD"}, ${e.dueInDays}d)`,
      9,
    );
  y -= 8;
  text("Awareness & readiness tooling, not legal advice.", 8, font, MUTED);

  const bytes = await pdf.save();
  await writeAudit(user.id, "consultant.report", orgId, { assessmentId });
  return new NextResponse(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="whitelabel-${m.company.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.pdf"`,
      "cache-control": "private, no-store",
    },
  });
}
