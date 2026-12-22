-- 0007: product ratings and reviews. Additive only.
ALTER TABLE "items" ADD COLUMN IF NOT EXISTS "rating_sum" integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE "items" ADD COLUMN IF NOT EXISTS "rating_count" integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "item_reviews" (
  "id" serial PRIMARY KEY NOT NULL,
  "order_id" integer NOT NULL REFERENCES "orders"("id"),
  "item_id" integer NOT NULL REFERENCES "items"("id"),
  "user_id" integer NOT NULL REFERENCES "users"("id"),
  "rating" integer NOT NULL,
  "comment" text,
  "variation" text,
  "hidden" boolean DEFAULT false NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "item_review_uq" ON "item_reviews" ("order_id", "item_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "item_reviews_item_idx" ON "item_reviews" ("item_id");
