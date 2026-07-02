import { NextResponse } from "next/server";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { winAnsi } from "@/lib/pdf/winansi";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { writeAudit } from "@/lib/audit";

type Color = ReturnType<typeof rgb>;

const NAVY = rgb(0.094, 0.157, 0.298);
const GOLD = rgb(0.72, 0.58, 0.27);
const INK = rgb(0.09, 0.11, 0.17);
const MUTED = rgb(0.42, 0.45, 0.52);

const MATURITY_LABEL: Record<string, string> = {
  L1_ad_hoc: "L1 - Ad hoc",
  L2_developing: "L2 - Developing",
  L3_managed: "L3 - Managed",
  L4_measured: "L4 - Measured",
  L5_optimized: "L5 - Optimized",
};

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

// Fold to WinAnsi-safe ASCII so org names pasted from Word never break the
// standard PDF fonts (smart quotes, dashes, accents).
function clean(s: string): string {
  let out = "";
  for (const ch of s.normalize("NFKD")) {
    const cp = ch.codePointAt(0) ?? 0;
    if (cp >= 0x0300 && cp <= 0x036f) continue;
    if (cp === 0x2019 || cp === 0x2018) out += "'";
    else if (cp === 0x201c || cp === 0x201d) out += '"';
    else if (cp >= 0x2010 && cp <= 0x2015) out += "-";
    else if (cp >= 0x20 && cp <= 0x7e) out += ch;
    else if (cp === 0x00a0) out += " ";
    else out += cp > 0x7e ? " " : ch;
  }
  return out.replace(/ {2,}/g, " ").trim();
}

/** Organisation DPDP Readiness Certificate (landscape PDF) from the latest assessment. */
export async function GET() {
  const { user, orgId } = await requireOrg();
  const org = await prisma.organization.findUnique({ where: { id: orgId } });
  const assessment = await prisma.assessment.findFirst({
    where: { orgId },
    orderBy: { createdAt: "desc" },
    include: { companyProfile: { select: { name: true } } },
  });
  if (!org || !assessment) {
    return NextResponse.json({ error: "No assessment yet" }, { status: 404 });
  }

  const W = 842;
  const H = 595;
  const cx = W / 2;
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([W, H]);
  const serif = await pdf.embedFont(StandardFonts.TimesRoman);
  const serifBold = await pdf.embedFont(StandardFonts.TimesRomanBold);
  const serifItalic = await pdf.embedFont(StandardFonts.TimesRomanItalic);
  const sans = await pdf.embedFont(StandardFonts.Helvetica);
  const sansBold = await pdf.embedFont(StandardFonts.HelveticaBold);

  const tw = (s: string, size: number, f = serif) =>
    f.widthOfTextAtSize(winAnsi(clean(s)), size);
  const center = (s: string, y: number, size: number, f = serif, color = INK) =>
    page.drawText(winAnsi(clean(s)), {
      x: cx - tw(s, size, f) / 2,
      y,
      size,
      font: f,
      color,
    });
  const at = (
    s: string,
    x: number,
    y: number,
    size: number,
    f = serif,
    color = INK,
  ) => page.drawText(winAnsi(clean(s)), { x, y, size, font: f, color });
  const hline = (x1: number, x2: number, y: number, color: Color, t = 0.6) =>
    page.drawLine({
      start: { x: x1, y },
      end: { x: x2, y },
      color,
      thickness: t,
    });

  // Letter-spaced small caps (Helvetica) for eyebrow/labels.
  const spacedCenter = (
    s: string,
    y: number,
    size: number,
    gap: number,
    color: Color,
  ) => {
    const chars = winAnsi(clean(s)).toUpperCase().split("");
    const total = chars.reduce(
      (w, c) => w + sansBold.widthOfTextAtSize(c, size) + gap,
      -gap,
    );
    let x = cx - total / 2;
    for (const c of chars) {
      page.drawText(c, { x, y, size, font: sansBold, color });
      x += sansBold.widthOfTextAtSize(c, size) + gap;
    }
  };

  // ── Frame: triple rule (navy / gold / navy) + corner studs ──
  page.drawRectangle({
    x: 20,
    y: 20,
    width: W - 40,
    height: H - 40,
    borderColor: NAVY,
    borderWidth: 2.5,
  });
  page.drawRectangle({
    x: 28,
    y: 28,
    width: W - 56,
    height: H - 56,
    borderColor: GOLD,
    borderWidth: 1.2,
  });
  page.drawRectangle({
    x: 33,
    y: 33,
    width: W - 66,
    height: H - 66,
    borderColor: NAVY,
    borderWidth: 0.5,
  });
  for (const [x, y] of [
    [28, 28],
    [W - 28, 28],
    [28, H - 28],
    [W - 28, H - 28],
  ] as const) {
    page.drawRectangle({
      x: x - 4,
      y: y - 4,
      width: 8,
      height: 8,
      color: GOLD,
      rotate: undefined,
    });
  }

  // ── Masthead ──
  spacedCenter("Dataspace GovernanceOps AI", 528, 10, 2, GOLD);
  hline(cx - 70, cx + 70, 520, GOLD, 0.8);

  center("Certificate of Readiness", 470, 33, serifBold, NAVY);
  center(
    "Digital Personal Data Protection Act, 2023",
    446,
    12.5,
    serifItalic,
    MUTED,
  );

  // ── Recipient ──
  center("This is to certify that", 406, 13, serifItalic, MUTED);
  center(org.name, 372, 26, serifBold, INK);
  const nameW = Math.min(tw(org.name, 26, serifBold) + 60, W - 140);
  hline(cx - nameW / 2, cx + nameW / 2, 360, GOLD, 0.8);
  center(
    `has completed a DPDP Act, 2023 readiness assessment (${assessment.companyProfile.name}),`,
    336,
    12,
    serif,
    MUTED,
  );
  center(
    "demonstrating the cyber-governance posture certified below.",
    320,
    12,
    serif,
    MUTED,
  );

  // ── Score medallion (sealed) ──
  const my = 218;
  const R = 60;
  page.drawCircle({ x: cx, y: my, size: R, borderColor: NAVY, borderWidth: 3 });
  page.drawCircle({
    x: cx,
    y: my,
    size: R - 7,
    borderColor: GOLD,
    borderWidth: 1.2,
  });
  center(`${assessment.readinessScore}%`, my - 6, 40, serifBold, NAVY);
  spacedCenter("Readiness Score", my - 28, 7, 1.5, MUTED);

  // Maturity ribbon line under the seal.
  center(
    `Maturity ${MATURITY_LABEL[assessment.maturityLevel] ?? assessment.maturityLevel}`,
    132,
    13,
    serifBold,
    NAVY,
  );

  // ── Footer: signatory (left) · date (right) · cert no + disclaimer ──
  const issued = new Date();
  const issuedStr = `${issued.getUTCDate()} ${MONTHS[issued.getUTCMonth()]} ${issued.getUTCFullYear()}`;
  const certNo = `DSP-DPDP-${assessment.id.slice(-6).toUpperCase()}`;

  hline(95, 255, 100, INK, 0.6);
  at("Dataspace GovernanceOps AI", 95, 86, 11, serifBold, INK);
  at("ISSUING PLATFORM", 95, 74, 7, sans, MUTED);

  hline(W - 255, W - 95, 100, INK, 0.6);
  at(issuedStr, W - 255, 86, 11, serifBold, INK);
  at("DATE OF ISSUE", W - 255, 74, 7, sans, MUTED);

  center(`Certificate No. ${certNo}`, 56, 9, sans, MUTED);
  center(
    "Awareness & readiness tooling, not legal advice.",
    44,
    8.5,
    serifItalic,
    MUTED,
  );

  const bytes = await pdf.save();
  await writeAudit(user.id, "compliance.readiness.cert", orgId, { certNo });
  return new NextResponse(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="dpdp-readiness-${org.name.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.pdf"`,
      "cache-control": "private, no-store",
    },
  });
}
