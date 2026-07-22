import NextAuth, { type DefaultSession } from "next-auth";
import { PrismaAdapter } from "@auth/prisma-adapter";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import MicrosoftEntraID from "next-auth/providers/microsoft-entra-id";
import bcrypt from "bcryptjs";
import { randomUUID } from "node:crypto";
import type { Provider } from "next-auth/providers";
import { prisma } from "@/lib/prisma";
import { loginSchema } from "@/lib/validation";
import { rateLimit } from "@/lib/rateLimit";
import type { Role } from "@prisma/client";
import { validateEnv } from "@/lib/validate-env";

// Run startup validation once when the module loads.
validateEnv();

// ── Constants ───────────────────────────────────────────────────
const LOGIN_LIMIT = 5;
const LOGIN_WINDOW_MS = 15 * 60_000; // 15 minutes
const LOCKOUT_THRESHOLD = 5;
const LOCKOUT_DURATION_MS = 30 * 60_000; // 30 minutes
const SESSION_MAX_AGE_S = 30 * 24 * 60 * 60; // 30 days
const SESSION_UPDATE_AGE_S = 24 * 60 * 60; // 24 hours

// ── DB-backed JWT revocation ────────────────────────────────────
// Revoked JTIs live in the RevokedToken table. Replaces the in-memory
// Map so that revocations survive restarts and work across multiple
// app instances without Redis. Expired rows are pruned by a daily cron
// (see /api/cron/expire-revoked-tokens).
async function isTokenRevoked(jti: string | undefined): Promise<boolean> {
  if (!jti) return false;
  const row = await prisma.revokedToken.findUnique({
    where: { jti },
    select: { expiresAt: true },
  });
  if (!row) return false;
  // The original token would have expired already — no point keeping the row
  // alive in the response. Caller decides whether to clean up (cron does it).
  return row.expiresAt > new Date();
}

async function revokeToken(jti: string, userId: string, expiresAtMs: number): Promise<void> {
  await prisma.revokedToken
    .upsert({
      where: { jti },
      update: {},
      create: {
        jti,
        userId,
        expiresAt: new Date(expiresAtMs),
      },
    })
    .catch((err) => {
      // best-effort; revocation is a defense-in-depth, not a hard guarantee —
      // but log it so silent failures are visible in monitoring.
      console.error("[AUTH] revokeToken DB write failed:", err);
    });
}

// ── Type augmentation: expose role/orgId/locale on session + token ──
declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: Role;
      orgId: string | null;
      locale: string;
    } & DefaultSession["user"];
  }
  interface User {
    role?: Role;
    orgId?: string | null;
    locale?: string;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    uid?: string;
    role?: Role;
    orgId?: string | null;
    locale?: string;
    jti?: string;
  }
}

// Only enable OAuth providers whose credentials are configured.
const providers: Provider[] = [
  Credentials({
    name: "Email",
    credentials: {
      email: { label: "Email", type: "email" },
      password: { label: "Password", type: "password" },
    },
    async authorize(raw) {
      const parsed = loginSchema.safeParse(raw);
      if (!parsed.success) return null;
      const { email, password } = parsed.data;
      const normalizedEmail = email.toLowerCase();

      // ── Per-email rate limit (5 attempts / 15 min) ──
      const rl = rateLimit(
        `login:${normalizedEmail}`,
        LOGIN_LIMIT,
        LOGIN_WINDOW_MS,
      );
      if (!rl.ok) return null;

      const user = await prisma.user.findUnique({
        where: { email: normalizedEmail },
      });

      // ── Account lockout check ──
      if (user?.lockedUntil && user.lockedUntil > new Date()) {
        return null;
      }

      if (!user?.passwordHash) return null;

      const ok = await bcrypt.compare(password, user.passwordHash);
      if (!ok) {
        // Increment failed count; lock for 30 minutes after threshold.
        const newCount = (user.failedLoginCount ?? 0) + 1;
        if (newCount >= LOCKOUT_THRESHOLD) {
          await prisma.user.update({
            where: { id: user.id },
            data: {
              failedLoginCount: newCount,
              lockedUntil: new Date(Date.now() + LOCKOUT_DURATION_MS),
            },
          });
        } else {
          await prisma.user.update({
            where: { id: user.id },
            data: { failedLoginCount: newCount },
          });
        }
        return null;
      }

      // ── Successful login: reset lockout state ──
      await prisma.user.update({
        where: { id: user.id },
        data: { failedLoginCount: 0, lockedUntil: null },
      });

      if (!user.emailVerified) {
        throw new Error("EMAIL_NOT_VERIFIED");
      }

      return {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        orgId: user.orgId,
        locale: user.locale,
      };
    },
  }),
];

if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
  providers.push(
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      // Disable dangerous email-based account linking to prevent
      // pre-emption / unverified-email account takeover.
      allowDangerousEmailAccountLinking: false,
    }),
  );
}

if (process.env.MICROSOFT_CLIENT_ID && process.env.MICROSOFT_CLIENT_SECRET) {
  providers.push(
    MicrosoftEntraID({
      clientId: process.env.MICROSOFT_CLIENT_ID,
      clientSecret: process.env.MICROSOFT_CLIENT_SECRET,
      issuer: `https://login.microsoftonline.com/${
        process.env.MICROSOFT_TENANT_ID ?? "common"
      }/v2.0`,
      allowDangerousEmailAccountLinking: false,
    }),
  );
}

// PrismaAdapter is kept for OAuth account creation/linking (Google, Microsoft).
// It does not manage JWT sessions — sessions are handled purely in the jwt
// callback below. The adapter is safe to use with JWT strategy for OAuth only.
export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),
  session: {
    strategy: "jwt",
    maxAge: SESSION_MAX_AGE_S,
    updateAge: SESSION_UPDATE_AGE_S,
  },
  pages: {
    signIn: "/login",
  },
  providers,
  callbacks: {
    async jwt({ token, user }) {
      // On initial sign-in, persist identity fields onto the token.
      if (user) {
        token.uid = user.id;
        token.role = (user.role as Role) ?? "MEMBER";
        token.orgId = user.orgId ?? null;
        token.locale = user.locale ?? "en";
        token.jti = randomUUID();
      }

      // Check DB-backed revocation blocklist.
      if (await isTokenRevoked(token.jti)) {
        token.uid = undefined;
        token.role = undefined;
        token.orgId = undefined;
        token.locale = undefined;
        token.jti = undefined;
        return token;
      }

      // Always re-validate role/orgId/locale from DB on every token refresh.
      // This catches admin demotions, org transfers, and role changes without
      // waiting for the session to expire.
      if (token.uid) {
        const db = await prisma.user.findUnique({
          where: { id: token.uid },
          select: { role: true, orgId: true, locale: true },
        });
        if (db) {
          token.role = db.role;
          token.orgId = db.orgId;
          token.locale = db.locale;
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.uid ?? "";
        session.user.role = token.role ?? "MEMBER";
        session.user.orgId = token.orgId ?? null;
        session.user.locale = token.locale ?? "en";
      }
      return session;
    },
  },
  events: {
    async signOut(message) {
      // Revoke the JWT so the cookie alone cannot be reused after logout.
      // The DB row outlives the process and any replicas.
      const token = "token" in message ? message.token : undefined;
      if (token?.jti && token.uid) {
        await revokeToken(
          token.jti,
          token.uid,
          Date.now() + SESSION_MAX_AGE_S * 1000,
        );
      }
    },
  },
});
