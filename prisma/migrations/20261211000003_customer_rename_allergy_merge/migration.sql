-- Rename clients -> customers (tables/columns), merge allergy_alerts into
-- vital_signs as attributes, drop client_communication_notes.
ALTER TABLE "vital_signs" ADD COLUMN IF NOT EXISTS "allergy_description" TEXT;
ALTER TABLE "vital_signs" ADD COLUMN IF NOT EXISTS "allergy_severity" VARCHAR(50);

INSERT INTO "vital_signs" ("patient_id", "allergy_description", "allergy_severity", "recorded_at")
SELECT "patient_id", "description", "severity_level", "created_at" FROM "allergy_alerts";

DROP TABLE IF EXISTS "allergy_alerts";
DROP TABLE IF EXISTS "client_communication_notes";

ALTER TABLE "clients" RENAME TO "customers";
ALTER TABLE "patients" RENAME COLUMN "client_id" TO "customer_id";
ALTER TABLE "appointments" RENAME COLUMN "client_id" TO "customer_id";
ALTER TABLE "receipts" RENAME COLUMN "client_id" TO "customer_id";
ALTER TABLE "users" RENAME COLUMN "client_id" TO "customer_id";
