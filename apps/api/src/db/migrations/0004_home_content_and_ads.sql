-- 0004: owner-managed home page content, banners and paid placements, module display fields, public coupons. Additive only.
ALTER TABLE "modules" ADD COLUMN IF NOT EXISTS "tagline" text;
--> statement-breakpoint
ALTER TABLE "modules" ADD COLUMN IF NOT EXISTS "icon" varchar(20);
--> statement-breakpoint
ALTER TABLE "modules" ADD COLUMN IF NOT EXISTS "color" varchar(9);
--> statement-breakpoint
ALTER TABLE "modules" ADD COLUMN IF NOT EXISTS "coming_soon" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE "coupons" ADD COLUMN IF NOT EXISTS "show_public" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE "coupons" ADD COLUMN IF NOT EXISTS "title" text;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "promotions" (
  "id" serial PRIMARY KEY NOT NULL,
  "placement" varchar(12) NOT NULL,
  "module_id" integer REFERENCES "modules"("id"),
  "store_id" integer REFERENCES "stores"("id") ON DELETE CASCADE,
  "title" text NOT NULL,
  "subtitle" text,
  "cta_label" text,
  "link_url" text,
  "image_url" text,
  "bg_color" varchar(9),
  "text_color" varchar(9),
  "sponsor" text,
  "starts_at" timestamp with time zone,
  "ends_at" timestamp with time zone,
  "active" boolean DEFAULT true NOT NULL,
  "sort_order" integer DEFAULT 0 NOT NULL,
  "views" integer DEFAULT 0 NOT NULL,
  "clicks" integer DEFAULT 0 NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "promotions_placement_idx" ON "promotions" ("placement", "active");
--> statement-breakpoint
-- Display defaults for the modules that ship with the platform; owners can change them in admin.
UPDATE "modules" SET "icon" = 'bowl', "color" = '#FFE8D6', "tagline" = 'Momo, khaja and meals from restaurants near you' WHERE "slug" = 'food' AND "icon" IS NULL;
--> statement-breakpoint
UPDATE "modules" SET "icon" = 'basket', "color" = '#DDF3E4', "tagline" = 'Rice, dal, vegetables and daily needs' WHERE "slug" = 'grocery' AND "icon" IS NULL;
--> statement-breakpoint
UPDATE "modules" SET "icon" = 'bag', "color" = '#E3ECFB', "tagline" = 'Shoes, clothes, gadgets and gifts' WHERE "slug" = 'ecommerce' AND "icon" IS NULL;
--> statement-breakpoint
UPDATE "modules" SET "icon" = 'box', "color" = '#F3E5F7', "tagline" = 'Send anything across town' WHERE "slug" = 'parcel' AND "icon" IS NULL;
--> statement-breakpoint
UPDATE "modules" SET "icon" = 'pill', "color" = '#E0F2F1', "tagline" = 'Medicines and health products from licensed pharmacies', "coming_soon" = true WHERE "slug" = 'pharmacy' AND "icon" IS NULL;
--> statement-breakpoint
INSERT INTO "modules" ("slug", "name", "kind", "default_commission_bp", "sort_order", "active", "icon", "color", "tagline", "coming_soon")
VALUES
  ('services', 'Services', 'booking', 1500, 6, false, 'tool', '#FFF4CC', 'Plumbers, electricians, cleaners and tutors', true),
  ('wholesale', 'Wholesale', 'goods', 800, 7, false, 'building', '#ECEFF3', 'Buy in bulk for your shop or salon', true)
ON CONFLICT ("slug") DO NOTHING;
