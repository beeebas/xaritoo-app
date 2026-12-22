-- 0006: booked visit time for services and prescription photo for pharmacy orders. Additive only.
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "scheduled_for" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "prescription_url" text;
--> statement-breakpoint
-- Service providers do the visit themselves, so no rider is ever sent.
UPDATE "stores" SET "self_delivery" = true WHERE "module_id" IN (SELECT "id" FROM "modules" WHERE "kind" = 'booking');
