-- Legacy accounts were created with only User.passwordHash; Better Auth needs a
-- credential Account row (providerId = 'credential', accountId = user id) to
-- sign them in. Create the missing rows from the existing bcrypt hashes and
-- treat those long-standing accounts as verified (see
-- 20260930_grandfather_verified_credentials). Idempotent.
INSERT INTO "Account" (
  id, "userId", type, provider, "providerAccountId", "accountId", "providerId",
  password, "createdAt", "updatedAt"
)
SELECT
  'legacy_' || u.id, u.id, 'credential', 'credential', u.id, u.id, 'credential',
  u."passwordHash", now(), now()
FROM "User" u
WHERE u."passwordHash" IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM "Account" a WHERE a."userId" = u.id AND a.password IS NOT NULL
  )
  AND NOT EXISTS (SELECT 1 FROM "Account" a WHERE a."accountId" = u.id)
ON CONFLICT (id) DO NOTHING;

UPDATE "User" u
SET "emailVerified" = true
WHERE u."emailVerified" = false
  AND u."passwordHash" IS NOT NULL
  AND EXISTS (SELECT 1 FROM "Account" a WHERE a."userId" = u.id AND a.password IS NOT NULL);
