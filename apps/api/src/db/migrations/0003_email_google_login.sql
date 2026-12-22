-- 0003: email + password and Google sign-in. Phone becomes optional. Additive; no rows are removed.
ALTER TABLE "users" ALTER COLUMN "phone" DROP NOT NULL;
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "email_verified" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "google_sub" varchar(64);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "users_google_sub_uq" ON "users" ("google_sub");
--> statement-breakpoint
UPDATE "users" SET "email" = lower(trim("email")) WHERE "email" IS NOT NULL AND "email" <> lower(trim("email"));
--> statement-breakpoint
UPDATE "users" SET "email" = NULL WHERE "email" = '';
--> statement-breakpoint
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM "users" WHERE "email" IS NOT NULL GROUP BY "email" HAVING count(*) > 1) THEN
    CREATE UNIQUE INDEX IF NOT EXISTS "users_email_uq" ON "users" ("email");
  END IF;
END $$;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "user_passwords" (
  "user_id" integer PRIMARY KEY NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "hash" text NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
