CREATE TABLE IF NOT EXISTS "order_messages" (
  "id" serial PRIMARY KEY NOT NULL,
  "order_id" integer NOT NULL REFERENCES "orders"("id"),
  "sender_id" integer NOT NULL REFERENCES "users"("id"),
  "sender_role" text NOT NULL,
  "body" text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "order_messages_order_idx" ON "order_messages" ("order_id", "id");
