-- Switch users.id from UUID to a sequential integer, matching roles/crops/markets.
-- The users/predictions tables only ever hold seed/test data at this point, so we
-- reset both rather than attempt a UUID -> integer value mapping.

ALTER TABLE "predictions" DROP CONSTRAINT IF EXISTS "predictions_requested_by_fkey";
ALTER TABLE "predictions" ALTER COLUMN "requested_by" TYPE INTEGER USING NULL;

TRUNCATE TABLE "users" CASCADE;

ALTER TABLE "users" DROP CONSTRAINT "users_pkey";
ALTER TABLE "users" ALTER COLUMN "id" DROP DEFAULT;
ALTER TABLE "users" ALTER COLUMN "id" TYPE INTEGER USING NULL;
CREATE SEQUENCE IF NOT EXISTS "users_id_seq" OWNED BY "users"."id";
ALTER TABLE "users" ALTER COLUMN "id" SET DEFAULT nextval('users_id_seq');
ALTER TABLE "users" ADD CONSTRAINT "users_pkey" PRIMARY KEY ("id");

ALTER TABLE "predictions" ADD CONSTRAINT "predictions_requested_by_fkey" FOREIGN KEY ("requested_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
