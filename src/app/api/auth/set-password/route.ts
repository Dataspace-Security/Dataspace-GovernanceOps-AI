import { NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { rateLimit, clientIp } from "@/lib/rateLimit";
import { isPasswordBreached, passwordRule } from "@/lib/validation";
import { writeAudit } from "@/lib/audit";
import { AUTH_AUDIT, requestMeta } from "@/lib/auth-events";

/**
 * Sets the *initial* password for a signed-in account that has no credential
 * yet — a brand-new user who chose "Password" on the login screen and has just
 * proven their email with the one-time code. Accounts that already have a
 * credential must use the forgot-password flow instead.
 */
const schema = z.object({ password: passwordRule });
const BCRYPT_ROUNDS = 12;

export async function POST(req: Request) {
  const limit = rateLimit(`set-password:${clientIp(req)}`, 5, 60_000);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many attempts. Please wait a moment." },
      { status: 429 },
    );
  }

  const user = await getCurrentUser();
  if (!user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", issues: parsed.error.flatten() },
      { status: 422 },
    );
  }
  const { password } = parsed.data;

  if (await isPasswordBreached(password)) {
    return NextResponse.json(
      {
        error: "Validation failed",
        issues: {
          fieldErrors: {
            password: [
              "This password has appeared in a known data breach. Please choose a different one.",
            ],
          },
        },
      },
      { status: 422 },
    );
  }

  try {
    const existing = await prisma.account.findFirst({
      where: { userId: user.id, password: { not: null } },
      select: { id: true },
    });
    if (existing) {
      return NextResponse.json(
        {
          error:
            "This account already has a password. Use “Forgot password” to change it.",
        },
        { status: 409 },
      );
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    await prisma.$transaction([
      prisma.user.update({ where: { id: user.id }, data: { passwordHash } }),
      prisma.account.create({
        data: {
          userId: user.id,
          type: "credential",
          provider: "credential",
          providerAccountId: user.id,
          providerId: "credential",
          accountId: user.id,
          password: passwordHash,
        },
      }),
    ]);
    await writeAudit(
      user.id,
      AUTH_AUDIT.passwordSet,
      undefined,
      requestMeta(req.headers),
    );
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[AUTH:SET_PASSWORD] failed", { userId: user.id, err });
    return NextResponse.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 },
    );
  }
}
