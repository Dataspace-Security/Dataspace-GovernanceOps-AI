import { NextResponse } from "next/server";
import { getActiveProvider, getAvailableProviders } from "@/lib/payments";

/**
 * GET /api/billing/providers
 *
 * Returns the active payment provider and all available providers with
 * their enabled/disabled status.
 */
export async function GET() {
  const providers = getAvailableProviders();
  const active = getActiveProvider();

  return NextResponse.json({
    active,
    providers: providers.map((p) => ({
      key: p.key,
      label: p.label,
      enabled: p.enabled,
      isActive: p.key === active,
    })),
  });
}
