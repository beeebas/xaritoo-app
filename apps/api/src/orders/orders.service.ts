import {
  BadRequestException, ForbiddenException, Inject, Injectable, Logger, NotFoundException,
} from '@nestjs/common';
import { and, count, desc, eq, gte, inArray, lt, ne, or, sql } from 'drizzle-orm';
import { DB, Database, Tx } from '../db/db.module';
import {
  countries, coupons, items, modules, orderItems, orders, orderStatusLogs, parcelCategories,
  ParcelDetails, reviews, itemReviews, riders, stores, users, zones as zonesTable, orderMessages,
} from '../db/schema';
import { bp, orderCode, randomDigits } from '../common/money';
import { roadKm } from '../common/geo';
import { LedgerService } from '../wallet/ledger.service';
import { RealtimeService } from '../realtime/realtime.gateway';
import { ZonesService, Zone } from '../zones/zones.service';
import { SettingsService } from '../settings/settings.service';
import { GoodsOrderInput, ParcelOrderInput, ReviewInput } from './orders.dto';

type Order = typeof orders.$inferSelect;
type OrderStatus = Order['status'];
const ACTIVE_STATUSES: OrderStatus[] = ['placed', 'accepted', 'preparing', 'ready', 'picked_up'];

@Injectable()
export class OrdersService {
  private readonly log = new Logger(OrdersService.name);

  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly zones: ZonesService,
    private readonly ledger: LedgerService,
    private readonly realtime: RealtimeService,
    private readonly settings: SettingsService,
  ) {}

  // ---------- Pricing ----------

  /** Prices a goods order (food, shop, grocery) without saving it. */
  async quoteGoods(userId: number, input: GoodsOrderInput, tx: Tx = this.db) {
    const [store] = await tx.select().from(stores).where(eq(stores.id, input.storeId));
    if (!store || store.status !== 'approved') throw new NotFoundException('Store not found');
    if (!store.isOpen) throw new BadRequestException('Store is closed right now');
    const [storeMod] = await tx.select().from(modules).where(eq(modules.id, store.moduleId));
    // Hotels: guests come from anywhere, so the hotel's own city is used, not the customer's address.
    const isStay = storeMod?.slug === 'stays';
    const zone = isStay
      ? (await tx.select().from(zonesTable).where(eq(zonesTable.id, store.zoneId)))[0]
      : await this.zones.requireZone(input.drop.lat, input.drop.lng, tx);
    if (!isStay && zone.id !== store.zoneId) {
      const [home] = await tx.select({ city: zonesTable.city }).from(zonesTable).where(eq(zonesTable.id, store.zoneId));
      throw new BadRequestException(`This store is in ${home?.city ?? 'another city'} and does not deliver to ${zone.city}. Remove it, or choose an address in ${home?.city ?? 'its city'}.`);
    }
    if (!(await this.zones.moduleEnabled(zone.id, store.moduleId, tx))) {
      throw new BadRequestException('This service is not available in your area');
    }
    if (!input.items.length) throw new BadRequestException('Cart is empty');

    const ids = [...new Set(input.items.map((i) => i.itemId))];
    const rows = await tx.select().from(items).where(and(inArray(items.id, ids), eq(items.storeId, store.id)));
    const byId = new Map(rows.map((r) => [r.id, r]));

    const lines = input.items.map((line) => {
      const item = byId.get(line.itemId);
      if (!item || !item.available) throw new BadRequestException(`Item ${line.itemId} is not available`);
      let unit = item.discountPrice ?? item.price;
      let variation: string | null = null;
      if (line.variation) {
        const v = item.variations.find((x) => x.name === line.variation);
        if (!v) throw new BadRequestException(`Unknown option "${line.variation}" for ${item.name}`);
        unit = v.price;
        variation = v.name;
      } else if (item.variations.length) {
        throw new BadRequestException(`Choose an option for ${item.name}`);
      }
      const addons = (line.addons ?? []).map((name) => {
        const a = item.addons.find((x) => x.name === name);
        if (!a) throw new BadRequestException(`Unknown add-on "${name}" for ${item.name}`);
        return a;
      });
      unit += addons.reduce((s, a) => s + a.price, 0);
      if (item.stock !== null && item.stock < line.quantity) {
        throw new BadRequestException(`Only ${item.stock} left of ${item.name}`);
      }
      return { item, variation, addons, unitPrice: unit, quantity: line.quantity, lineTotal: unit * line.quantity };
    });

    // Wholesale: each item has its own minimum, counted across its options.
    const qtyByItem = new Map<number, number>();
    for (const l of lines) qtyByItem.set(l.item.id, (qtyByItem.get(l.item.id) ?? 0) + l.quantity);
    for (const [id, qty] of qtyByItem) {
      const it = byId.get(id)!;
      const min = it.details?.minQty ?? 1;
      if (qty < min) throw new BadRequestException(`${it.name} is sold in a minimum of ${min}`);
    }
    // Pharmacy: prescription-only items need a prescription photo.
    const rxItems = [...new Set(lines.filter((l) => l.item.details?.rx).map((l) => l.item.name))];

    const [mod] = await tx.select().from(modules).where(eq(modules.id, store.moduleId));
    // Services: a visit time between one hour and 30 days ahead, 7 am to 8 pm Nepal time.
    let scheduledFor: Date | null = null;
    if (mod?.kind === 'booking' && input.scheduledFor) {
      const t = input.scheduledFor.getTime();
      if (t < Date.now() + 60 * 60_000) throw new BadRequestException('Choose a time at least one hour from now');
      if (t > Date.now() + 30 * 86_400_000) throw new BadRequestException('Bookings open up to 30 days ahead');
      const npt = new Date(t + 345 * 60_000);
      const minutes = npt.getUTCHours() * 60 + npt.getUTCMinutes();
      if (minutes < 7 * 60 || minutes > 20 * 60) throw new BadRequestException(isStay ? 'Choose a check-in time between 7 am and 8 pm' : 'Visits can be booked between 7 am and 8 pm');
      scheduledFor = input.scheduledFor;
    }

    const subtotal = lines.reduce((s, l) => s + l.lineTotal, 0);
    if (store.minOrder && subtotal < store.minOrder) {
      throw new BadRequestException(`Minimum order is NPR ${store.minOrder / 100}`);
    }
    const km = roadKm(store.lat, store.lng, input.drop.lat, input.drop.lng);
    const deliveryFee = store.selfDelivery || mod?.kind === 'booking' ? 0 : this.zones.deliveryFee(zone, km);
    const packagingFee = store.packagingFee;
    const tip = input.tip ?? 0;
    const discount = input.couponCode
      ? await this.couponDiscount(tx, userId, input.couponCode, subtotal, store.moduleId, store.id)
      : 0;
    const total = subtotal + packagingFee + deliveryFee + tip - discount;
    const [module] = await tx.select().from(modules).where(eq(modules.id, store.moduleId));
    if (!module?.active) throw new BadRequestException(`${module?.name ?? 'This service'} is not taking orders right now`);
    const commissionBp = store.commissionBp ?? module.defaultCommissionBp;
    const vat = await this.includedVat(tx, zone, subtotal);

    return {
      store, zone, lines, km, scheduledFor, rxItems, isBooking: mod?.kind === 'booking', isStay,
      prescriptionUrl: rxItems.length ? input.prescriptionUrl ?? null : null,
      summary: {
        subtotal, packagingFee, deliveryFee, tip, discount, vat, total,
        commission: bp(subtotal, commissionBp),
        distanceKm: km,
        currency: await this.currency(tx, zone),
      },
    };
  }

  /** Prices a parcel from sender to receiver. */
  async quoteParcel(input: ParcelOrderInput, tx: Tx = this.db) {
    const zone = await this.zones.requireZone(input.sender.lat, input.sender.lng, tx);
    const dropZone = await this.zones.requireZone(input.receiver.lat, input.receiver.lng, tx);
    if (dropZone.id !== zone.id) throw new BadRequestException('Parcel must stay inside one city zone');
    const [cat] = await tx
      .select()
      .from(parcelCategories)
      .where(and(eq(parcelCategories.id, input.categoryId), eq(parcelCategories.zoneId, zone.id)));
    if (!cat || !cat.active) throw new BadRequestException('Parcel category not available here');
    if (input.weightKg > cat.maxWeightKg) throw new BadRequestException(`Max weight is ${cat.maxWeightKg} kg`);
    const [module] = await tx.select().from(modules).where(eq(modules.slug, 'parcel'));
    if (!module || !(await this.zones.moduleEnabled(zone.id, module.id, tx))) {
      throw new BadRequestException('Parcel is not available in your area');
    }
    const km = roadKm(input.sender.lat, input.sender.lng, input.receiver.lat, input.receiver.lng);
    if (km > zone.maxDeliveryKm * 2) throw new BadRequestException('Too far for parcel delivery');
    const deliveryFee = Math.ceil((cat.baseFee + km * cat.perKmFee) / 100) * 100;
    const tip = input.tip ?? 0;
    return {
      zone, module, cat, km,
      summary: {
        subtotal: 0, packagingFee: 0, deliveryFee, tip, discount: 0, vat: 0,
        total: deliveryFee + tip, commission: 0, distanceKm: km, currency: await this.currency(tx, zone),
      },
    };
  }

  private async currency(tx: Tx, zone: Zone) {
    const [c] = await tx.select().from(countries).where(eq(countries.id, zone.countryId));
    return c?.currency ?? 'NPR';
  }

  /** VAT already inside VAT-inclusive prices, for the invoice. */
  private async includedVat(tx: Tx, zone: Zone, amount: number) {
    const [c] = await tx.select().from(countries).where(eq(countries.id, zone.countryId));
    const rate = c?.vatRateBp ?? 0;
    return rate ? Math.round((amount * rate) / (10000 + rate)) : 0;
  }

  private async couponDiscount(tx: Tx, userId: number, code: string, subtotal: number, moduleId: number, storeId: number) {
    const [c] = await tx.select().from(coupons).where(eq(coupons.code, code.toUpperCase()));
    const now = new Date();
    if (!c || !c.active || (c.startsAt && c.startsAt > now) || (c.endsAt && c.endsAt < now)) {
      throw new BadRequestException('Coupon is not valid');
    }
    if (c.moduleId && c.moduleId !== moduleId) throw new BadRequestException('Coupon is not valid for this service');
    if (c.storeId && c.storeId !== storeId) throw new BadRequestException('Coupon is not valid for this store');
    if (subtotal < c.minOrder) throw new BadRequestException(`Coupon needs a minimum order of NPR ${c.minOrder / 100}`);
    const notCancelled = and(eq(orders.customerId, userId), inArray(orders.status, [...ACTIVE_STATUSES, 'delivered']));
    const [{ used }] = await tx.select({ used: count() }).from(orders).where(and(notCancelled, eq(orders.couponCode, c.code)));
    if (used >= c.perUserLimit) throw new BadRequestException('You have already used this coupon');
    if (c.firstOrderOnly) {
      const [{ n }] = await tx.select({ n: count() }).from(orders).where(notCancelled);
      if (n > 0) throw new BadRequestException('Coupon is for first orders only');
    }
    let d = c.type === 'percent' ? bp(subtotal, c.value) : c.value;
    if (c.maxDiscount) d = Math.min(d, c.maxDiscount);
    return Math.min(d, subtotal);
  }

  // ---------- Placing orders ----------

  async placeGoods(userId: number, input: GoodsOrderInput) {
    return this.db.transaction(async (tx) => {
      await this.checkMethod(input.paymentMethod);
      const q = await this.quoteGoods(userId, input, tx);
      // The quote only reports these; placing the order needs them.
      if (q.isBooking && !q.scheduledFor) throw new BadRequestException('Choose a date and time for the visit');
      if (q.rxItems.length && !q.prescriptionUrl) {
        throw new BadRequestException(`Upload a photo of your prescription for ${q.rxItems.join(', ')}`);
      }
      if (q.store.isDemo) {
        throw new BadRequestException('This is a sample store for previewing Xaritoo, so it cannot take orders yet.');
      }
      this.checkCod(input.paymentMethod, q.summary.total, q.zone);
      for (const l of q.lines) {
        if (l.item.stock === null) continue;
        const updated = await tx
          .update(items)
          .set({ stock: sql`${items.stock} - ${l.quantity}` })
          .where(and(eq(items.id, l.item.id), gte(items.stock, l.quantity)))
          .returning({ id: items.id });
        if (!updated.length) throw new BadRequestException(`${l.item.name} just sold out`);
      }
      const order = await this.insertOrder(tx, {
        type: 'goods', customerId: userId, storeId: q.store.id, moduleId: q.store.moduleId, zoneId: q.zone.id,
        paymentMethod: input.paymentMethod, summary: q.summary, couponCode: input.couponCode?.toUpperCase() ?? null,
        drop: input.drop, pickup: { lat: q.store.lat, lng: q.store.lng }, note: input.note ?? null, parcel: null,
        scheduledFor: q.scheduledFor, prescriptionUrl: q.prescriptionUrl,
      });
      await tx.insert(orderItems).values(
        q.lines.map((l) => ({
          orderId: order.id, itemId: l.item.id, name: l.item.name, variation: l.variation, addons: l.addons,
          unitPrice: l.unitPrice, quantity: l.quantity, lineTotal: l.lineTotal,
        })),
      );
      return this.afterInsert(tx, order, userId);
    }).then((o) => this.notify(o));
  }

  async placeParcel(userId: number, input: ParcelOrderInput) {
    return this.db.transaction(async (tx) => {
      await this.checkMethod(input.paymentMethod);
      const q = await this.quoteParcel(input, tx);
      if (input.payer === 'receiver' && input.paymentMethod !== 'cod') {
        throw new BadRequestException('Receiver can only pay cash on delivery');
      }
      this.checkCod(input.paymentMethod, q.summary.total, q.zone);
      const parcel: ParcelDetails = {
        categoryId: q.cat.id, categoryName: q.cat.name, weightKg: input.weightKg, note: input.note,
        sender: input.sender, receiver: input.receiver, payer: input.payer,
      };
      const order = await this.insertOrder(tx, {
        type: 'parcel', customerId: userId, storeId: null, moduleId: q.module.id, zoneId: q.zone.id,
        paymentMethod: input.paymentMethod, summary: q.summary, couponCode: null,
        drop: input.receiver, pickup: input.sender, note: input.note ?? null, parcel,
      });
      return this.afterInsert(tx, order, userId);
    }).then((o) => {
      this.notify(o);
      if (o.status === 'placed') this.offerToRiders(o);
      return o;
    });
  }

  private async checkMethod(method: 'cod' | 'wallet' | 'esewa' | 'khalti') {
    const pay = await this.settings.get('payments');
    if (!pay[method].enabled) throw new BadRequestException('This payment method is turned off');
  }

  private checkCod(method: string, total: number, zone: Zone) {
    if (method === 'cod' && zone.codLimit > 0 && total > zone.codLimit) {
      throw new BadRequestException(`Cash on delivery is allowed up to NPR ${zone.codLimit / 100}`);
    }
  }

  private async insertOrder(tx: Tx, o: {
    type: 'goods' | 'parcel'; customerId: number; storeId: number | null; moduleId: number; zoneId: number;
    paymentMethod: 'cod' | 'wallet' | 'esewa' | 'khalti';
    summary: Awaited<ReturnType<OrdersService['quoteParcel']>>['summary'];
    couponCode: string | null; drop: { line: string; lat: number; lng: number }; pickup: { lat: number; lng: number };
    note: string | null; parcel: ParcelDetails | null;
    scheduledFor?: Date | null; prescriptionUrl?: string | null;
  }) {
    const online = o.paymentMethod === 'esewa' || o.paymentMethod === 'khalti';
    const [order] = await tx.insert(orders).values({
      code: orderCode(), type: o.type, customerId: o.customerId, storeId: o.storeId, moduleId: o.moduleId,
      zoneId: o.zoneId, status: online ? 'pending_payment' : 'placed', paymentMethod: o.paymentMethod,
      currency: o.summary.currency, subtotal: o.summary.subtotal, packagingFee: o.summary.packagingFee,
      deliveryFee: o.summary.deliveryFee, discount: o.summary.discount, vat: o.summary.vat, tip: o.summary.tip,
      total: o.summary.total, commission: o.summary.commission, distanceKm: o.summary.distanceKm,
      couponCode: o.couponCode, dropLine: o.drop.line, dropLat: o.drop.lat, dropLng: o.drop.lng,
      pickupLat: o.pickup.lat, pickupLng: o.pickup.lng, note: o.note, parcel: o.parcel,
      pickupOtp: o.type === 'parcel' ? randomDigits(4) : null, deliveryOtp: randomDigits(4),
      scheduledFor: o.scheduledFor ?? null, prescriptionUrl: o.prescriptionUrl ?? null,
    }).returning();
    return order;
  }

  private async afterInsert(tx: Tx, order: Order, userId: number) {
    if (order.paymentMethod === 'wallet') {
      await this.ledger.post(tx, `Wallet payment for order ${order.code}`, [
        { account: `wallet:${userId}`, amount: -order.total },
        { account: `order:${order.id}`, amount: order.total },
      ], order.id);
      [order] = await tx.update(orders).set({ paymentStatus: 'paid' }).where(eq(orders.id, order.id)).returning();
    }
    await this.log_(tx, order.id, order.status, userId);
    return order;
  }

  /** Called by the payments module once eSewa or Khalti confirms payment. */
  async markPaid(tx: Tx, orderId: number, gateway: string) {
    const [order] = await tx.select().from(orders).where(eq(orders.id, orderId)).for('update');
    if (!order) throw new NotFoundException('Order not found');
    if (order.paymentStatus === 'paid') return order;
    if (['cancelled', 'rejected'].includes(order.status) || order.paymentStatus === 'refunded') {
      // Paid after the order was closed: the money goes to the customer's wallet.
      await this.ledger.post(tx, `${gateway} payment for closed order ${order.code}, moved to wallet`, [
        { account: `gateway:${gateway}`, amount: -order.total },
        { account: `wallet:${order.customerId}`, amount: order.total },
      ], order.id);
      const [closed] = await tx.update(orders).set({ paymentStatus: 'refunded', updatedAt: new Date() }).where(eq(orders.id, orderId)).returning();
      return closed;
    }
    await this.ledger.post(tx, `${gateway} payment for order ${order.code}`, [
      { account: `gateway:${gateway}`, amount: -order.total },
      { account: `order:${order.id}`, amount: order.total },
    ], order.id);
    const nextStatus = order.status === 'pending_payment' ? 'placed' : order.status;
    const [updated] = await tx
      .update(orders)
      .set({ paymentStatus: 'paid', status: nextStatus, updatedAt: new Date() })
      .where(eq(orders.id, orderId))
      .returning();
    if (nextStatus !== order.status) await this.log_(tx, orderId, nextStatus, null, `Paid by ${gateway}`);
    return updated;
  }

  afterPaid(order: Order) {
    this.notify(order);
    if (order.type === 'parcel' && order.status === 'placed') this.offerToRiders(order);
  }

  // ---------- Status changes ----------

  /** Vendor actions on a goods order. */
  async vendorAction(ownerId: number, orderId: number, action: 'accept' | 'reject' | 'preparing' | 'ready', reason?: string) {
    const order = await this.db.transaction(async (tx) => {
      const order = await this.loadForStoreOwner(tx, ownerId, orderId);
      const map: Record<typeof action, { from: OrderStatus[]; to: OrderStatus }> = {
        accept: { from: ['placed'], to: 'accepted' },
        reject: { from: ['placed'], to: 'rejected' },
        preparing: { from: ['accepted'], to: 'preparing' },
        ready: { from: ['accepted', 'preparing'], to: 'ready' },
      };
      const rule = map[action];
      if (!rule.from.includes(order.status)) {
        throw new BadRequestException(`Cannot ${action} an order that is ${order.status}`);
      }
      if (action === 'reject') return this.cancelInTx(tx, order, ownerId, reason ?? 'Rejected by store', 'rejected');
      return this.setStatus(tx, order, rule.to, ownerId);
    });
    this.notify(order);
    if (action === 'accept') {
      const [store] = await this.db.select().from(stores).where(eq(stores.id, order.storeId!));
      if (!store.selfDelivery) this.offerToRiders(order);
    }
    return order;
  }

  /** Self-delivery stores hand over the order themselves. */
  async vendorDeliver(ownerId: number, orderId: number, otp: string) {
    const order = await this.db.transaction(async (tx) => {
      const order = await this.loadForStoreOwner(tx, ownerId, orderId);
      const [store] = await tx.select().from(stores).where(eq(stores.id, order.storeId!));
      if (!store.selfDelivery) throw new ForbiddenException('This store uses platform riders');
      if (!['accepted', 'preparing', 'ready', 'picked_up'].includes(order.status)) {
        throw new BadRequestException(`Cannot deliver an order that is ${order.status}`);
      }
      if (otp !== order.deliveryOtp) throw new BadRequestException('Wrong delivery code');
      return this.completeDelivery(tx, order, ownerId);
    });
    this.notify(order);
    return order;
  }

  /** Rider takes an offer. Atomic, so two riders can never get the same order. */
  async riderAccept(riderUserId: number, orderId: number) {
    const { order } = await this.db.transaction(async (tx) => {
      const rider = await this.loadRider(tx, riderUserId);
      if (!rider.online) throw new BadRequestException('Go online first');
      if (rider.cashLimit > 0 && rider.cashInHand >= rider.cashLimit) {
        throw new BadRequestException('Deposit your cash in hand before taking new orders');
      }
      const eligible: OrderStatus[] = ['accepted', 'preparing', 'ready', 'placed'];
      const [current] = await tx.select().from(orders).where(eq(orders.id, orderId));
      if (!current || current.zoneId !== rider.zoneId) throw new NotFoundException('Offer not found');
      if (current.type === 'goods' && current.status === 'placed') {
        throw new BadRequestException('Store has not accepted this order yet');
      }
      const [taken] = await tx
        .update(orders)
        .set({
          riderId: rider.id,
          status: current.type === 'parcel' ? 'accepted' : current.status,
          updatedAt: new Date(),
        })
        .where(and(eq(orders.id, orderId), sql`${orders.riderId} IS NULL`, inArray(orders.status, eligible)))
        .returning();
      if (!taken) throw new BadRequestException('Another rider already took this order');
      await this.log_(tx, orderId, taken.status, riderUserId, 'Rider assigned');
      return { order: taken };
    });
    this.notify(order, riderUserId);
    return order;
  }

  async riderPickup(riderUserId: number, orderId: number, otp?: string) {
    const order = await this.db.transaction(async (tx) => {
      const { order } = await this.loadForRider(tx, riderUserId, orderId);
      if (order.type === 'goods' && order.status !== 'ready') {
        throw new BadRequestException('Order is not ready yet');
      }
      if (order.type === 'parcel') {
        if (order.status !== 'accepted') throw new BadRequestException(`Cannot pick up, order is ${order.status}`);
        if (otp !== order.pickupOtp) throw new BadRequestException('Wrong pickup code from sender');
      }
      return this.setStatus(tx, order, 'picked_up', riderUserId);
    });
    this.notify(order, riderUserId);
    return order;
  }

  async riderDeliver(riderUserId: number, orderId: number, otp: string) {
    const order = await this.db.transaction(async (tx) => {
      const { order } = await this.loadForRider(tx, riderUserId, orderId);
      if (order.status !== 'picked_up') throw new BadRequestException(`Cannot deliver, order is ${order.status}`);
      if (otp !== order.deliveryOtp) throw new BadRequestException('Wrong delivery code');
      return this.completeDelivery(tx, order, riderUserId);
    });
    this.notify(order, riderUserId);
    return order;
  }

  async customerCancel(userId: number, orderId: number, reason?: string) {
    const order = await this.db.transaction(async (tx) => {
      const [order] = await tx.select().from(orders).where(and(eq(orders.id, orderId), eq(orders.customerId, userId))).for('update');
      if (!order) throw new NotFoundException('Order not found');
      const cancellable: OrderStatus[] = order.type === 'parcel' ? ['pending_payment', 'placed'] : ['pending_payment', 'placed'];
      if (!cancellable.includes(order.status)) {
        throw new BadRequestException('Order can no longer be cancelled, contact support');
      }
      return this.cancelInTx(tx, order, userId, reason ?? 'Cancelled by customer', 'cancelled');
    });
    this.notify(order);
    return order;
  }

  async adminCancel(adminId: number, orderId: number, reason: string) {
    const order = await this.db.transaction(async (tx) => {
      const [order] = await tx.select().from(orders).where(eq(orders.id, orderId));
      if (!order) throw new NotFoundException('Order not found');
      if (['delivered', 'cancelled', 'rejected'].includes(order.status)) {
        throw new BadRequestException(`Order is already ${order.status}`);
      }
      return this.cancelInTx(tx, order, adminId, reason, 'cancelled');
    });
    this.notify(order);
    return order;
  }

  /** Cancels orders whose online payment never came, which puts the held stock back on sale. */
  async expireUnpaid(minutes: number, skip: Set<number> = new Set()) {
    const cutoff = new Date(Date.now() - minutes * 60_000);
    const giveUp = Date.now() - 120 * 60_000;
    const stale = await this.db.select({ id: orders.id, createdAt: orders.createdAt }).from(orders)
      .where(and(eq(orders.status, 'pending_payment'), lt(orders.createdAt, cutoff)));
    let n = 0;
    for (const { id, createdAt } of stale) {
      if (skip.has(id) && createdAt.getTime() > giveUp) continue;
      try {
        const o = await this.db.transaction(async (tx) => {
          const [order] = await tx.select().from(orders).where(eq(orders.id, id)).for('update');
          if (order.status !== 'pending_payment') return null;
          return this.cancelInTx(tx, order, null, 'Payment was not completed in time', 'cancelled');
        });
        if (o) { this.notify(o); n++; }
      } catch (e) {
        this.log.error(`Expire unpaid order ${id} failed: ${(e as Error).message}`);
      }
    }
    return n;
  }

  /** Rejects store orders that were not accepted in time and refunds them. */
  async expireUnaccepted(minutes: number) {
    const cutoff = new Date(Date.now() - minutes * 60_000);
    const stale = await this.db
      .select({ id: orders.id })
      .from(orders)
      .where(and(
        eq(orders.type, 'goods'), eq(orders.status, 'placed'), lt(orders.createdAt, cutoff),
        // Orders paid online reach the store when the payment lands, so their clock starts then.
        or(inArray(orders.paymentMethod, ['cod', 'wallet']), lt(orders.updatedAt, cutoff)),
      ));
    for (const { id } of stale) {
      try {
        const o = await this.db.transaction(async (tx) => {
          const [order] = await tx.select().from(orders).where(eq(orders.id, id));
          if (order.status !== 'placed') return order;
          return this.cancelInTx(tx, order, null, 'Store did not respond in time', 'rejected');
        });
        this.notify(o);
      } catch (e) {
        this.log.error(`Expire order ${id} failed: ${(e as Error).message}`);
      }
    }
    return stale.length;
  }

  private async cancelInTx(tx: Tx, order: Order, actorId: number | null, reason: string, to: 'cancelled' | 'rejected') {
    if (order.paymentStatus === 'paid') {
      await this.ledger.post(tx, `Refund to wallet for order ${order.code}`, [
        { account: `order:${order.id}`, amount: -order.total },
        { account: `wallet:${order.customerId}`, amount: order.total },
      ], order.id);
    }
    const lines = await tx.select().from(orderItems).where(eq(orderItems.orderId, order.id));
    for (const l of lines) {
      await tx
        .update(items)
        .set({ stock: sql`${items.stock} + ${l.quantity}` })
        .where(and(eq(items.id, l.itemId), sql`${items.stock} IS NOT NULL`));
    }
    const [updated] = await tx
      .update(orders)
      .set({
        status: to, cancelReason: reason, updatedAt: new Date(),
        paymentStatus: order.paymentStatus === 'paid' ? 'refunded' : order.paymentStatus,
      })
      .where(eq(orders.id, order.id))
      .returning();
    await this.log_(tx, order.id, to, actorId, reason);
    return updated;
  }

  /**
   * Marks delivered and splits the money:
   * store gets subtotal + packaging - commission, rider gets their share of the delivery fee + tip,
   * platform keeps the rest. COD cash is recorded as held by the rider.
   */
  private async completeDelivery(tx: Tx, order: Order, actorId: number) {
    const [zoneRow] = await tx.select().from(zonesTable).where(eq(zonesTable.id, order.zoneId));
    if (order.paymentStatus !== 'paid') {
      if (order.paymentMethod !== 'cod') throw new BadRequestException('Order is not paid');
      const cashHolder = order.riderId ? `rider_cash:${order.riderId}` : `store:${order.storeId}`;
      await this.ledger.post(tx, `Cash collected for order ${order.code}`, [
        { account: cashHolder, amount: -order.total },
        { account: `order:${order.id}`, amount: order.total },
      ], order.id);
    }
    const storeShare = order.storeId ? order.subtotal + order.packagingFee - order.commission : 0;
    const riderShare = order.riderId ? bp(order.deliveryFee, zoneRow.riderShareBp) + order.tip : 0;
    const platform = order.total - storeShare - riderShare;
    await this.ledger.post(tx, `Settlement for order ${order.code}`, [
      { account: `order:${order.id}`, amount: -order.total },
      ...(order.storeId ? [{ account: `store:${order.storeId}`, amount: storeShare }] : []),
      ...(order.riderId ? [{ account: `rider:${order.riderId}`, amount: riderShare }] : []),
      { account: 'platform', amount: platform },
    ], order.id);
    await tx
      .update(users)
      .set({ loyaltyPoints: sql`${users.loyaltyPoints} + ${Math.floor(order.total / 10000)}` })
      .where(eq(users.id, order.customerId));
    const [updated] = await tx
      .update(orders)
      .set({ status: 'delivered', paymentStatus: 'paid', settled: true, updatedAt: new Date() })
      .where(eq(orders.id, order.id))
      .returning();
    await this.log_(tx, order.id, 'delivered', actorId);
    return updated;
  }

  // ---------- Reads ----------

  /** The customer's orders, each with its store and a short list of what was in it. */
  async listForCustomer(userId: number) {
    const list = await this.db.select().from(orders).where(eq(orders.customerId, userId)).orderBy(desc(orders.id)).limit(50);
    if (!list.length) return [];
    const storeIds = [...new Set(list.map((o) => o.storeId).filter((x): x is number => x !== null))];
    const shops = storeIds.length
      ? await this.db.select({ id: stores.id, name: stores.name, logoUrl: stores.logoUrl, coverUrl: stores.coverUrl }).from(stores).where(inArray(stores.id, storeIds))
      : [];
    const lines = await this.db
      .select({ orderId: orderItems.orderId, name: orderItems.name, quantity: orderItems.quantity, imageUrl: items.imageUrl })
      .from(orderItems).leftJoin(items, eq(items.id, orderItems.itemId))
      .where(inArray(orderItems.orderId, list.map((o) => o.id))).orderBy(orderItems.id);
    const shop = new Map(shops.map((x) => [x.id, x]));
    return list.map(({ deliveryOtp, pickupOtp, ...o }) => {
      const mine = lines.filter((l) => l.orderId === o.id);
      return {
        ...o,
        store: o.storeId ? shop.get(o.storeId) ?? null : null,
        itemCount: mine.reduce((n, l) => n + l.quantity, 0),
        summary: mine.slice(0, 3).map((l) => `${l.quantity} × ${l.name}`).join(', ') + (mine.length > 3 ? ` and ${mine.length - 3} more` : ''),
        images: mine.map((l) => l.imageUrl).filter(Boolean).slice(0, 3),
      };
    });
  }

  async detail(user: { id: number; role: string }, orderId: number) {
    const [order] = await this.db.select().from(orders).where(eq(orders.id, orderId));
    if (!order) throw new NotFoundException('Order not found');
    const allowed = await this.canView(user, order);
    if (!allowed) throw new NotFoundException('Order not found');
    const lines = (await this.db.select({ line: orderItems, imageUrl: items.imageUrl }).from(orderItems)
      .leftJoin(items, eq(items.id, orderItems.itemId)).where(eq(orderItems.orderId, orderId)))
      .map((r) => ({ ...r.line, imageUrl: r.imageUrl }));
    const [store] = order.storeId
      ? await this.db.select({ id: stores.id, name: stores.name, address: stores.address, logoUrl: stores.logoUrl, coverUrl: stores.coverUrl }).from(stores).where(eq(stores.id, order.storeId))
      : [null];
    const timeline = await this.db.select().from(orderStatusLogs).where(eq(orderStatusLogs.orderId, orderId)).orderBy(orderStatusLogs.id);
    let rider = null;
    if (order.riderId) {
      [rider] = await this.db
        .select({ id: riders.id, name: users.name, phone: users.phone, vehicleNumber: riders.vehicleNumber, lat: riders.lat, lng: riders.lng })
        .from(riders).innerJoin(users, eq(riders.userId, users.id)).where(eq(riders.id, order.riderId));
    }
    const isCustomer = order.customerId === user.id;
    const { deliveryOtp, pickupOtp, ...rest } = order;
    return {
      ...rest,
      // Only the customer sees the codes; riders must ask for them at the door.
      ...(isCustomer ? { deliveryOtp, pickupOtp } : {}),
      items: lines, timeline, rider, store: store ?? null,
    };
  }

  /** Who the user is on this order, or null if they cannot see it. */
  private async roleOn(user: { id: number; role: string }, order: Order): Promise<'customer' | 'store' | 'rider' | 'admin' | null> {
    if (order.customerId === user.id) return 'customer';
    if (order.storeId) {
      const [s] = await this.db.select({ ownerId: stores.ownerId }).from(stores).where(eq(stores.id, order.storeId));
      if (s?.ownerId === user.id) return 'store';
    }
    if (order.riderId) {
      const [r] = await this.db.select({ userId: riders.userId }).from(riders).where(eq(riders.id, order.riderId));
      if (r?.userId === user.id) return 'rider';
    }
    return user.role === 'admin' ? 'admin' : null;
  }

  async messages(user: { id: number; role: string }, orderId: number) {
    const [order] = await this.db.select().from(orders).where(eq(orders.id, orderId));
    if (!order || !(await this.roleOn(user, order))) throw new NotFoundException('Order not found');
    const rows = await this.db.select({ id: orderMessages.id, senderRole: orderMessages.senderRole, senderId: orderMessages.senderId, body: orderMessages.body, createdAt: orderMessages.createdAt, name: users.name })
      .from(orderMessages).innerJoin(users, eq(users.id, orderMessages.senderId))
      .where(eq(orderMessages.orderId, orderId)).orderBy(orderMessages.id).limit(500);
    return rows.map(({ senderId, name, ...m }) => ({ ...m, mine: senderId === user.id, name: m.senderRole === 'customer' ? (name ?? 'Customer').split(' ')[0] : null }));
  }

  async sendMessage(user: { id: number; role: string }, orderId: number, body: string) {
    const text = body.trim();
    if (!text) throw new BadRequestException('Write a message first');
    const [order] = await this.db.select().from(orders).where(eq(orders.id, orderId));
    const role = order ? await this.roleOn(user, order) : null;
    if (!order || !role) throw new NotFoundException('Order not found');
    const ended = ['delivered', 'cancelled', 'rejected'].includes(order.status);
    const age = Date.now() - new Date(order.updatedAt ?? order.createdAt).getTime();
    if (ended && age > 3 * 24 * 3600_000) throw new BadRequestException('This chat closed three days after the order ended');
    const [msg] = await this.db.insert(orderMessages).values({ orderId, senderId: user.id, senderRole: role, body: text }).returning();
    let riderUserId: number | undefined;
    if (order.riderId) [{ userId: riderUserId }] = await this.db.select({ userId: riders.userId }).from(riders).where(eq(riders.id, order.riderId));
    this.realtime.orderMessage(order, { id: msg.id }, riderUserId);
    return { ...msg, mine: true };
  }

  private async canView(user: { id: number; role: string }, order: Order) {
    if (user.role === 'admin' || order.customerId === user.id) return true;
    if (order.storeId) {
      const [s] = await this.db.select().from(stores).where(eq(stores.id, order.storeId));
      if (s?.ownerId === user.id) return true;
    }
    if (order.riderId) {
      const [r] = await this.db.select().from(riders).where(eq(riders.id, order.riderId));
      if (r?.userId === user.id) return true;
    }
    return false;
  }

  async review(userId: number, orderId: number, input: ReviewInput) {
    return this.db.transaction(async (tx) => {
      const [order] = await tx.select().from(orders).where(and(eq(orders.id, orderId), eq(orders.customerId, userId)));
      if (!order) throw new NotFoundException('Order not found');
      if (order.status !== 'delivered') throw new BadRequestException('You can review after delivery');
      if (order.rated) throw new BadRequestException('Already reviewed');
      const [r] = await tx.insert(reviews).values({
        orderId, userId, storeId: order.storeId, riderId: order.riderId,
        storeRating: order.storeId ? input.storeRating ?? null : null,
        riderRating: order.riderId ? input.riderRating ?? null : null,
        comment: input.comment ?? null,
      }).returning();
      // Product ratings: only for items that were in this order, once each.
      if (input.items?.length) {
        const lines = await tx.select({ itemId: orderItems.itemId, variation: orderItems.variation }).from(orderItems).where(eq(orderItems.orderId, orderId));
        const inOrder = new Map(lines.map((l) => [l.itemId, l.variation]));
        const seen = new Set<number>();
        for (const it of input.items) {
          if (!inOrder.has(it.itemId)) throw new BadRequestException('You can only review items from this order');
          if (seen.has(it.itemId)) continue;
          seen.add(it.itemId);
          await tx.insert(itemReviews).values({
            orderId, itemId: it.itemId, userId, rating: it.rating, comment: it.comment?.trim() || null, variation: inOrder.get(it.itemId) ?? null,
          });
          await tx.update(items).set({ ratingSum: sql`${items.ratingSum} + ${it.rating}`, ratingCount: sql`${items.ratingCount} + 1` }).where(eq(items.id, it.itemId));
        }
      }
      if (order.storeId && input.storeRating) {
        await tx.update(stores).set({
          ratingSum: sql`${stores.ratingSum} + ${input.storeRating}`,
          ratingCount: sql`${stores.ratingCount} + 1`,
        }).where(eq(stores.id, order.storeId));
      }
      await tx.update(orders).set({ rated: true }).where(eq(orders.id, orderId));
      return r;
    });
  }

  // ---------- Helpers ----------

  private async setStatus(tx: Tx, order: Order, status: OrderStatus, actorId: number) {
    const [updated] = await tx
      .update(orders)
      .set({ status, updatedAt: new Date() })
      .where(and(eq(orders.id, order.id), eq(orders.status, order.status)))
      .returning();
    if (!updated) throw new BadRequestException('Order changed, refresh and try again');
    await this.log_(tx, order.id, status, actorId);
    return updated;
  }

  private async log_(tx: Tx, orderId: number, status: OrderStatus, actorId: number | null, note?: string) {
    await tx.insert(orderStatusLogs).values({ orderId, status, actorId, note: note ?? null });
  }

  private async loadForStoreOwner(tx: Tx, ownerId: number, orderId: number) {
    const [row] = await tx
      .select({ order: orders })
      .from(orders)
      .innerJoin(stores, eq(orders.storeId, stores.id))
      .where(and(eq(orders.id, orderId), eq(stores.ownerId, ownerId)));
    if (!row) throw new NotFoundException('Order not found');
    return row.order;
  }

  private async loadRider(tx: Tx, userId: number) {
    const [rider] = await tx.select().from(riders).where(eq(riders.userId, userId));
    if (!rider || rider.status !== 'approved') throw new ForbiddenException('Rider account not approved');
    return rider;
  }

  private async loadForRider(tx: Tx, userId: number, orderId: number) {
    const rider = await this.loadRider(tx, userId);
    const [order] = await tx.select().from(orders).where(and(eq(orders.id, orderId), eq(orders.riderId, rider.id)));
    if (!order) throw new NotFoundException('Order not found');
    return { order, rider };
  }

  private notify(order: Order, riderUserId?: number) {
    this.realtime.orderUpdated(order, riderUserId);
    return order;
  }

  private offerToRiders(order: Order) {
    this.realtime.newOffer(order.zoneId, {
      orderId: order.id, type: order.type, pickup: { lat: order.pickupLat, lng: order.pickupLng },
      drop: { lat: order.dropLat, lng: order.dropLng }, distanceKm: order.distanceKm, deliveryFee: order.deliveryFee,
    });
  }

  /** Orders a rider can take: in their zone, no rider yet, ready for dispatch, nearest pickup first. */
  async offersFor(riderUserId: number, radiusKm = 5) {
    const rider = await this.loadRider(this.db, riderUserId);
    const open = await this.db
      .select()
      .from(orders)
      .where(and(
        eq(orders.zoneId, rider.zoneId),
        sql`${orders.riderId} IS NULL`,
        inArray(orders.status, ['placed', 'accepted', 'preparing', 'ready']),
        ne(orders.status, 'pending_payment'),
      ))
      .orderBy(orders.id)
      .limit(100);
    const selfDelivery = new Set(
      (await this.db.select({ id: stores.id }).from(stores).where(eq(stores.selfDelivery, true))).map((s) => s.id),
    );
    return open
      .filter((o) => (o.type === 'parcel' ? o.status === 'placed' : o.status !== 'placed'))
      .filter((o) => !o.storeId || !selfDelivery.has(o.storeId))
      .map((o) => ({
        orderId: o.id, code: o.code, type: o.type, status: o.status,
        pickup: { lat: o.pickupLat, lng: o.pickupLng }, drop: { lat: o.dropLat, lng: o.dropLng, line: o.dropLine },
        tripKm: o.distanceKm, paymentMethod: o.paymentMethod, cashToCollect: o.paymentStatus === 'paid' ? 0 : o.total,
        pickupKm: rider.lat != null && rider.lng != null ? roadKm(rider.lat, rider.lng, o.pickupLat, o.pickupLng) : null,
        deliveryFee: o.deliveryFee,
      }))
      .filter((o) => o.pickupKm === null || o.pickupKm <= radiusKm)
      .sort((a, b) => (a.pickupKm ?? 0) - (b.pickupKm ?? 0));
  }
}

