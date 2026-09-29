import { betterAuth } from "better-auth";
import { organization } from "better-auth/plugins";
import { emailOTP } from "better-auth/plugins/email-otp";
import { prisma } from "@/lib/prisma";
import { validateEnv } from "@/lib/validate-env";
import {
  sendEmail,
  verificationEmailOtp,
  passwordResetEmail,
} from "@/lib/mail";

validateEnv();

// ── Constants ───────────────────────────────────────────────────
const SESSION_MAX_AGE_S = 30 * 24 * 60 * 60; // 30 days
const SESSION_UPDATE_AGE_S = 24 * 60 * 60; // 24 hours

// ── Prisma Adapter ──────────────────────────────────────────────
import { prismaAdapter } from "@better-auth/prisma-adapter";

const databaseAdapter = prismaAdapter(prisma, { provider: "postgresql" });

// ── OAuth providers ─────────────────────────────────────────────
const googleProvider = process.env.GOOGLE_CLIENT_ID
  ? {
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    }
  : undefined;

const microsoftProvider = process.env.MICROSOFT_CLIENT_ID
  ? {
      clientId: process.env.MICROSOFT_CLIENT_ID,
      clientSecret: process.env.MICROSOFT_CLIENT_SECRET,
      tenantId: process.env.MICROSOFT_TENANT_ID,
    }
  : undefined;

// ── Email helpers ───────────────────────────────────────────────
const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

// ── Email OTP plugin options ────────────────────────────────────
const emailOTPOpts = {
  expiresIn: 600,
  sendVerificationOTP: async ({
    email,
    otp,
    type,
  }: {
    email: string;
    otp: string;
    type: string;
  }) => {
    const isReset = type === "reset";
    const { subject, html } = isReset
      ? passwordResetEmail(`${APP_URL}/forgot-password?mode=reset`)
      : verificationEmailOtp(otp, APP_URL);
    await sendEmail({ to: email, subject, html });
  },
};

// ── Better Auth instance ────────────────────────────────────────
export const auth = betterAuth({
  database: databaseAdapter,
  trustedOrigins: [process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"],
  baseURL: process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
  socialProviders: {
    ...(googleProvider ? { google: googleProvider } : {}),
  },
  oidcProviders: {
    ...(microsoftProvider
      ? {
          microsoft: {
            ...microsoftProvider,
            authorizationUrl: `https://login.microsoftonline.com/${microsoftProvider.tenantId}/oauth2/v2.0/authorize`,
            tokenUrl: `https://login.microsoftonline.com/${microsoftProvider.tenantId}/oauth2/v2.0/token`,
            userinfoUrl: "https://graph.microsoft.com/oidc/userinfo",
          },
        }
      : {}),
  },
  advanced: {
    database: {
      validateSchema: false,
    },
  },
  plugins: [
    organization({
      creatorRole: "ADMIN",
      allowUserToCreateOrganization: true,
    }),
    emailOTP(emailOTPOpts),
  ],
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: false,
  },
  account: {
    accountLinking: {
      enabled: true,
      // Allow Google (and Microsoft) to auto-link when the email already
      // exists from email/password signup — otherwise Better Auth returns
      // account_not_linked and the Google callback fails.
      trustedProviders: ["google", "microsoft"],
    },
  },
  databaseHooks: {
    account: {
      create: {
        before: async (account) => {
          const data = { ...account } as Record<string, unknown>;
          const providerId =
            typeof data.providerId === "string" ? data.providerId : undefined;
          const accountId =
            typeof data.accountId === "string" ? data.accountId : undefined;
          // Legacy NextAuth columns are still on Account; Better Auth only
          // sends providerId + accountId — backfill so Prisma + unique index work.
          const provider =
            (typeof data.provider === "string" && data.provider) ||
            providerId ||
            "unknown";
          const providerAccountId =
            (typeof data.providerAccountId === "string" &&
              data.providerAccountId) ||
            accountId ||
            (typeof data.userId === "string" ? data.userId : "");
          const type =
            (typeof data.type === "string" && data.type) ||
            (provider === "credential" ? "credential" : "oidc");

          // Better Auth passes Date for token expiry; DB column is Int (unix s).
          const toUnix = (value: unknown): number | undefined => {
            if (value instanceof Date)
              return Math.floor(value.getTime() / 1000);
            if (typeof value === "number" && Number.isFinite(value))
              return value;
            return undefined;
          };
          const accessTokenExpiresAt = toUnix(data.accessTokenExpiresAt);
          const refreshTokenExpiresAt = toUnix(data.refreshTokenExpiresAt);

          return {
            // Cast: Better Auth types expect Date for expiry fields, but our
            // Prisma Account columns are Int unix seconds.
            data: {
              ...account,
              type,
              provider,
              providerAccountId,
              ...(accessTokenExpiresAt !== undefined
                ? { accessTokenExpiresAt }
                : {}),
              ...(refreshTokenExpiresAt !== undefined
                ? { refreshTokenExpiresAt }
                : {}),
            } as typeof account,
          };
        },
      },
    },
  },
  session: {
    updateAge: SESSION_UPDATE_AGE_S,
    expiresIn: SESSION_MAX_AGE_S,
    cookieCache: { enabled: false },
  },
  callbacks: {
    session: async (input: {
      session: Record<string, unknown>;
      user: Record<string, unknown>;
    }): Promise<Record<string, unknown>> => {
      const { session, user } = input;
      if (!session.user) return session;
      (session.user as Record<string, string | null>).role =
        (user.role as string | undefined) ?? "MEMBER";
      (session.user as Record<string, string | null>).orgId =
        (user.orgId as string | undefined) ?? null;
      (session.user as Record<string, string>).locale =
        (user.locale as string | undefined) ?? "en";
      return session;
    },
  },
  pages: {
    signIn: "/login",
    error: "/login",
  },
});

export function toNextJsHandler(handler: (req: Request) => Promise<Response>) {
  return {
    GET: handler,
    POST: handler,
    PATCH: handler,
    PUT: handler,
    DELETE: handler,
  };
}
