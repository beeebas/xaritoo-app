-- 0008: launch Pharmacy, Services and Wholesale. The owner can switch any of them back in Admin, Services.
UPDATE "modules" SET "active" = true WHERE "slug" IN ('pharmacy', 'services', 'wholesale');
