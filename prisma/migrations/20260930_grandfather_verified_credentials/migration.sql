-- Accounts that already hold a password credential were created before email
-- verification was enforced. Better Auth (emailOTP plugin) deletes a user's
-- pre-verification credentials the first time an *unverified* user proves the
-- email via a one-time code, which would silently strip legacy users of their
-- passwords. Treat those accounts as verified instead. New accounts created by
-- the unified /login flow only receive a credential after verification.
UPDATE "User" u
SET "emailVerified" = true
WHERE u."emailVerified" = false
  AND EXISTS (
    SELECT 1 FROM "Account" a
    WHERE a."userId" = u.id AND a.password IS NOT NULL
  );
