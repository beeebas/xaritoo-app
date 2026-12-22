-- 0002: optional product facts (brand, unit, origin, highlights, specs) for product pages. Additive only.
ALTER TABLE "items" ADD COLUMN IF NOT EXISTS "details" jsonb DEFAULT '{}'::jsonb NOT NULL;
