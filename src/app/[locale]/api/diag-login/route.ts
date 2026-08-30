import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";

export async function POST(req: NextRequest) {
  const body = await req.formData();
  const email = (body.get("email") as string)?.toLowerCase();
  const password = body.get("password") as string;

  const user = await prisma.user.findUnique({ where: { email } });
  const result = {
    email,
    userFound: !!user,
    hasHash: !!user?.passwordHash,
    hashPrefix: user?.passwordHash?.slice(0, 20),
    bcryptCompare: user?.passwordHash
      ? await bcrypt.compare(password, user.passwordHash)
      : null,
    emailVerified: !!user?.emailVerified,
    role: user?.role,
  };

  return NextResponse.json(result);
}
