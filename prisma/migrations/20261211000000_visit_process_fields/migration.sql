-- Visit process form: rename location_status -> location, drop reason/consent/notes
ALTER TABLE "visits" ADD COLUMN IF NOT EXISTS "location" VARCHAR(100);

UPDATE "visits" SET "location" = "location_status"
WHERE "location" IS NULL AND "location_status" IS NOT NULL;

ALTER TABLE "visits" DROP COLUMN IF EXISTS "location_status";
ALTER TABLE "visits" DROP COLUMN IF EXISTS "reason_for_visit";
ALTER TABLE "visits" DROP COLUMN IF EXISTS "consent_given";
ALTER TABLE "visits" DROP COLUMN IF EXISTS "consent_at";
ALTER TABLE "visits" DROP COLUMN IF EXISTS "notes";
