CREATE TABLE IF NOT EXISTS "prospects" (
  "id" serial PRIMARY KEY NOT NULL,
  "company" text NOT NULL,
  "sector" text,
  "contact_name" text,
  "email" text,
  "phone" text,
  "website" text,
  "placement" text,
  "priority" varchar(8) DEFAULT 'Medium' NOT NULL,
  "status" varchar(16) DEFAULT 'new' NOT NULL,
  "next_step" text,
  "next_date" date,
  "notes" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "outreach_log" (
  "id" serial PRIMARY KEY NOT NULL,
  "prospect_id" integer NOT NULL REFERENCES "prospects"("id") ON DELETE CASCADE,
  "channel" varchar(10) NOT NULL,
  "subject" text,
  "body" text,
  "result" varchar(10) DEFAULT 'logged' NOT NULL,
  "error" text,
  "by_user_id" integer REFERENCES "users"("id"),
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "outreach_log_prospect_idx" ON "outreach_log" ("prospect_id", "id");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "outreach_templates" (
  "id" serial PRIMARY KEY NOT NULL,
  "name" text NOT NULL,
  "channel" varchar(10) DEFAULT 'email' NOT NULL,
  "subject" text,
  "body" text NOT NULL,
  "sort_order" integer DEFAULT 0 NOT NULL
);
