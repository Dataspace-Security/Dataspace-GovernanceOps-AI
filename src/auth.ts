import { betterAuth } from "better-auth";
import { organization } from "better-auth/plugins";
import { emailOTP } from "better-auth/plugins/email-otp";
import { prisma } from "@/lib/prisma";
import { validateEnv } from "@/lib/validate-env";
import {
  sendEmail,
  verificationEmailOtp,
  passwordResetOtpEmail,
} from "@/lib/mail";
import bcrypt from "bcryptjs";
import { verifyPassword as verifyScryptPassword } from "better-auth/crypto";
import { APIError, createAuthMiddleware } from "better-auth/api";
import {
  lockRemainingMinutes,
  recordLoginFailure,
  recordLoginSuccess,
  recordPasswordReset,
  requestMeta,
} from "@/lib/auth-events";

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
  // AUTHZ-05: store better-auth's own OTPs (sign-in / verification /
  // password-reset — they share this `verification` table) as hashes, and
  // never write the code to the application log. The code reaches the user
  // only in the email body; the send-fallback console log in `sendEmail`
  // (dev, no provider) shows the full email — that is the intended local
  // dev-visibility path and is not present in production.
  storeOTP: "hashed" as const,
  sendVerificationOTP: async ({
    email,
    otp,
    type,
  }: {
    email: string;
    otp: string;
    type: string;
  }) => {
    const { subject, html } =
      type === "forget-password"
        ? passwordResetOtpEmail(otp)
        : verificationEmailOtp(otp, APP_URL);
    await sendEmail({ to: email, subject, html });
  },
};

const SIGN_IN_EMAIL_PATH = "/sign-in/email";
const RESET_PASSWORD_OTP_PATH = "/email-otp/reset-password";

function emailFromBody(body: unknown): string | null {
  const email = (body as { email?: unknown } | null)?.email;
  return typeof email === "string" ? email.trim().toLowerCase() : null;
}

// ── Better Auth instance ────────────────────────────────────────
export const auth = betterAuth({
  database: databaseAdapter,
  trustedOrigins: [process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"],
  baseURL: process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
  socialProviders: {
    ...(googleProvider ? { google: googleProvider } : {}),
  },
  account: {
    accountLinking: {
      enabled: true,
      // AUTHZ-03 (docs/review/2026-11-22): an unverified local account may NOT
      // be implicitly linked to a trusted OAuth provider. With the better-auth
      // default (requireLocalEmailVerified: true, the explicit `false` below
      // used to override it), a Google sign-in to `victim@corp.com` refuses to
      // attach to an unverified attacker-created local account instead of
      // handing the attacker the victim's Google-linked session. Verified
      // users are unaffected: Better Auth marks the user verified on a
      // completed link, and legacy/seed accounts are created verified.
      // Emails must still match exactly.
      trustedProviders: ["google"],
      allowDifferentEmails: false,
    },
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
  // Expose our custom User columns on the session user (server getSession and
  // the client /get-session endpoint). Without this Better Auth only returns
  // its core fields and role-based routing falls back to MEMBER behaviour.
  // `input: false` stops clients from setting these at sign-up.
  // Better Auth's verification store is our VerificationToken model (table
  // "verification"); map its column names so the emailOTP plugin can use it.
  verification: {
    modelName: "verificationToken",
    fields: { value: "token", expiresAt: "expires" },
  },
  user: {
    additionalFields: {
      role: { type: "string", required: false, input: false },
      orgId: { type: "string", required: false, input: false },
      locale: { type: "string", required: false, input: false },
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
    // AUTHZ-03 (docs/review/2026-11-22): a fresh email/password sign-up no
    // longer mints an immediately-usable session. better-auth marks the
    // session as needing email verification; the sign-in flow (and the
    // invite/OTP paths, which mark `emailVerified` on completion) still
    // work, and unverified sessions cannot drive the app. This closes the
    // "register victim@corp.com, then steal it when the victim signs in
    // with Google" pre-account takeover.
    requireEmailVerification: true,
    password: {
      hash: async (password) => bcrypt.hash(password, 12),
      // New accounts use bcrypt; accounts created before that keep Better Auth's
      // default scrypt hashes, so fall back to it for non-bcrypt hashes.
      verify: async ({ hash, password }) =>
        hash.startsWith("$2")
          ? bcrypt.compare(password, hash)
          : verifyScryptPassword({ hash, password }),
    },
  },
  session: {
    updateAge: SESSION_UPDATE_AGE_S,
    expiresIn: SESSION_MAX_AGE_S,
    cookieCache: { enabled: false },
  },
  // ── Login governance: lockout + audit trail ──────────────────
  hooks: {
    // Refuse password sign-in while the account is locked.
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path !== SIGN_IN_EMAIL_PATH) return;
      const email = emailFromBody(ctx.body);
      if (!email) return;
      const minutes = await lockRemainingMinutes(email);
      if (minutes > 0) {
        throw new APIError("TOO_MANY_REQUESTS", {
          message: `Account temporarily locked after repeated failed sign-ins. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`,
          code: "ACCOUNT_LOCKED",
        });
      }
    }),
    // Count failures / reset on success and write the audit line.
    after: createAuthMiddleware(async (ctx) => {
      const email = emailFromBody(ctx.body);
      if (!email) return;
      const meta = requestMeta(ctx.request?.headers ?? ctx.headers);
      const returned = ctx.context.returned;
      if (ctx.path === RESET_PASSWORD_OTP_PATH) {
        if (!(returned instanceof APIError))
          await recordPasswordReset(email, meta);
        return;
      }
      if (ctx.path !== SIGN_IN_EMAIL_PATH) return;
      if (returned instanceof APIError) {
        // Lock refusals are already audited when the lock was applied.
        if (returned.body?.code !== "ACCOUNT_LOCKED") {
          await recordLoginFailure(email, meta);
        }
        return;
      }
      const userId = ctx.context.newSession?.user?.id;
      if (userId)
        await recordLoginSuccess(userId, { ...meta, method: "password" });
    }),
  },
  databaseHooks: {
    session: {
      create: {
        // OAuth logins never pass through /sign-in/email; audit them here.
        after: async (session, ctx) => {
          if (ctx?.path === SIGN_IN_EMAIL_PATH) return;
          await recordLoginSuccess(session.userId, {
            ...requestMeta(ctx?.request?.headers ?? ctx?.headers),
            method: ctx?.path?.startsWith("/callback") ? "oauth" : "session",
          });
        },
      },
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
