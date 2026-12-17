# Nepal Super App

Multi-service platform for Nepal: food, grocery, shopping, parcel, and later pharmacy, rides, home services, events, hotels and voice ordering. Built multi-country from day one.

Full requirements live in the BRD and SRS document. This repo follows its phases.

## Stack

| Part | Tech |
| --- | --- |
| API | NestJS 11, TypeScript, Drizzle ORM, PostgreSQL 16, Socket.io |
| Customer website and admin panel | Next.js (Stage 2) |
| Mobile apps (customer, vendor, rider) | React Native with Expo (Stage 3) |
| Hosting | Docker on your VPS, managed by Coolify |

## Build status

| Stage | Scope | Status |
| --- | --- | --- |
| 1 | API core for Phase 0 and 1: login, countries, zones, modules, stores, menus, cart pricing, coupons, orders, parcel, riders, dispatch, live tracking, wallet, eSewa, Khalti, ledger, admin | Done, 10 end-to-end flows passing |
| 2 | Customer website and admin panel (Next.js) | Next |
| 3 | Customer, vendor and rider apps (React Native) | Planned |
| 4 | Push notifications (Firebase), image upload, store hours, reports, pilot in 3 zones | Planned |

## What Stage 1 does

- **Login** by phone OTP (Sparrow SMS), JWT access tokens with rotating refresh tokens, rate limits per IP and per phone
- **Countries and zones**: each city is a map polygon with its own delivery fees, rider share and cash-on-delivery limit. Seeded with Kathmandu Valley, Biratnagar, Itahari, Dharan, Damak, Birtamod, Butwal and Bhairahawa
- **Modules** switch on per zone: food, grocery, shop and parcel are live; pharmacy is created but off
- **Vendors** apply, admin approves, then manage store, categories, items with variations, add-ons and stock
- **Customers** see which modules their zone has, browse nearest stores with delivery fee and time, search across modules, get a quote, apply coupons, order and track
- **Orders** go placed, accepted, preparing, ready, picked up, delivered, with stock locking, delivery codes and auto-reject when a store does not respond in 8 minutes
- **Parcel** with categories, weight limits, pickup code from the sender and delivery code from the receiver
- **Riders** apply, go online, send location every few seconds, see nearby offers, accept (two riders can never take the same order), pick up and deliver
- **Money**: wallet, cash on delivery, eSewa ePay v2 and Khalti KPG-2 with server-side verification. Every movement goes through a double-entry ledger that always sums to zero. Store, rider and platform shares are split automatically on delivery. Refunds go to the wallet. Riders' cash in hand is tracked with a limit
- **Admin**: dashboard, zones, modules per zone, approvals, coupons, cash deposits, payouts, order cancel, user block, ledger lookup
- **Live updates** over Socket.io for order status and rider location
- API docs at `/docs`

## Run locally

```bash
cd apps/api
cp .env.example .env          # set DATABASE_URL and JWT_SECRET
npm install
npm run build
SEED_ON_START=true ADMIN_PHONE=+9779800000000 OTP_DEV_ECHO=true npm start   # http://localhost:4000/docs
```

Tests (needs a local PostgreSQL user `superapp` with CREATEDB):

```bash
npm test
```

## Deploy on your VPS with Coolify

1. In Coolify, open your project, click **New Resource**, then **Docker Compose** (from a private GitHub repo through your GitHub App, or a deploy key).
2. Pick repo `beeebas/xaritoo-app`, branch `main`, compose file `/docker-compose.yml`.
3. In **Environment Variables** add at least these three:

| Variable | Value |
| --- | --- |
| `DB_PASSWORD` | a long random password |
| `JWT_SECRET` | output of `openssl rand -hex 32` |
| `ADMIN_PHONE` | your phone, for example `+9779812345678` |

   While testing, also add `OTP_DEV_ECHO=true` so login codes come back in the API response without SMS. Remove it before going live.
4. On the **api** service, set the domain, for example `https://api.yourdomain.com:4000` (Coolify routes it to port 4000 and issues HTTPS).
5. Point that domain's DNS A record at your VPS IP, then click **Deploy**.
6. Check `https://api.yourdomain.com/health` and the API docs at `https://api.yourdomain.com/docs`. Tables, Nepal launch zones and your admin account are created automatically on first start.
7. Before going live: add `SPARROW_SMS_TOKEN`, your live eSewa values (`ESEWA_PRODUCT_CODE`, `ESEWA_SECRET`, live `ESEWA_FORM_URL` and `ESEWA_STATUS_URL`), `KHALTI_SECRET_KEY` with `KHALTI_BASE_URL=https://khalti.com/api/v2`, `PUBLIC_WEB_URL` and `CORS_ORIGINS`.
8. Turn on Coolify's scheduled database backups for the `db` service.

## Money rules

All amounts are integers in paisa (NPR 1 = 100). Prices are VAT inclusive; VAT is shown on invoices from the country's rate (13% for Nepal).

On delivery of a goods order:

- Store gets subtotal + packaging fee - commission (commission is per store, or the module default: food 18%, grocery 10%, shop 12%)
- Rider gets the zone's rider share of the delivery fee (80% by default) + tip
- Platform keeps the rest, and pays for coupon discounts
