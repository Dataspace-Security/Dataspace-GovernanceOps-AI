import NextAuth, { type DefaultSession } from "next-auth";
import { PrismaAdapter } from "@auth/prisma-adapter";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import MicrosoftEntraID from "next-auth/providers/microsoft-entra-id";
import bcrypt from "bcryptjs";
import type { Provider } from "next-auth/providers";
import type { JWT } from "next-auth/jwt";
import { prisma } from "@/lib/prisma";
import { loginSchema } from "@/lib/validation";
import type { Role } from "@prisma/client";
import { validateEnv } from "@/lib/validate-env";

// Run startup validation once when the module loads.
validateEnv();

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

      const user = await prisma.user.findUnique({
        where: { email: email.toLowerCase() },
      });
      if (!user?.passwordHash) return null;

      const ok = await bcrypt.compare(password, user.passwordHash);
      if (!ok) return null;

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
      allowDangerousEmailAccountLinking: true,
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
      allowDangerousEmailAccountLinking: true,
    }),
  );
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),
  // Credentials provider requires JWT sessions.
  session: { strategy: "jwt" },
  pages: {
    signIn: "/login",
  },
  providers,
  callbacks: {
    async jwt({
      token,
      user,
    }: {
      token: JWT;
      user?: {
        id?: string;
        role?: Role;
        orgId?: string | null;
        locale?: string;
      };
    }) {
      // On initial sign-in, persist identity fields onto the token.
      if (user) {
        token.uid = user.id;
        token.role = (user.role as Role) ?? "MEMBER";
        token.orgId = user.orgId ?? null;
        token.locale = user.locale ?? "en";
      }
      // Refresh role/org from DB when missing (e.g. OAuth first login).
      if (token.uid && !token.role) {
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
});
