import { NextResponse } from "next/server";
import { z } from "zod";
import { queryLoggerEvents, type LoggerEventType } from "@/lib/logger-events";
import { requireAdminApi } from "@/lib/admin";

const schema = z.object({
  type: z
    .enum(["audit", "dsr", "incident", "dpia", "consent", "retention"])
    .optional(),
  search: z.string().optional(),
  startTime: z.string().datetime().optional(),
  endTime: z.string().datetime().optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export async function GET(req: Request) {
  const auth = await requireAdminApi("ADMIN");
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { user } = auth;

  const url = new URL(req.url);
  const parsed = schema.safeParse({
    type: url.searchParams.get("type") ?? undefined,
    search: url.searchParams.get("search") ?? undefined,
    startTime: url.searchParams.get("startTime") ?? undefined,
    endTime: url.searchParams.get("endTime") ?? undefined,
    page: url.searchParams.get("page") ?? undefined,
    limit: url.searchParams.get("limit") ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid parameters", details: parsed.error.flatten() },
      { status: 422 },
    );
  }

  try {
    const { type, search, page, limit, startTime, endTime } = parsed.data;
    const { events, total } = await queryLoggerEvents({
      type,
      search,
      page,
      limit,
      startTime: startTime ? new Date(startTime) : undefined,
      endTime: endTime ? new Date(endTime) : undefined,
      orgId: user.orgId ?? undefined,
    });
    return NextResponse.json({ events, total, page, limit });
  } catch (e) {
    console.error("Failed to query logger events:", e);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
