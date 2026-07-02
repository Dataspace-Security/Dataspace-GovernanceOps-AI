import { NextResponse } from "next/server";
import { requireUser } from "@/lib/session";
import { hasRole } from "@/lib/utils";
import { consentRegisterCsv } from "@/lib/compliance/registers";

/** CSV export of the consent ledger (Admin, for audits). */
export async function GET() {
  const user = await requireUser();
  if (!user.orgId || !hasRole(user.role, "ADMIN")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { filename, csv } = await consentRegisterCsv(user.orgId);
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
