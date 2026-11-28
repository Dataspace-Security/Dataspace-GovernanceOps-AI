import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireOrg } from "@/lib/compliance/tenant";
import { POLICY_TITLES, type PolicyType } from "@/content/policy-templates";
import {
  SEBI_POLICY_TITLES,
  type SebiPolicyType,
} from "@/content/sebi-policy-templates";
import {
  buildPolicyPdf,
  buildPolicyDocx,
  type PolicyFramework,
} from "@/lib/ai/policy-pdf";
import { writeAudit } from "@/lib/audit";
import { hasPlanFeature } from "@/lib/billing";

/** A document's framework is decided by its type — SEBI doc types are the SEBI advisor's. */
function frameworkOf(type: string): PolicyFramework {
  return type in SEBI_POLICY_TITLES ? "sebi_cscrf" : "dpdp";
}

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
function fmtDate(d: Date): string {
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { user, orgId } = await requireOrg();
  const { id } = await params;
  const [policy, org] = await Promise.all([
    prisma.generatedPolicy.findFirst({ where: { id, orgId } }),
    prisma.organization.findUnique({
      where: { id: orgId },
      select: { name: true },
    }),
  ]);
  if (!policy)
    return NextResponse.json({ error: "Not found" }, { status: 404 });

  const format = new URL(req.url).searchParams.get("format") ?? "pdf";
  const framework = frameworkOf(policy.type);
  // Resolve the title from BOTH maps — previously SEBI docs fell back to the
  // generic "Policy" because their types are not in POLICY_TITLES.
  const title =
    POLICY_TITLES[policy.type as PolicyType] ??
    SEBI_POLICY_TITLES[policy.type as SebiPolicyType] ??
    "Policy";
  const input = {
    title,
    framework,
    company: org?.name ?? "Organisation",
    dateStr: fmtDate(policy.createdAt),
    contentMarkdown: policy.content,
  };
  const fileBase = `policy-${policy.type}`;
  await writeAudit(user.id, "ai.policy.export", id, { format, framework });

  if (format === "docx") {
    const buf = buildPolicyDocx(input);
    return new NextResponse(new Uint8Array(buf), {
      headers: {
        "content-type":
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "content-disposition": `attachment; filename="${fileBase}.docx"`,
        "cache-control": "private, no-store",
      },
    });
  }

  const bytes = await buildPolicyPdf(input);
  return new NextResponse(Buffer.from(bytes), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `inline; filename="${fileBase}.pdf"`,
      "cache-control": "private, no-store",
    },
  });
}
