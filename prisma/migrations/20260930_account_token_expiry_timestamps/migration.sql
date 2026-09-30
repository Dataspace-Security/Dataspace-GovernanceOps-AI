-- Better Auth stores OAuth token expiry as a timestamp; the legacy columns
-- were integers (epoch seconds or milliseconds), which made every Google
-- account link fail with "Expected Int or Null, provided DateTime".
ALTER TABLE "Account"
  ALTER COLUMN "accessTokenExpiresAt" TYPE TIMESTAMP(3)
    USING CASE
      WHEN "accessTokenExpiresAt" IS NULL THEN NULL
      WHEN "accessTokenExpiresAt" > 100000000000 THEN to_timestamp("accessTokenExpiresAt" / 1000.0)
      ELSE to_timestamp("accessTokenExpiresAt")
    END,
  ALTER COLUMN "refreshTokenExpiresAt" TYPE TIMESTAMP(3)
    USING CASE
      WHEN "refreshTokenExpiresAt" IS NULL THEN NULL
      WHEN "refreshTokenExpiresAt" > 100000000000 THEN to_timestamp("refreshTokenExpiresAt" / 1000.0)
      ELSE to_timestamp("refreshTokenExpiresAt")
    END;
