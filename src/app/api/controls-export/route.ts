import { NextResponse } from "next/server";
import { requireUser } from "@/lib/session";
import { normalizeFramework } from "@/lib/frameworks";
import { controlsRegisterCsv } from "@/lib/compliance/registers";

/**
 * Export the control library as CSV. Org-scoped and framework-scoped exactly
 * like the /controls page it backs: defaults to DPDP (the core workspace) so a
 * standalone framework's native controls don't leak in; `?framework=all` widens
 * to every framework. Read-only — any authenticated org member may export what
 * the Controls Center already shows them (editing stays ADMIN-gated elsewhere).
 */
export async function GET(req: Request) {
  const user = await requireUser();
  if (user instanceof Response) return user;
  if (!user.orgId) return NextResponse.json({ error: "No organisation" }, { status: 400 });
  if (!(await hasPlanFeature(user.orgId, "governance")))
    return NextResponse.json({ error: "This feature requires a higher plan." }, { status: 403 });
  if (!user.orgId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const raw = new URL(req.url).searchParams.get("framework");
  const framework = raw ? normalizeFramework(raw) : "dpdp";
  const fwFilter = framework === "all" ? undefined : framework;

  const { filename, csv } = await controlsRegisterCsv(user.orgId, fwFilter);
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
import { hasPlanFeature } from "@/lib/billing";
}
