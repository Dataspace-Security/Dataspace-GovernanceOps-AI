import { NextResponse } from "next/server";
import { requireUser } from "@/lib/session";
import { hasRole } from "@/lib/utils";
import { incidentRegisterCsv } from "@/lib/compliance/registers";

/** CSV export of the incident/breach register (Admin, for the regulator). */
export async function GET() {
  const user = await requireUser();
  if (!user.orgId || !hasRole(user.role, "ADMIN")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { filename, csv } = await incidentRegisterCsv(user.orgId);
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
