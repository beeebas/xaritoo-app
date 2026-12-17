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
npm run db:migrate
ADMIN_PHONE=+9779800000000 npm run db:seed
OTP_DEV_ECHO=true npm start   # http://localhost:4000/docs
```

Tests (needs a local PostgreSQL user `superapp` with CREATEDB):

```bash
npm test
```

## Deploy on your VPS with Coolify

1. In Coolify, add this GitHub repo as a **Docker Compose** resource using `docker-compose.yml`.
2. Set `DB_PASSWORD`, then add the API variables from `apps/api/.env.example`. Set `JWT_SECRET` to the output of `openssl rand -hex 32`.
3. Point `api.yourdomain.com` at the `api` service on port 4000 and turn on HTTPS.
4. Deploy. Migrations run on start.
5. Open a terminal on the api container and run `ADMIN_PHONE=+977XXXXXXXXXX node dist/db/seed.js` once.
6. Before going live, swap the eSewa and Khalti test keys for your live merchant keys and set `SPARROW_SMS_TOKEN`.

## Money rules

All amounts are integers in paisa (NPR 1 = 100). Prices are VAT inclusive; VAT is shown on invoices from the country's rate (13% for Nepal).

On delivery of a goods order:

- Store gets subtotal + packaging fee - commission (commission is per store, or the module default: food 18%, grocery 10%, shop 12%)
- Rider gets the zone's rider share of the delivery fee (80% by default) + tip
- Platform keeps the rest, and pays for coupon discounts
