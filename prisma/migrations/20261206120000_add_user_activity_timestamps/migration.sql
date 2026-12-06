BEGIN;

-- Leave historical registration dates unknown instead of using the migration time.
ALTER TABLE "User"
ADD COLUMN "createdAt" TIMESTAMP(3),
ADD COLUMN "lastLoginAt" TIMESTAMP(3);

ALTER TABLE "User" ALTER COLUMN "createdAt" SET DEFAULT CURRENT_TIMESTAMP;

COMMIT;
