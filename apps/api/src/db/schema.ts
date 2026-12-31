/**
 * Database schema for the super app (Phase 0 and Phase 1).
 * All money is stored as integer minor units (paisa for NPR) to avoid rounding errors.
 */
import {
  date,
  pgTable, pgEnum, serial, integer, bigint, text, varchar, boolean, timestamp,
  jsonb, doublePrecision, uniqueIndex, index,
} from 'drizzle-orm/pg-core';

const money = (name: string) => bigint(name, { mode: 'number' }).notNull().default(0);
const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();
const updatedAt = () => timestamp('updated_at', { withTimezone: true }).notNull().defaultNow();

export const userRole = pgEnum('user_role', ['customer', 'vendor', 'rider', 'admin']);
export const approvalStatus = pgEnum('approval_status', ['pending', 'approved', 'rejected', 'suspended']);
export const orderType = pgEnum('order_type', ['goods', 'parcel']);
export const orderStatus = pgEnum('order_status', [
  'pending_payment', 'placed', 'accepted', 'preparing', 'ready', 'picked_up', 'delivered',
  'cancelled', 'rejected',
]);
export const paymentMethod = pgEnum('payment_method', ['cod', 'wallet', 'esewa', 'khalti']);
export const paymentStatus = pgEnum('payment_status', ['unpaid', 'paid', 'refunded', 'failed']);

/** A country the platform runs in. Drives currency, VAT and phone format. */
export const countries = pgTable('countries', {
  id: serial('id').primaryKey(),
  code: varchar('code', { length: 2 }).notNull().unique(),
  name: text('name').notNull(),
  currency: varchar('currency', { length: 3 }).notNull(),
  phonePrefix: varchar('phone_prefix', { length: 6 }).notNull(),
  vatRateBp: integer('vat_rate_bp').notNull().default(0),
  timezone: text('timezone').notNull(),
  active: boolean('active').notNull().default(true),
});

/** A business line such as food, ecommerce, grocery, pharmacy, parcel. */
export const modules = pgTable('modules', {
  id: serial('id').primaryKey(),
  slug: varchar('slug', { length: 40 }).notNull().unique(),
  name: text('name').notNull(),
  kind: varchar('kind', { length: 20 }).notNull(), // goods | parcel | ride | booking
  defaultCommissionBp: integer('default_commission_bp').notNull().default(1500),
  active: boolean('active').notNull().default(true),
  sortOrder: integer('sort_order').notNull().default(0),
  /** Short line shown under the name on the home page and module page. */
  tagline: text('tagline'),
  /** Icon key the website maps to a drawn icon (bowl, basket, bag, box, pill, tool, building, tag). */
  icon: varchar('icon', { length: 20 }),
  /** Hex colour for the module's circle and page header. */
  color: varchar('color', { length: 9 }),
  /** Inactive modules with this on show greyed out as "Soon"; off hides them. */
  comingSoon: boolean('coming_soon').notNull().default(false),
});

/**
 * A city area drawn on the map. Polygon is a list of [lng, lat] points.
 * Fee rules live here so each city can price differently.
 */
export const zones = pgTable('zones', {
  id: serial('id').primaryKey(),
  countryId: integer('country_id').notNull().references(() => countries.id),
  name: text('name').notNull(),
  city: text('city').notNull(),
  polygon: jsonb('polygon').$type<[number, number][]>().notNull(),
  deliveryBaseFee: money('delivery_base_fee'),
  deliveryBaseKm: doublePrecision('delivery_base_km').notNull().default(3),
  deliveryPerKmFee: money('delivery_per_km_fee'),
  maxDeliveryKm: doublePrecision('max_delivery_km').notNull().default(10),
  riderShareBp: integer('rider_share_bp').notNull().default(8000),
  codLimit: money('cod_limit'),
  active: boolean('active').notNull().default(true),
  createdAt: createdAt(),
});

export const zoneModules = pgTable('zone_modules', {
  id: serial('id').primaryKey(),
  zoneId: integer('zone_id').notNull().references(() => zones.id),
  moduleId: integer('module_id').notNull().references(() => modules.id),
  active: boolean('active').notNull().default(true),
}, (t) => [uniqueIndex('zone_module_uq').on(t.zoneId, t.moduleId)]);

export const parcelCategories = pgTable('parcel_categories', {
  id: serial('id').primaryKey(),
  zoneId: integer('zone_id').notNull().references(() => zones.id),
  name: text('name').notNull(),
  baseFee: money('base_fee'),
  perKmFee: money('per_km_fee'),
  maxWeightKg: doublePrecision('max_weight_kg').notNull().default(10),
  active: boolean('active').notNull().default(true),
});

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  /** Optional: accounts made with email or Google have no phone until they add one. */
  phone: varchar('phone', { length: 20 }).unique(),
  name: text('name'),
  /** Stored lower-case. Unique across accounts. */
  email: text('email'),
  /** True once Google (or a future email link) has proved the person owns this email. */
  emailVerified: boolean('email_verified').notNull().default(false),
  googleSub: varchar('google_sub', { length: 64 }).unique('users_google_sub_uq'),
  role: userRole('role').notNull().default('customer'),
  language: varchar('language', { length: 5 }).notNull().default('en'),
  walletBalance: money('wallet_balance'),
  loyaltyPoints: integer('loyalty_points').notNull().default(0),
  blocked: boolean('blocked').notNull().default(false),
  createdAt: createdAt(),
});

/** Stores and items a customer saved with the heart button. */
export const favorites = pgTable('favorites', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  kind: varchar('kind', { length: 10 }).notNull(),
  refId: integer('ref_id').notNull(),
  createdAt: createdAt(),
}, (t) => [uniqueIndex('favorites_user_ref_uq').on(t.userId, t.kind, t.refId)]);

/** Password hashes live apart from users so no user query can ever return one. */
export const userPasswords = pgTable('user_passwords', {
  userId: integer('user_id').primaryKey().references(() => users.id, { onDelete: 'cascade' }),
  hash: text('hash').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

/** One-time links for "Forgot password". Only a hash of the link's token is kept. */
export const passwordResets = pgTable('password_resets', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  tokenHash: text('token_hash').notNull().unique(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  usedAt: timestamp('used_at', { withTimezone: true }),
  createdAt: createdAt(),
}, (t) => [index('password_resets_user_idx').on(t.userId)]);

export const otps = pgTable('otps', {
  id: serial('id').primaryKey(),
  phone: varchar('phone', { length: 20 }).notNull(),
  codeHash: text('code_hash').notNull(),
  attempts: integer('attempts').notNull().default(0),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  usedAt: timestamp('used_at', { withTimezone: true }),
  createdAt: createdAt(),
}, (t) => [index('otp_phone_idx').on(t.phone)]);

export const refreshTokens = pgTable('refresh_tokens', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').notNull().references(() => users.id),
  tokenHash: text('token_hash').notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  revokedAt: timestamp('revoked_at', { withTimezone: true }),
});

export const addresses = pgTable('addresses', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').notNull().references(() => users.id),
  label: text('label').notNull().default('Home'),
  line: text('line').notNull(),
  lat: doublePrecision('lat').notNull(),
  lng: doublePrecision('lng').notNull(),
  contactName: text('contact_name'),
  contactPhone: varchar('contact_phone', { length: 20 }),
  createdAt: createdAt(),
});

/** A shop, restaurant, grocery or pharmacy. */
export const stores = pgTable('stores', {
  id: serial('id').primaryKey(),
  ownerId: integer('owner_id').notNull().references(() => users.id),
  moduleId: integer('module_id').notNull().references(() => modules.id),
  zoneId: integer('zone_id').notNull().references(() => zones.id),
  name: text('name').notNull(),
  slug: varchar('slug', { length: 120 }).notNull().unique(),
  phone: varchar('phone', { length: 20 }),
  address: text('address').notNull(),
  lat: doublePrecision('lat').notNull(),
  lng: doublePrecision('lng').notNull(),
  logoUrl: text('logo_url'),
  coverUrl: text('cover_url'),
  panVat: varchar('pan_vat', { length: 20 }),
  status: approvalStatus('status').notNull().default('pending'),
  isOpen: boolean('is_open').notNull().default(true),
  commissionBp: integer('commission_bp'), // null means module default
  minOrder: money('min_order'),
  prepMinutes: integer('prep_minutes').notNull().default(20),
  packagingFee: money('packaging_fee'),
  selfDelivery: boolean('self_delivery').notNull().default(false),
  ratingSum: integer('rating_sum').notNull().default(0),
  ratingCount: integer('rating_count').notNull().default(0),
  balance: money('balance'),
  /** Sample catalog store: browsable, but orders are refused. Admin can remove all samples at once. */
  isDemo: boolean('is_demo').notNull().default(false),
  createdAt: createdAt(),
});

export const categories = pgTable('categories', {
  id: serial('id').primaryKey(),
  storeId: integer('store_id').notNull().references(() => stores.id),
  name: text('name').notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
});

export type ItemVariation = { name: string; price: number };
export type ItemAddon = { name: string; price: number };
/** Optional product facts for the product page and search engines. */
export type ItemDetails = {
  brand?: string; unit?: string; origin?: string; highlights?: string[]; specs?: { label: string; value: string }[];
  /** Pharmacy: sold only against a prescription photo. */
  rx?: boolean;
  /** Wholesale: smallest quantity per order. */
  minQty?: number;
  /** Services: how long the visit or session takes. */
  durationMin?: number;
};

export const items = pgTable('items', {
  id: serial('id').primaryKey(),
  storeId: integer('store_id').notNull().references(() => stores.id),
  categoryId: integer('category_id').references(() => categories.id),
  name: text('name').notNull(),
  description: text('description'),
  imageUrl: text('image_url'),
  /** More photos after the main one, shown in the product page gallery. */
  images: jsonb('images').$type<string[]>().notNull().default([]),
  price: money('price'),
  discountPrice: bigint('discount_price', { mode: 'number' }),
  variations: jsonb('variations').$type<ItemVariation[]>().notNull().default([]),
  addons: jsonb('addons').$type<ItemAddon[]>().notNull().default([]),
  details: jsonb('details').$type<ItemDetails>().notNull().default({}),
  stock: integer('stock'), // null means unlimited (restaurants)
  isVeg: boolean('is_veg'),
  available: boolean('available').notNull().default(true),
  /** Totals of visible product reviews, kept in step when a review is added or hidden. */
  ratingSum: integer('rating_sum').notNull().default(0),
  ratingCount: integer('rating_count').notNull().default(0),
  createdAt: createdAt(),
}, (t) => [index('items_store_idx').on(t.storeId)]);

export const riders = pgTable('riders', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').notNull().unique().references(() => users.id),
  zoneId: integer('zone_id').notNull().references(() => zones.id),
  vehicleType: varchar('vehicle_type', { length: 20 }).notNull().default('bike'),
  vehicleNumber: varchar('vehicle_number', { length: 30 }),
  licenseNumber: varchar('license_number', { length: 40 }),
  status: approvalStatus('status').notNull().default('pending'),
  online: boolean('online').notNull().default(false),
  lat: doublePrecision('lat'),
  lng: doublePrecision('lng'),
  locationAt: timestamp('location_at', { withTimezone: true }),
  earnings: money('earnings'),
  cashInHand: money('cash_in_hand'),
  cashLimit: money('cash_limit'),
  createdAt: createdAt(),
});

export type ParcelDetails = {
  categoryId: number;
  categoryName: string;
  weightKg: number;
  note?: string;
  sender: { name: string; phone: string; line: string; lat: number; lng: number };
  receiver: { name: string; phone: string; line: string; lat: number; lng: number };
  payer: 'sender' | 'receiver';
};

export const orders = pgTable('orders', {
  id: serial('id').primaryKey(),
  code: varchar('code', { length: 20 }).notNull().unique(),
  type: orderType('type').notNull(),
  customerId: integer('customer_id').notNull().references(() => users.id),
  storeId: integer('store_id').references(() => stores.id),
  moduleId: integer('module_id').notNull().references(() => modules.id),
  zoneId: integer('zone_id').notNull().references(() => zones.id),
  riderId: integer('rider_id').references(() => riders.id),
  status: orderStatus('status').notNull(),
  paymentMethod: paymentMethod('payment_method').notNull(),
  paymentStatus: paymentStatus('payment_status').notNull().default('unpaid'),
  currency: varchar('currency', { length: 3 }).notNull(),
  subtotal: money('subtotal'),
  packagingFee: money('packaging_fee'),
  deliveryFee: money('delivery_fee'),
  discount: money('discount'),
  vat: money('vat'),
  tip: money('tip'),
  total: money('total'),
  commission: money('commission'),
  distanceKm: doublePrecision('distance_km').notNull().default(0),
  couponCode: varchar('coupon_code', { length: 40 }),
  dropLine: text('drop_line').notNull(),
  dropLat: doublePrecision('drop_lat').notNull(),
  dropLng: doublePrecision('drop_lng').notNull(),
  pickupLat: doublePrecision('pickup_lat').notNull(),
  pickupLng: doublePrecision('pickup_lng').notNull(),
  note: text('note'),
  parcel: jsonb('parcel').$type<ParcelDetails>(),
  pickupOtp: varchar('pickup_otp', { length: 6 }),
  deliveryOtp: varchar('delivery_otp', { length: 6 }).notNull(),
  cancelReason: text('cancel_reason'),
  /** Services: the visit time the customer booked. */
  scheduledFor: timestamp('scheduled_for', { withTimezone: true }),
  /** Pharmacy: photo of the prescription for prescription-only items. */
  prescriptionUrl: text('prescription_url'),
  settled: boolean('settled').notNull().default(false),
  rated: boolean('rated').notNull().default(false),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [
  index('orders_customer_idx').on(t.customerId),
  index('orders_store_idx').on(t.storeId),
  index('orders_rider_idx').on(t.riderId),
  index('orders_status_idx').on(t.status),
]);

export const orderItems = pgTable('order_items', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id').notNull().references(() => orders.id),
  itemId: integer('item_id').notNull().references(() => items.id),
  name: text('name').notNull(),
  variation: text('variation'),
  addons: jsonb('addons').$type<ItemAddon[]>().notNull().default([]),
  unitPrice: money('unit_price'),
  quantity: integer('quantity').notNull(),
  lineTotal: money('line_total'),
});

/** Chat on an order between the customer, the store and the rider. */
export const orderMessages = pgTable('order_messages', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id').notNull().references(() => orders.id),
  senderId: integer('sender_id').notNull().references(() => users.id),
  senderRole: text('sender_role').notNull(),
  body: text('body').notNull(),
  createdAt: createdAt(),
});

export const orderStatusLogs = pgTable('order_status_logs', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id').notNull().references(() => orders.id),
  status: orderStatus('status').notNull(),
  actorId: integer('actor_id'),
  note: text('note'),
  createdAt: createdAt(),
});

export const payments = pgTable('payments', {
  id: serial('id').primaryKey(),
  uuid: varchar('uuid', { length: 64 }).notNull().unique(),
  userId: integer('user_id').notNull().references(() => users.id),
  orderId: integer('order_id').references(() => orders.id),
  purpose: varchar('purpose', { length: 20 }).notNull(), // order | wallet_topup
  gateway: paymentMethod('gateway').notNull(),
  amount: money('amount'),
  status: paymentStatus('status').notNull().default('unpaid'),
  gatewayRef: text('gateway_ref'),
  raw: jsonb('raw'),
  createdAt: createdAt(),
});

/**
 * Append-only money ledger. Every movement writes one row per account touched.
 * Account examples: wallet:12, store:4, rider:7, rider_cash:7, platform, gateway:esewa.
 */
export const ledgerEntries = pgTable('ledger_entries', {
  id: serial('id').primaryKey(),
  txId: varchar('tx_id', { length: 64 }).notNull(),
  account: varchar('account', { length: 60 }).notNull(),
  amount: bigint('amount', { mode: 'number' }).notNull(), // positive credit, negative debit
  orderId: integer('order_id'),
  memo: text('memo').notNull(),
  createdAt: createdAt(),
}, (t) => [index('ledger_account_idx').on(t.account), index('ledger_tx_idx').on(t.txId)]);

export const coupons = pgTable('coupons', {
  id: serial('id').primaryKey(),
  code: varchar('code', { length: 40 }).notNull().unique(),
  moduleId: integer('module_id').references(() => modules.id),
  storeId: integer('store_id').references(() => stores.id),
  type: varchar('type', { length: 10 }).notNull(), // percent | flat
  value: integer('value').notNull(), // basis points for percent, paisa for flat
  maxDiscount: bigint('max_discount', { mode: 'number' }),
  minOrder: money('min_order'),
  perUserLimit: integer('per_user_limit').notNull().default(1),
  firstOrderOnly: boolean('first_order_only').notNull().default(false),
  startsAt: timestamp('starts_at', { withTimezone: true }),
  endsAt: timestamp('ends_at', { withTimezone: true }),
  active: boolean('active').notNull().default(true),
  /** Shown on the Deals page so customers can find and copy it. */
  showPublic: boolean('show_public').notNull().default(false),
  title: text('title'),
});

/** Companies the Xaritoo team is approaching about advertising or selling on Xaritoo. */
export const prospects = pgTable('prospects', {
  id: serial('id').primaryKey(),
  company: text('company').notNull(),
  sector: text('sector'),
  contactName: text('contact_name'),
  email: text('email'),
  phone: text('phone'),
  website: text('website'),
  placement: text('placement'),
  priority: varchar('priority', { length: 8 }).notNull().default('Medium'),
  /** new, contacted, replied, meeting, won, lost, do_not_contact */
  status: varchar('status', { length: 16 }).notNull().default('new'),
  nextStep: text('next_step'),
  nextDate: date('next_date'),
  notes: text('notes'),
  createdAt: createdAt(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

/** Every email, WhatsApp message, call or note sent to a prospect. */
export const outreachLog = pgTable('outreach_log', {
  id: serial('id').primaryKey(),
  prospectId: integer('prospect_id').notNull().references(() => prospects.id, { onDelete: 'cascade' }),
  /** email, whatsapp, call, note */
  channel: varchar('channel', { length: 10 }).notNull(),
  subject: text('subject'),
  body: text('body'),
  /** sent, failed, logged */
  result: varchar('result', { length: 10 }).notNull().default('logged'),
  error: text('error'),
  byUserId: integer('by_user_id').references(() => users.id),
  createdAt: createdAt(),
});

export const outreachTemplates = pgTable('outreach_templates', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  channel: varchar('channel', { length: 10 }).notNull().default('email'),
  subject: text('subject'),
  body: text('body').notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
});

/** Businesses asking to advertise on Xaritoo, from the public Advertise page. */
export const adRequests = pgTable('ad_requests', {
  id: serial('id').primaryKey(),
  company: text('company').notNull(),
  contactName: text('contact_name').notNull(),
  phone: text('phone').notNull(),
  email: text('email'),
  website: text('website'),
  placements: jsonb('placements').$type<string[]>().notNull().default([]),
  budget: text('budget'),
  message: text('message'),
  /** new, contacted, won, lost */
  status: varchar('status', { length: 12 }).notNull().default('new'),
  note: text('note'),
  createdAt: createdAt(),
});

/**
 * Banners and paid placements the owner manages from admin.
 * hero: home carousel. side: the two tiles beside it. strip: wide banner lower on the home page.
 * module: top of a module's store list. store: pins a store first in listings as Sponsored.
 */
export const promotions = pgTable('promotions', {
  id: serial('id').primaryKey(),
  placement: varchar('placement', { length: 12 }).notNull(),
  moduleId: integer('module_id').references(() => modules.id),
  storeId: integer('store_id').references(() => stores.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  subtitle: text('subtitle'),
  ctaLabel: text('cta_label'),
  linkUrl: text('link_url'),
  imageUrl: text('image_url'),
  bgColor: varchar('bg_color', { length: 9 }),
  textColor: varchar('text_color', { length: 9 }),
  /** Advertiser name. When set the placement is labelled Sponsored. */
  sponsor: text('sponsor'),
  startsAt: timestamp('starts_at', { withTimezone: true }),
  endsAt: timestamp('ends_at', { withTimezone: true }),
  active: boolean('active').notNull().default(true),
  sortOrder: integer('sort_order').notNull().default(0),
  views: integer('views').notNull().default(0),
  clicks: integer('clicks').notNull().default(0),
  createdAt: createdAt(),
}, (t) => [index('promotions_placement_idx').on(t.placement, t.active)]);

export const reviews = pgTable('reviews', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id').notNull().references(() => orders.id),
  userId: integer('user_id').notNull().references(() => users.id),
  storeId: integer('store_id').references(() => stores.id),
  riderId: integer('rider_id').references(() => riders.id),
  storeRating: integer('store_rating'),
  riderRating: integer('rider_rating'),
  comment: text('comment'),
  createdAt: createdAt(),
}, (t) => [uniqueIndex('review_order_uq').on(t.orderId)]);

/** A customer's rating of one product from a delivered order. Admin can hide one. */
export const itemReviews = pgTable('item_reviews', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id').notNull().references(() => orders.id),
  itemId: integer('item_id').notNull().references(() => items.id),
  userId: integer('user_id').notNull().references(() => users.id),
  rating: integer('rating').notNull(),
  comment: text('comment'),
  variation: text('variation'),
  hidden: boolean('hidden').notNull().default(false),
  createdAt: createdAt(),
}, (t) => [uniqueIndex('item_review_uq').on(t.orderId, t.itemId), index('item_reviews_item_idx').on(t.itemId)]);

export const settings = pgTable('settings', {
  key: varchar('key', { length: 80 }).primaryKey(),
  value: jsonb('value').notNull(),
});

/** Every write an admin makes: who, what, when. Field names only, never values, so secrets never land here. */
export const auditLogs = pgTable('audit_logs', {
  id: serial('id').primaryKey(),
  actorId: integer('actor_id').references(() => users.id),
  actorRole: varchar('actor_role', { length: 20 }),
  action: varchar('action', { length: 10 }).notNull(),
  path: text('path').notNull(),
  status: integer('status').notNull(),
  fields: jsonb('fields').$type<string[]>().notNull().default([]),
  ip: varchar('ip', { length: 64 }),
  createdAt: createdAt(),
}, (t) => [index('audit_logs_created_idx').on(t.createdAt), index('audit_logs_actor_idx').on(t.actorId)]);
