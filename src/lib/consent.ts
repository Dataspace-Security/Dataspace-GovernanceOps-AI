import { prisma } from "@/lib/prisma";

export type ConsentState = {
  key: string;
  title: string;
  description: string;
  required: boolean;
  granted: boolean;
  updatedAt: string | null;
};

/** Current consent state per purpose for a user (latest record wins). */
export async function getConsentState(userId: string): Promise<ConsentState[]> {
  const purposes = await prisma.consentPurpose.findMany({
    orderBy: { order: "asc" },
  });
  const records = await prisma.consentRecord.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
  });
  // First record per key (records are desc) = latest state.
  const latest = new Map<string, (typeof records)[number]>();
  for (const r of records)
    if (!latest.has(r.purposeKey)) latest.set(r.purposeKey, r);

  return purposes.map((p) => {
    const r = latest.get(p.key);
    return {
      key: p.key,
      title: p.title,
      description: p.description,
      required: p.required,
      // No record yet → required purposes default granted (given at signup).
      granted: r ? r.granted : p.required,
      updatedAt: r ? r.createdAt.toISOString() : null,
    };
  });
}

/** Record a grant/withdraw. Required purposes can't be withdrawn. */
export async function setConsent(
  userId: string,
  purposeKey: string,
  granted: boolean,
  source = "account",
) {
  const purpose = await prisma.consentPurpose.findUnique({
    where: { key: purposeKey },
  });
  if (!purpose)
    return { ok: false as const, reason: "unknown_purpose" as const };
  if (purpose.required && !granted) {
    return { ok: false as const, reason: "required" as const };
  }
  await prisma.consentRecord.create({
    data: { userId, purposeKey, granted, source },
  });
  return { ok: true as const };
}

/**
 * Seed a user's initial consent records (called at signup).
 * Returns { ok: true } on success, or { ok: false; reason } on failure.
 */
export async function recordInitialConsent(
  userId: string,
): Promise<{ ok: true } | { ok: false; reason: string }> {
  const purposes = await prisma.consentPurpose.findMany({
    where: { required: true },
  });

  try {
    await prisma.$transaction(
      purposes.map((p) =>
        prisma.consentRecord.create({
          data: { userId, purposeKey: p.key, granted: true, source: "signup" },
        }),
      ),
    );
    return { ok: true };
  } catch (error) {
    const reason = error instanceof Error ? error.message : "unknown_error";
    console.error("[CONSENT] Failed to record initial consent", {
      userId,
      reason,
    });
    return { ok: false, reason };
  }
}
