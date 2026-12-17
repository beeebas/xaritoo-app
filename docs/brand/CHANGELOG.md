# Brand implementation changelog

## Milestone 1 (branch m1-brand, 17 Dec 2026)
- Brand Kit v1.0 tokens added to apps/web/app/globals.css; existing class names kept so admin, seller and rider pages inherit them.
- Official round logo, favicons and touch icon added under apps/web/public/brand (artwork unchanged; header uses a 160px downscale).
- Fonts: Inter and Noto Sans Devanagari.
- Contrast decision pending brand owner approval: primary buttons use charcoal labels on #FA812F (6.3:1) because white on #FA812F is 2.55:1; orange text uses #B54708 (5.4:1).
- New header (logo, location, global search, account, cart, section bar), footer, homepage, /search page, shared StoreCard.
- API: /v1/search item results now include storeName and storeOpen (additive, no migration).
- Default business.primaryColor changed from #e11d48 to #FA812F.
- Rollback: redeploy commit 3ffd11c in Coolify.
