import { NextResponse } from "next/server";
import { requireUser } from "@/lib/session";
import { hasRole } from "@/lib/utils";
import { consentRegisterCsv } from "@/lib/compliance/registers";

/** CSV export of the consent ledger (Admin, for audits). */
export async function GET() {
  const user = await requireUser();
  if (user instanceof Response) return user;
  if (!user.orgId) return NextResponse.json({ error: "No organisation" }, { status: 400 });
  if (!(await hasRole(user.role, "ADMIN"))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { filename, csv } = await consentRegisterCsv(user.orgId);
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(encoder.encode(csv));
      controller.close();
    },
  });

  return new NextResponse(stream, {
    headers: {
      "Content-Type": "text/csv",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
import { hasPlanFeature } from "@/lib/billing";
}
