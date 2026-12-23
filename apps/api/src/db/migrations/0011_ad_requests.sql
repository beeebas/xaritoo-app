CREATE TABLE IF NOT EXISTS "ad_requests" (
  "id" serial PRIMARY KEY NOT NULL,
  "company" text NOT NULL,
  "contact_name" text NOT NULL,
  "phone" text NOT NULL,
  "email" text,
  "website" text,
  "placements" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "budget" text,
  "message" text,
  "status" varchar(12) DEFAULT 'new' NOT NULL,
  "note" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
