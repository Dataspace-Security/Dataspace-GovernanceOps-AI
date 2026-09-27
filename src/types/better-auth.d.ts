import type { Role } from "@prisma/client";

// Augment the "better-auth" module so Session.user includes our custom
// Prisma columns (role, orgId, locale).
declare module "better-auth" {
  interface Session {
    user: {
      id: string;
      email: string;
      emailVerified: boolean;
      name?: string | null;
      image?: string | null;
      role: Role;
      orgId: string | null;
      locale: string;
      createdAt: Date;
      updatedAt: Date;
    };
  }
}
