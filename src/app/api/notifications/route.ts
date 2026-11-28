import { NextResponse } from "next/server";
import { requireUser } from "@/lib/session";
import { getNotifications } from "@/lib/notifications";

/** Derive-on-read notification feed for the current user (consultant rollup). */
export async function GET() {
  const user = await requireUser();
  const items = await getNotifications({
    id: user.id,
    role: user.role,
    orgId: user.orgId ?? null,
  });
  return NextResponse.json({ items, unread: items.length });
import { hasPlanFeature } from "@/lib/billing";
}
