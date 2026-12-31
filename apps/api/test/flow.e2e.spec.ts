/**
 * End-to-end flows against a real PostgreSQL database.
 * Payment gateways are mocked; everything else runs for real.
 */
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { Pool } from 'pg';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/main';
import { runMigrations } from '../src/db/migrate';
import { seed } from '../src/db/seed';
import { esewaSign, PaymentGateways } from '../src/payments/gateways';
import { OAuth2Client } from 'google-auth-library';
import { LaunchService } from '../src/launch/launch.service';
import { MailerService } from '../src/outreach/mailer.service';
import { OutreachController } from '../src/outreach/outreach.controller';

const DB_URL = process.env.TEST_DATABASE_URL ?? 'postgres://superapp:superapp@localhost:5432/superapp_test';
const KTM = { lat: 27.7172, lng: 85.324 }; // Kathmandu, inside the seeded zone
const STORE_POS = { lat: 27.7105, lng: 85.3168 };
const HOME = { line: 'Baluwatar, Kathmandu', lat: 27.7275, lng: 85.3305 };

const gatewayMock = {
  esewaForm: jest.fn((uuid: string, amount: number) => ({ formUrl: 'https://test', fields: { transaction_uuid: uuid, total_amount: amount / 100 } })),
  decodeEsewa: jest.requireActual('../src/payments/gateways').PaymentGateways.prototype.decodeEsewa,
  esewaStatus: jest.fn(async () => ({ status: 'COMPLETE', ref: 'ESEWA-REF-1' })),
  khaltiInitiate: jest.fn(async () => ({ pidx: 'PIDX123', paymentUrl: 'https://test.khalti' })),
  khaltiLookup: jest.fn(),
};

let app: INestApplication;
let http: ReturnType<typeof request>;
let pool: Pool;

async function login(phone: string) {
  await http.post('/v1/auth/otp/request').send({ phone }).expect(201);
  const res = await http.post('/v1/auth/otp/verify').send({ phone, code: '123456' }).expect(201);
  return res.body.accessToken as string;
}
const as = (token: string) => ({ Authorization: `Bearer ${token}` });

beforeAll(async () => {
  process.env.OTP_FIXED_CODE = '123456';
  process.env.ADMIN_PHONE = '+9779800000000';
  process.env.RATE_LIMIT_PER_MIN = '10000';
  const admin = new Pool({ connectionString: DB_URL.replace(/\/[^/]+$/, '/superapp') });
  await admin.query('DROP DATABASE IF EXISTS superapp_test WITH (FORCE)');
  await admin.query('CREATE DATABASE superapp_test');
  await admin.end();
  process.env.DATABASE_URL = DB_URL;
  await runMigrations(DB_URL);
  await seed(DB_URL);
  pool = new Pool({ connectionString: DB_URL });

  const mod = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(PaymentGateways)
    .useValue(gatewayMock)
    .compile();
  app = configureApp(mod.createNestApplication());
  await app.init();
  http = request(app.getHttpServer());
});

afterAll(async () => {
  await pool?.end();
  await app?.close();
});

const sumLedger = async () => Number((await pool.query('SELECT COALESCE(SUM(amount),0) s FROM ledger_entries')).rows[0].s);

describe('Phase 1 flows', () => {
  let adminT: string, vendorT: string, customerT: string, riderT: string, rider2T: string;
  let storeId: number, momoId: number, cokeId: number, riderId: number;

  it('health and zone lookup', async () => {
    await http.get('/health').expect(200);
    const z = await http.get('/v1/zones/resolve').query(KTM).expect(200);
    expect(z.body.zone.city).toBe('Kathmandu');
    expect(z.body.modules.map((m: { slug: string }) => m.slug)).toEqual(['food', 'grocery', 'ecommerce', 'parcel', 'pharmacy', 'services', 'wholesale', 'stays']);
    const outside = await http.get('/v1/zones/resolve').query({ lat: 28.2, lng: 84.0 }).expect(200);
    expect(outside.body.zone).toBeNull();
    const butwal = await http.get('/v1/zones/resolve').query({ lat: 27.7, lng: 83.46 }).expect(200);
    expect(butwal.body.zone.city).toBe('Butwal');
  });

  it('login rules', async () => {
    await http.post('/v1/auth/otp/request').send({ phone: '12' }).expect(400);
    await http.post('/v1/auth/otp/request').send({ phone: '9811111111' }).expect(201);
    await http.post('/v1/auth/otp/verify').send({ phone: '9811111111', code: '000000' }).expect(401);
    const ok = await http.post('/v1/auth/otp/verify').send({ phone: '9811111111', code: '123456' }).expect(201);
    expect(ok.body.user.phone).toBe('+9779811111111');
    const r = await http.post('/v1/auth/refresh').send({ refreshToken: ok.body.refreshToken }).expect(201);
    expect(r.body.accessToken).toBeTruthy();
    await http.post('/v1/auth/refresh').send({ refreshToken: ok.body.refreshToken }).expect(401); // rotated
    await http.get('/v1/me').expect(401);
  });

  it('vendor applies, admin approves, vendor builds a menu', async () => {
    adminT = await login('+9779800000000');
    vendorT = await login('9822222222');
    const s = await http.post('/v1/vendor/apply').set(as(vendorT))
      .send({ module: 'food', name: 'Thamel Momo House', address: 'Thamel', ...STORE_POS }).expect(201);
    storeId = s.body.id;
    await http.post('/v1/vendor/items').set(as(vendorT)).send({ name: 'x', price: 100 }).expect(403); // not vendor yet
    await http.patch(`/v1/admin/stores/${storeId}`).set(as(adminT)).send({ status: 'approved' }).expect(200);
    vendorT = await login('9822222222'); // new token carries the vendor role
    await http.patch('/v1/vendor/store').set(as(vendorT)).send({ packagingFee: 2000, minOrder: 20000 }).expect(200);
    const cat = await http.post('/v1/vendor/categories').set(as(vendorT)).send({ name: 'Momo' }).expect(201);
    const momo = await http.post('/v1/vendor/items').set(as(vendorT)).send({
      name: 'Buff Momo', categoryId: cat.body.id, price: 18000,
      variations: [{ name: 'Steam', price: 18000 }, { name: 'Jhol', price: 22000 }],
      addons: [{ name: 'Extra achar', price: 3000 }],
    }).expect(201);
    momoId = momo.body.id;
    const coke = await http.post('/v1/vendor/items').set(as(vendorT)).send({ name: 'Coke 500ml', price: 10000, stock: 3 }).expect(201);
    cokeId = coke.body.id;
  });

  it('product details are saved, validated and shown on the product endpoint', async () => {
    const details = { brand: 'Thamel Momo House', unit: 'Plate of 10', origin: 'Kathmandu', highlights: ['Folded fresh daily'], specs: [{ label: 'Serves', value: '1' }] };
    await http.patch(`/v1/vendor/items/${momoId}`).set(as(vendorT)).send({ details }).expect(200);
    await http.patch(`/v1/vendor/items/${momoId}`).set(as(vendorT)).send({ details: { highlights: Array(9).fill('x') } }).expect(400);
    const page = await http.get(`/v1/items/${momoId}`).expect(200);
    expect(page.body.details).toEqual(details);
    expect(page.body.store.name).toBe('Thamel Momo House');
    expect(page.body.module.slug).toBe('food');
    expect(page.body.category.name).toBe('Momo');
    expect(page.body.related.map((r: { id: number }) => r.id)).toEqual([cokeId]);
    await http.get('/v1/items/999999').expect(404);
    // edits are validated and cannot move an item to another store
    await http.patch(`/v1/vendor/items/${momoId}`).set(as(vendorT)).send({ price: -5 }).expect(400);
    await http.patch(`/v1/vendor/items/${momoId}`).set(as(vendorT)).send({ storeId: 999999, name: 'Buff Momo' }).expect(200);
    expect((await http.get(`/v1/items/${momoId}`).expect(200)).body.storeId).toBe(storeId);
    const map = await http.get('/v1/seo/sitemap').expect(200);
    expect(map.body.stores.map((x: { id: number }) => x.id)).toContain(storeId);
    expect(map.body.items.map((x: { id: number }) => x.id)).toEqual(expect.arrayContaining([momoId, cokeId]));
  });

  it('customer browses and gets a quote', async () => {
    customerT = await login('9833333333');
    const stores = await http.get('/v1/stores').query({ ...KTM, module: 'food' }).expect(200);
    expect(stores.body[0].name).toBe('Thamel Momo House');
    expect(stores.body[0].deliveryFee).toBeGreaterThan(0);
    const detail = await http.get(`/v1/stores/${storeId}`).expect(200);
    expect(detail.body.items).toHaveLength(2);
    const search = await http.get('/v1/search').query({ ...KTM, q: 'momo' }).expect(200);
    expect(search.body.items[0].name).toBe('Buff Momo');
    expect(search.body.items[0].storeName).toBeTruthy();

    await http.post('/v1/orders/quote').set(as(customerT))
      .send({ storeId, items: [{ itemId: momoId, quantity: 1 }], drop: HOME }).expect(400); // needs a variation
    await http.post('/v1/orders/quote').set(as(customerT))
      .send({ storeId, items: [{ itemId: cokeId, quantity: 1 }], drop: HOME }).expect(400); // below min order
    const q = await http.post('/v1/orders/quote').set(as(customerT)).send({
      storeId, drop: HOME,
      items: [{ itemId: momoId, quantity: 2, variation: 'Jhol', addons: ['Extra achar'] }, { itemId: cokeId, quantity: 2 }],
    }).expect(201);
    expect(q.body.subtotal).toBe(2 * 25000 + 2 * 10000);
    expect(q.body.total).toBe(q.body.subtotal + 2000 + q.body.deliveryFee);
    expect(q.body.commission).toBeUndefined();
  });

  it('COD food order: vendor accepts, rider delivers, money splits correctly', async () => {
    rider2T = await login('9855555555');
    riderT = await login('9844444444');
    const r = await http.post('/v1/rider/apply').set(as(riderT))
      .send({ vehicleType: 'bike', vehicleNumber: 'Ba 12 Pa 3456', licenseNumber: 'L-1', ...KTM }).expect(201);
    riderId = r.body.id;
    const r2 = await http.post('/v1/rider/apply').set(as(rider2T))
      .send({ vehicleType: 'bike', vehicleNumber: 'Ba 1 Pa 1', licenseNumber: 'L-2', ...KTM }).expect(201);
    await http.patch(`/v1/admin/riders/${riderId}`).set(as(adminT)).send({ status: 'approved' }).expect(200);
    await http.patch(`/v1/admin/riders/${r2.body.id}`).set(as(adminT)).send({ status: 'approved' }).expect(200);
    riderT = await login('9844444444');
    rider2T = await login('9855555555');
    for (const t of [riderT, rider2T]) {
      await http.post('/v1/rider/online').set(as(t)).send({ online: true }).expect(201);
      await http.post('/v1/rider/location').set(as(t)).send(STORE_POS).expect(201);
    }

    const placed = await http.post('/v1/orders').set(as(customerT)).send({
      storeId, drop: HOME, paymentMethod: 'cod',
      items: [{ itemId: momoId, quantity: 2, variation: 'Jhol', addons: ['Extra achar'] }, { itemId: cokeId, quantity: 2 }],
    }).expect(201);
    const order = placed.body;
    expect(order.status).toBe('placed');

    expect((await http.get('/v1/rider/offers').set(as(riderT)).expect(200)).body).toHaveLength(0);
    await http.post(`/v1/rider/orders/${order.id}/accept`).set(as(riderT)).expect(400); // store has not accepted

    // Customer B cannot see customer A's order
    const otherT = await login('9866666666');
    await http.get(`/v1/orders/${order.id}`).set(as(otherT)).expect(404);
    await http.post(`/v1/vendor/orders/${order.id}/accept`).set(as(customerT)).expect(403);

    await http.post(`/v1/vendor/orders/${order.id}/accept`).set(as(vendorT)).expect(201);
    const offers = await http.get('/v1/rider/offers').set(as(riderT)).expect(200);
    expect(offers.body.map((o: { orderId: number }) => o.orderId)).toContain(order.id);
    expect(offers.body[0].cashToCollect).toBe(order.total);

    await http.post(`/v1/rider/orders/${order.id}/accept`).set(as(riderT)).expect(201);
    await http.post(`/v1/rider/orders/${order.id}/accept`).set(as(rider2T)).expect(400); // already taken
    await http.post(`/v1/rider/orders/${order.id}/pickup`).set(as(riderT)).expect(400); // not ready
    await http.post(`/v1/vendor/orders/${order.id}/preparing`).set(as(vendorT)).expect(201);
    await http.post(`/v1/vendor/orders/${order.id}/ready`).set(as(vendorT)).expect(201);
    await http.post(`/v1/rider/orders/${order.id}/pickup`).set(as(riderT)).expect(201);

    const view = await http.get(`/v1/orders/${order.id}`).set(as(customerT)).expect(200);
    expect(view.body.deliveryOtp).toHaveLength(4);
    expect(view.body.rider.vehicleNumber).toBe('Ba 12 Pa 3456');
    const riderView = await http.get(`/v1/orders/${order.id}`).set(as(riderT)).expect(200);
    expect(riderView.body.deliveryOtp).toBeUndefined();

    const wrong = view.body.deliveryOtp === '0000' ? '1111' : '0000';
    await http.post(`/v1/rider/orders/${order.id}/deliver`).set(as(riderT)).send({ otp: wrong }).expect(400);
    const done = await http.post(`/v1/rider/orders/${order.id}/deliver`).set(as(riderT)).send({ otp: view.body.deliveryOtp }).expect(201);
    expect(done.body.status).toBe('delivered');

    const store = (await pool.query('SELECT balance FROM stores WHERE id=$1', [storeId])).rows[0];
    const rider = (await pool.query('SELECT earnings, cash_in_hand FROM riders WHERE id=$1', [riderId])).rows[0];
    const commission = Math.round(order.subtotal * 0.18);
    expect(Number(store.balance)).toBe(order.subtotal + order.packagingFee - commission);
    expect(Number(rider.earnings)).toBe(Math.round(order.deliveryFee * 0.8));
    expect(Number(rider.cash_in_hand)).toBe(order.total);
    expect(await sumLedger()).toBe(0);
    const cokeStock = (await pool.query('SELECT stock FROM items WHERE id=$1', [cokeId])).rows[0].stock;
    expect(cokeStock).toBe(1);

    // A product not in this order cannot be reviewed through it.
    await http.post(`/v1/orders/${order.id}/review`).set(as(customerT)).send({ storeRating: 5, items: [{ itemId: 999999, rating: 5 }] }).expect(400);
    await http.post(`/v1/orders/${order.id}/review`).set(as(customerT))
      .send({ storeRating: 5, riderRating: 4, items: [{ itemId: momoId, rating: 4, comment: 'Juicy and hot' }, { itemId: momoId, rating: 1 }] }).expect(201);
    const rv = await http.get(`/v1/items/${momoId}/reviews`).expect(200);
    expect(rv.body.summary).toMatchObject({ count: 1, avg: 4, stars: [0, 1, 0, 0, 0] });
    expect(rv.body.reviews[0]).toMatchObject({ rating: 4, comment: 'Juicy and hot', verified: true });
    expect(rv.body.reviews[0].userId).toBeUndefined();
    expect((await http.get(`/v1/items/${momoId}`).expect(200)).body).toMatchObject({ ratingSum: 4, ratingCount: 1 });
    // Admin hides it: off the page and out of the rating, and back again.
    const list = await http.get('/v1/admin/reviews').set(as(adminT)).expect(200);
    await http.patch(`/v1/admin/reviews/${list.body[0].id}`).set(as(customerT)).send({ hidden: true }).expect(403);
    await http.patch(`/v1/admin/reviews/${list.body[0].id}`).set(as(adminT)).send({ hidden: true }).expect(200);
    await http.patch(`/v1/admin/reviews/${list.body[0].id}`).set(as(adminT)).send({ hidden: true }).expect(200); // twice changes nothing
    expect((await http.get(`/v1/items/${momoId}/reviews`).expect(200)).body.summary.count).toBe(0);
    expect((await http.get(`/v1/items/${momoId}`).expect(200)).body).toMatchObject({ ratingSum: 0, ratingCount: 0 });
    await http.patch(`/v1/admin/reviews/${list.body[0].id}`).set(as(adminT)).send({ hidden: false }).expect(200);
    expect((await http.get(`/v1/items/${momoId}`).expect(200)).body).toMatchObject({ ratingSum: 4, ratingCount: 1 });
    await http.post(`/v1/orders/${order.id}/review`).set(as(customerT)).send({ storeRating: 5 }).expect(400);

    await http.post(`/v1/admin/riders/${riderId}/cash-deposit`).set(as(adminT)).send({ amount: order.total }).expect(201);
    const after = (await pool.query('SELECT cash_in_hand FROM riders WHERE id=$1', [riderId])).rows[0];
    expect(Number(after.cash_in_hand)).toBe(0);
    expect(await sumLedger()).toBe(0);
  });

  it('wallet top-up by eSewa, wallet order, cancel refunds to wallet, stock restored', async () => {
    const init = await http.post('/v1/payments/init').set(as(customerT))
      .send({ purpose: 'wallet_topup', gateway: 'esewa', amount: 100000 }).expect(201);
    const uuid = init.body.uuid;
    const cb = {
      transaction_code: 'T1', status: 'COMPLETE', total_amount: '1000', transaction_uuid: uuid,
      product_code: 'EPAYTEST', signed_field_names: 'transaction_code,status,total_amount,transaction_uuid,product_code,signed_field_names',
    };
    const msg = `transaction_code=T1,status=COMPLETE,total_amount=1000,transaction_uuid=${uuid},product_code=EPAYTEST,signed_field_names=${cb.signed_field_names}`;
    const forged = Buffer.from(JSON.stringify({ ...cb, signature: 'bad' })).toString('base64');
    await http.post('/v1/payments/esewa/verify').set(as(customerT)).send({ data: forged }).expect(400);
    const data = Buffer.from(JSON.stringify({ ...cb, signature: esewaSign(msg, '8gBm/:&EnhH.1/q') })).toString('base64');
    const v = await http.post('/v1/payments/esewa/verify').set(as(customerT)).send({ data }).expect(201);
    expect(v.body.status).toBe('paid');
    await http.post('/v1/payments/esewa/verify').set(as(customerT)).send({ data }).expect(201); // idempotent
    let wallet = await http.get('/v1/me/wallet').set(as(customerT)).expect(200);
    expect(wallet.body.balance).toBe(100000);

    const o = await http.post('/v1/orders').set(as(customerT)).send({
      storeId, drop: HOME, paymentMethod: 'wallet', items: [{ itemId: momoId, quantity: 1, variation: 'Steam' }, { itemId: cokeId, quantity: 1 }],
    }).expect(201);
    expect(o.body.paymentStatus).toBe('paid');
    wallet = await http.get('/v1/me/wallet').set(as(customerT)).expect(200);
    expect(wallet.body.balance).toBe(100000 - o.body.total);

    await http.post('/v1/orders').set(as(customerT)).send({
      storeId, drop: HOME, paymentMethod: 'cod', items: [{ itemId: momoId, quantity: 1, variation: 'Steam' }, { itemId: cokeId, quantity: 1 }],
    }).expect(400); // coke sold out

    const c = await http.post(`/v1/orders/${o.body.id}/cancel`).set(as(customerT)).send({ reason: 'Changed mind' }).expect(201);
    expect(c.body.status).toBe('cancelled');
    expect(c.body.paymentStatus).toBe('refunded');
    wallet = await http.get('/v1/me/wallet').set(as(customerT)).expect(200);
    expect(wallet.body.balance).toBe(100000);
    expect((await pool.query('SELECT stock FROM items WHERE id=$1', [cokeId])).rows[0].stock).toBe(1);
    expect(await sumLedger()).toBe(0);

    const big = await http.post('/v1/orders').set(as(customerT)).send({
      storeId, drop: HOME, paymentMethod: 'wallet', items: [{ itemId: momoId, quantity: 20, variation: 'Jhol' }],
    });
    expect(big.status).toBe(400); // not enough wallet balance
  });

  it('first-order coupon applies once', async () => {
    await http.post('/v1/admin/coupons').set(as(adminT))
      .send({ code: 'welcome', type: 'percent', value: 1000, maxDiscount: 10000, firstOrderOnly: true }).expect(201);
    const newT = await login('9877777777');
    const body = { storeId, drop: HOME, couponCode: 'WELCOME', items: [{ itemId: momoId, quantity: 2, variation: 'Jhol' }] };
    const q = await http.post('/v1/orders/quote').set(as(newT)).send(body).expect(201);
    expect(q.body.discount).toBe(4400); // 10% of 2 x NPR 220
    await http.post('/v1/orders').set(as(newT)).send({ ...body, paymentMethod: 'cod' }).expect(201);
    await http.post('/v1/orders/quote').set(as(newT)).send(body).expect(400);
    await http.post('/v1/orders/quote').set(as(customerT)).send(body).expect(400); // not a first order
  });

  it('parcel paid by Khalti: pickup and delivery codes', async () => {
    const cats = await http.get('/v1/parcel/categories').query(KTM).expect(200);
    const small = cats.body.find((c: { name: string }) => c.name === 'Small box');
    const body = {
      categoryId: small.id, weightKg: 3, payer: 'sender',
      sender: { name: 'Ram', phone: '9811111111', line: 'New Road', lat: 27.7042, lng: 85.3067 },
      receiver: { name: 'Sita', phone: '9822222222', line: 'Jawalakhel', lat: 27.6727, lng: 85.3125 },
    };
    const q = await http.post('/v1/parcels/quote').set(as(customerT)).send(body).expect(201);
    expect(q.body.total).toBeGreaterThan(8000);
    await http.post('/v1/parcels').set(as(customerT)).send({ ...body, weightKg: 50, paymentMethod: 'cod' }).expect(400);

    await http.post('/v1/parcels').set(as(customerT)).send({ ...body, paymentMethod: 'khalti' }).expect(400); // Khalti off
    await http.put('/v1/admin/settings/payments').set(as(customerT)).send({ khalti: { enabled: true } }).expect(403);
    const saved = await http.put('/v1/admin/settings/payments').set(as(adminT))
      .send({ khalti: { enabled: true, secretKey: 'test_secret_key_1234' } }).expect(200);
    expect(saved.body.khalti.secretKey).toBe('••••••1234'); // secrets never come back in full
    await http.put('/v1/admin/settings/payments').set(as(adminT)).send({ khalti: { secretKey: saved.body.khalti.secretKey } }).expect(200);
    const all = await http.get('/v1/admin/settings').set(as(adminT)).expect(200);
    expect(all.body.payments.khalti.secretKey).toBe('••••••1234'); // masked value saved back keeps the real key
    const pub = await http.get('/v1/settings/public').expect(200);
    expect(pub.body.paymentMethods).toContain('khalti');
    const p = await http.post('/v1/parcels').set(as(customerT)).send({ ...body, paymentMethod: 'khalti' }).expect(201);
    expect(p.body.status).toBe('pending_payment');
    expect((await http.get('/v1/rider/offers').set(as(riderT))).body.map((o: { orderId: number }) => o.orderId)).not.toContain(p.body.id);

    const init = await http.post('/v1/payments/init').set(as(customerT)).send({ purpose: 'order', gateway: 'khalti', orderId: p.body.id }).expect(201);
    expect(init.body.paymentUrl).toBe('https://test.khalti');
    gatewayMock.khaltiLookup.mockResolvedValueOnce({ status: 'Pending', totalAmount: p.body.total });
    await http.post('/v1/payments/khalti/verify').set(as(customerT)).send({ pidx: 'PIDX123' }).expect(400);
    gatewayMock.khaltiLookup.mockResolvedValueOnce({ status: 'Completed', totalAmount: p.body.total, ref: 'K-1' });
    const v = await http.post('/v1/payments/khalti/verify').set(as(customerT)).send({ pidx: 'PIDX123' }).expect(201);
    expect(v.body.status).toBe('paid');

    const offers = await http.get('/v1/rider/offers').set(as(riderT)).expect(200);
    expect(offers.body.map((o: { orderId: number }) => o.orderId)).toContain(p.body.id);
    await http.post(`/v1/rider/orders/${p.body.id}/accept`).set(as(riderT)).expect(201);
    const view = (await http.get(`/v1/orders/${p.body.id}`).set(as(customerT))).body;
    await http.post(`/v1/rider/orders/${p.body.id}/pickup`).set(as(riderT)).send({ otp: '9999x' }).expect(400);
    await http.post(`/v1/rider/orders/${p.body.id}/pickup`).set(as(riderT)).send({ otp: view.pickupOtp }).expect(201);
    const d = await http.post(`/v1/rider/orders/${p.body.id}/deliver`).set(as(riderT)).send({ otp: view.deliveryOtp }).expect(201);
    expect(d.body.status).toBe('delivered');
    expect(await sumLedger()).toBe(0);
  });

  it('store that never responds gets auto-rejected', async () => {
    const o = await http.post('/v1/orders').set(as(customerT)).send({
      storeId, drop: HOME, paymentMethod: 'cod', items: [{ itemId: momoId, quantity: 2, variation: 'Steam' }],
    }).expect(201);
    await pool.query("UPDATE orders SET created_at = now() - interval '20 minutes' WHERE id=$1", [o.body.id]);
    const { OrdersService } = await import('../src/orders/orders.service');
    const n = await app.get(OrdersService).expireUnaccepted(8);
    expect(n).toBeGreaterThanOrEqual(1);
    const after = await http.get(`/v1/orders/${o.body.id}`).set(as(customerT)).expect(200);
    expect(after.body.status).toBe('rejected');
  });

  it('super admin creates a store directly and manages modules', async () => {
    const s = await http.post('/v1/admin/stores').set(as(adminT)).send({
      ownerPhone: '9888888888', ownerName: 'Hari', module: 'grocery', name: 'Hari Kirana', address: 'Butwal', lat: 27.7, lng: 83.46,
    }).expect(201);
    expect(s.body.status).toBe('approved');
    const zm = await http.get(`/v1/admin/zones/${s.body.zoneId}/modules`).set(as(adminT)).expect(200);
    expect(zm.body.find((m: { slug: string }) => m.slug === 'grocery').enabledInZone).toBe(true);
    const pharmacy = zm.body.find((m: { slug: string }) => m.slug === 'pharmacy');
    await http.patch(`/v1/admin/modules/${pharmacy.id}`).set(as(adminT)).send({ active: true }).expect(200);
    await http.post(`/v1/admin/zones/${s.body.zoneId}/modules`).set(as(adminT)).send({ module: 'pharmacy', active: true }).expect(201);
    const z = await http.get('/v1/zones/resolve').query({ lat: 27.7, lng: 83.46 }).expect(200);
    expect(z.body.modules.map((m: { slug: string }) => m.slug)).toContain('pharmacy');
    const vendorT2 = await login('9888888888');
    expect((await http.get('/v1/vendor/store').set(as(vendorT2)).expect(200)).body.name).toBe('Hari Kirana');
  });

  it('admin dashboard and permissions', async () => {
    const d = await http.get('/v1/admin/dashboard').set(as(adminT)).expect(200);
    expect(d.body.deliveredToday).toBeGreaterThanOrEqual(2);
    expect(d.body.platformIncome).toBeGreaterThan(0);
    expect(d.body.daily).toHaveLength(14);
    expect(d.body.daily.reduce((s: number, r: { orders: number }) => s + r.orders, 0)).toBeGreaterThanOrEqual(2);
    await http.get('/v1/admin/dashboard').set(as(customerT)).expect(403);
    await http.get('/v1/rider/offers').set(as(customerT)).expect(403);
  });

  it('sample catalog loads, refuses orders, is audited and can be removed', async () => {
    const before = await http.get('/v1/admin/sample-catalog').set(as(adminT)).expect(200);
    expect(before.body.stores).toBe(0);
    await http.post('/v1/admin/sample-catalog').set(as(customerT)).expect(403);

    const loaded = await http.post('/v1/admin/sample-catalog').set(as(adminT)).expect(201);
    expect(loaded.body.stores).toBeGreaterThan(10);
    const again = await http.post('/v1/admin/sample-catalog').set(as(adminT)).expect(201);
    expect(again.body.created).toBe(false);

    const list = await http.get('/v1/stores').query(KTM).expect(200);
    const sample = list.body.find((s: { isDemo: boolean; name: string }) => s.isDemo && s.name === 'Himalayan Momo Kitchen');
    expect(sample).toBeTruthy();
    const detail = await http.get(`/v1/stores/${sample.id}`).expect(200);
    const item = detail.body.items.find((i: { name: string }) => i.name === 'Veg steamed momo');
    const order = { storeId: sample.id, items: [{ itemId: item.id, quantity: 2 }], drop: HOME, paymentMethod: 'cod' };
    await http.post('/v1/orders/quote').set(as(customerT)).send(order).expect(201);
    const refused = await http.post('/v1/orders').set(as(customerT)).send(order).expect(400);
    expect(refused.body.message).toMatch(/sample store/);

    const audit = await http.get('/v1/admin/audit-logs').set(as(adminT)).expect(200);
    expect(audit.body.rows[0].path).toBe('/v1/admin/sample-catalog');
    expect(audit.body.rows[0].action).toBe('POST');
    await http.get('/v1/admin/audit-logs').set(as(customerT)).expect(403);

    const removed = await http.delete('/v1/admin/sample-catalog').set(as(adminT)).expect(200);
    expect(removed.body.removed).toBe(loaded.body.stores);
    const after = await http.get('/v1/stores').query(KTM).expect(200);
    expect(after.body.some((s: { isDemo: boolean }) => s.isDemo)).toBe(false);
  });
  it('services book a visit time, pharmacy needs a prescription, wholesale has minimums', async () => {
    const mods = (await http.get('/v1/admin/modules').set(as(adminT)).expect(200)).body as { id: number; slug: string }[];
    for (const slug of ['services', 'pharmacy', 'wholesale']) {
      await http.patch(`/v1/admin/modules/${mods.find((m) => m.slug === slug)!.id}`).set(as(adminT)).send({ active: true }).expect(200);
    }
    const open = async (phone: string, module: string, name: string) => {
      let t = await login(phone);
      const st = await http.post('/v1/vendor/apply').set(as(t)).send({ module, name, address: 'Baneshwor', ...STORE_POS }).expect(201);
      await http.patch(`/v1/admin/stores/${st.body.id}`).set(as(adminT)).send({ status: 'approved' }).expect(200);
      t = await login(phone);
      return { t, id: st.body.id as number, selfDelivery: st.body.selfDelivery as boolean };
    };
    const cust = await login('+9779811110020');
    const when = (h: number) => { // h o'clock Nepal time, two days from now
      const d = new Date(Date.now() + 2 * 86_400_000 + 345 * 60_000);
      d.setUTCHours(h, 0, 0, 0);
      return new Date(d.getTime() - 345 * 60_000).toISOString();
    };

    // Services: provider does the visit, no delivery fee, a time is required and checked.
    const svc = await open('9855555501', 'services', 'Test Home Services');
    expect(svc.selfDelivery).toBe(true);
    const plumb = await http.post('/v1/vendor/items').set(as(svc.t)).send({ name: 'Plumber visit', price: 80000, details: { durationMin: 60 } }).expect(201);
    const base = { storeId: svc.id, drop: HOME, paymentMethod: 'cod', items: [{ itemId: plumb.body.id, quantity: 1 }] };
    await http.post('/v1/orders').set(as(cust)).send(base).expect(400);
    await http.post('/v1/orders').set(as(cust)).send({ ...base, scheduledFor: new Date(Date.now() + 10 * 60_000).toISOString() }).expect(400); // too soon
    await http.post('/v1/orders').set(as(cust)).send({ ...base, scheduledFor: when(22) }).expect(400); // 10 pm
    await http.post('/v1/orders').set(as(cust)).send({ ...base, scheduledFor: new Date(Date.now() + 40 * 86_400_000).toISOString() }).expect(400);
    const quote = await http.post('/v1/orders/quote').set(as(cust)).send({ ...base, scheduledFor: when(10) }).expect(201);
    expect(quote.body.deliveryFee).toBe(0);
    const booked = await http.post('/v1/orders').set(as(cust)).send({ ...base, scheduledFor: when(10) }).expect(201);
    expect(new Date(booked.body.scheduledFor).toISOString()).toBe(when(10));
    const seen = await http.get('/v1/vendor/orders').set(as(svc.t)).expect(200);
    expect(seen.body[0].scheduledFor).toBeTruthy();

    // Pharmacy: prescription-only items need a photo; over-the-counter items do not.
    const ph = await open('9855555502', 'pharmacy', 'Test Pharmacy');
    const otc = await http.post('/v1/vendor/items').set(as(ph.t)).send({ name: 'Paracetamol', price: 3000 }).expect(201);
    const rx = await http.post('/v1/vendor/items').set(as(ph.t)).send({ name: 'Amoxicillin', price: 12000, details: { rx: true } }).expect(201);
    const phBase = { storeId: ph.id, drop: HOME, paymentMethod: 'cod' };
    await http.post('/v1/orders').set(as(cust)).send({ ...phBase, items: [{ itemId: otc.body.id, quantity: 1 }] }).expect(201);
    const noRx = await http.post('/v1/orders').set(as(cust)).send({ ...phBase, items: [{ itemId: rx.body.id, quantity: 1 }] }).expect(400);
    expect(noRx.body.message).toMatch(/prescription/i);
    await http.post('/v1/orders').set(as(cust)).send({ ...phBase, items: [{ itemId: rx.body.id, quantity: 1 }], prescriptionUrl: 'javascript:alert(1)' }).expect(400);
    const withRx = await http.post('/v1/orders').set(as(cust)).send({ ...phBase, items: [{ itemId: rx.body.id, quantity: 1 }], prescriptionUrl: '/uploads/abc-123.jpg' }).expect(201);
    expect(withRx.body.prescriptionUrl).toBe('/uploads/abc-123.jpg');

    // Wholesale: minimum quantity counts across options, and big quantities are allowed.
    const ws = await open('9855555503', 'wholesale', 'Test Wholesale');
    const rice = await http.post('/v1/vendor/items').set(as(ws.t)).send({ name: 'Rice 25 kg', price: 240000, details: { minQty: 2 } }).expect(201);
    const wsBase = { storeId: ws.id, drop: HOME, paymentMethod: 'cod' };
    const tooFew = await http.post('/v1/orders/quote').set(as(cust)).send({ ...wsBase, items: [{ itemId: rice.body.id, quantity: 1 }] }).expect(400);
    expect(tooFew.body.message).toMatch(/minimum of 2/);
    await http.post('/v1/orders/quote').set(as(cust)).send({ ...wsBase, items: [{ itemId: rice.body.id, quantity: 150 }] }).expect(201);
    await http.post('/v1/vendor/items').set(as(ws.t)).send({ name: 'Bad', price: 100, details: { minQty: 0 } }).expect(400);
    await http.patch('/v1/vendor/store').set(as(ws.t)).send({ coverUrl: 'x) ; background:url(evil' }).expect(400);

    // Switching off still works and hides the service; switched back on as it ships.
    const svcMod = mods.find((m) => m.slug === 'services')!;
    await http.patch(`/v1/admin/modules/${svcMod.id}`).set(as(adminT)).send({ active: false }).expect(200);
    await http.post('/v1/orders').set(as(cust)).send({ ...base, scheduledFor: when(11) }).expect(400);
    await http.patch(`/v1/admin/modules/${svcMod.id}`).set(as(adminT)).send({ active: true }).expect(200);
  });

  it('customers save and remove favourite stores and items', async () => {
    await http.put(`/v1/me/favorites/store/${storeId}`).expect(401);
    await http.put(`/v1/me/favorites/store/${storeId}`).set(as(customerT)).expect(200);
    await http.put(`/v1/me/favorites/store/${storeId}`).set(as(customerT)).expect(200); // saving twice is fine
    await http.put(`/v1/me/favorites/item/${momoId}`).set(as(customerT)).expect(200);
    await http.put('/v1/me/favorites/item/999999').set(as(customerT)).expect(404);
    await http.put(`/v1/me/favorites/user/${storeId}`).set(as(customerT)).expect(404);
    const ids = await http.get('/v1/me/favorites/ids').set(as(customerT)).expect(200);
    expect(ids.body).toEqual({ stores: [storeId], items: [momoId] });
    const list = await http.get('/v1/me/favorites').set(as(customerT)).expect(200);
    expect(list.body.stores[0]).toMatchObject({ id: storeId });
    expect(list.body.stores[0].ratingSum).toBeUndefined();
    expect(list.body.items[0]).toMatchObject({ id: momoId, storeName: expect.any(String) });
    // Another customer's list is separate.
    const other = await login('+9779811110009');
    expect((await http.get('/v1/me/favorites/ids').set(as(other)).expect(200)).body).toEqual({ stores: [], items: [] });
    await http.delete(`/v1/me/favorites/item/${momoId}`).set(as(other)).expect(200); // no effect on others
    await http.delete(`/v1/me/favorites/item/${momoId}`).set(as(customerT)).expect(200);
    expect((await http.get('/v1/me/favorites/ids').set(as(customerT)).expect(200)).body.items).toEqual([]);
  });

  it('vendor dashboard summary counts today in Nepal time and ignores bad filters', async () => {
    const sum = await http.get('/v1/vendor/summary').set(as(vendorT)).expect(200);
    const delivered = await pool.query("SELECT COALESCE(SUM(subtotal),0)::bigint s, COUNT(*)::int n FROM orders WHERE store_id = $1 AND status = 'delivered'", [storeId]);
    expect(sum.body.week.sales).toBe(Number(delivered.rows[0].s));
    expect(sum.body.today.delivered).toBe(delivered.rows[0].n);
    expect(sum.body.days).toHaveLength(7);
    expect(sum.body.days[6].orders).toBe(sum.body.today.orders);
    expect(sum.body.topItems[0].name).toBeTruthy();
    await http.get('/v1/vendor/summary').set(as(customerT)).expect(403);
    expect((await http.get('/v1/vendor/orders').query({ status: 'nonsense' }).set(as(vendorT)).expect(200)).body).toEqual([]);
  });

  it('owner manages the home page, banners, sponsored stores, deals and service switches', async () => {
    // Home page ships with a default layout and the public modules list.
    const home = await http.get('/v1/home').expect(200);
    expect(home.body.sections.map((x: { kind: string }) => x.kind)).toEqual(expect.arrayContaining(['hero', 'modules', 'stores']));
    const slugs = home.body.modules.map((m: { slug: string }) => m.slug);
    expect(slugs).toEqual(expect.arrayContaining(['food', 'pharmacy', 'services']));
    expect(home.body.modules.find((m: { slug: string }) => m.slug === 'services')).toMatchObject({ active: true, comingSoon: true });

    // Only admins can edit, and bad input is refused.
    await http.put('/v1/admin/home').set(as(customerT)).send(home.body).expect(403);
    await http.put('/v1/admin/settings/home').set(as(adminT)).send({}).expect(400);
    const layout = {
      announcement: { active: true, text: 'Dashain sale is on', linkUrl: '/deals' },
      sections: [
        { id: 'hero', kind: 'hero', title: 'Featured', active: true },
        { id: 'food-picks', kind: 'stores', title: 'Hungry?', module: 'food', limit: 4, active: true },
        { id: 'offers', kind: 'offers', title: 'Offers', active: false },
      ],
    };
    await http.put('/v1/admin/home').set(as(adminT)).send({ ...layout, announcement: { ...layout.announcement, linkUrl: 'javascript:alert(1)' } }).expect(400);
    await http.put('/v1/admin/home').set(as(adminT)).send({ ...layout, sections: [...layout.sections, { id: 'hero', kind: 'hero', title: 'x', active: true }] }).expect(400);
    await http.put('/v1/admin/home').set(as(adminT)).send({ ...layout, sections: [{ id: 'x', kind: 'stores', title: 'x', module: 'nope', active: true }] }).expect(400);
    await http.put('/v1/admin/home').set(as(adminT)).send(layout).expect(200);
    const after = await http.get('/v1/home').expect(200);
    expect(after.body.announcement.text).toBe('Dashain sale is on');
    expect(after.body.sections.map((x: { id: string }) => x.id)).toEqual(['hero', 'food-picks']); // hidden section left out

    // Banners: link and colour checks, scheduling, view and click counts.
    const base = { placement: 'hero', title: 'Momo week', linkUrl: '/shop?module=food', bgColor: '#FA812F' };
    await http.post('/v1/admin/promotions').set(as(adminT)).send({ ...base, linkUrl: 'javascript:alert(1)' }).expect(400);
    await http.post('/v1/admin/promotions').set(as(adminT)).send({ ...base, bgColor: 'red' }).expect(400);
    await http.post('/v1/admin/promotions').set(as(adminT)).send({ ...base, placement: 'module' }).expect(400);
    await http.post('/v1/admin/promotions').set(as(customerT)).send(base).expect(403);
    const hero = await http.post('/v1/admin/promotions').set(as(adminT)).send({ ...base, sponsor: 'Momo House' }).expect(201);
    const future = await http.post('/v1/admin/promotions').set(as(adminT)).send({ ...base, title: 'Later', startsAt: new Date(Date.now() + 864e5) }).expect(201);
    await http.post('/v1/admin/promotions').set(as(adminT)).send({ ...base, title: 'Bad dates', startsAt: new Date(Date.now() + 864e5), endsAt: new Date() }).expect(400);
    const mod = await http.post('/v1/admin/promotions').set(as(adminT)).send({ placement: 'module', module: 'food', title: 'Free delivery on food' }).expect(201);

    const shown = await http.get('/v1/home').expect(200);
    const heroIds = shown.body.promotions.hero.map((p: { id: number }) => p.id);
    expect(heroIds).toContain(hero.body.id);
    expect(heroIds).not.toContain(future.body.id); // not started yet
    expect(shown.body.promotions.hero.find((p: { id: number }) => p.id === hero.body.id).sponsored).toBe(true);
    const foodPage = await http.get('/v1/home').query({ module: 'food' }).expect(200);
    expect(foodPage.body.promotions.module.map((p: { id: number }) => p.id)).toEqual([mod.body.id]);
    await http.get('/v1/home').query({ module: 'nope' }).expect(404);

    await http.post('/v1/promotions/views').send({ ids: [hero.body.id, hero.body.id, future.body.id] }).expect(201);
    await http.post(`/v1/promotions/${hero.body.id}/click`).expect(201);
    await http.post(`/v1/promotions/${future.body.id}/click`).expect(201);
    const stats = await http.get('/v1/admin/promotions').set(as(adminT)).expect(200);
    const h = stats.body.find((p: { id: number }) => p.id === hero.body.id);
    expect(h).toMatchObject({ views: 1, clicks: 1, ctr: 100, state: 'running' });
    expect(stats.body.find((p: { id: number }) => p.id === future.body.id)).toMatchObject({ views: 0, clicks: 0, state: 'scheduled' });

    const cleared = await http.patch(`/v1/admin/promotions/${hero.body.id}`).set(as(adminT)).send({ sponsor: null, subtitle: null, module: null }).expect(200);
    expect(cleared.body).toMatchObject({ sponsor: null, subtitle: null, title: 'Momo week' });
    await http.patch(`/v1/admin/promotions/${mod.body.id}`).set(as(adminT)).send({ module: null }).expect(400); // a service banner needs its service
    await http.patch(`/v1/admin/promotions/${hero.body.id}`).set(as(adminT)).send({ active: false }).expect(200);
    expect((await http.get('/v1/home').expect(200)).body.promotions.hero.map((p: { id: number }) => p.id)).not.toContain(hero.body.id);
    await http.delete(`/v1/admin/promotions/${future.body.id}`).set(as(adminT)).expect(200);
    await http.delete(`/v1/admin/promotions/${future.body.id}`).set(as(adminT)).expect(404);

    // A sponsored store is pinned first and labelled.
    const before = await http.get('/v1/stores').query(KTM).expect(200);
    const last = before.body[before.body.length - 1];
    await http.post('/v1/admin/promotions').set(as(adminT)).send({ placement: 'store', title: 'x' }).expect(400);
    await http.post('/v1/admin/promotions').set(as(adminT)).send({ placement: 'store', title: 'Featured store', storeId: last.id, sponsor: 'Store owner' }).expect(201);
    const pinned = await http.get('/v1/stores').query(KTM).expect(200);
    expect(pinned.body[0]).toMatchObject({ id: last.id, sponsored: true });

    // Deals: discounted items and public coupons only.
    await http.patch(`/v1/vendor/items/${momoId}`).set(as(vendorT)).send({ discountPrice: 15000 }).expect(200);
    await http.post('/v1/admin/coupons').set(as(adminT)).send({ code: 'PUBLIC10', type: 'percent', value: 1000, showPublic: true, title: '10% off your order' }).expect(201);
    await http.post('/v1/admin/coupons').set(as(adminT)).send({ code: 'SECRET20', type: 'percent', value: 2000 }).expect(201);
    const deals = await http.get('/v1/deals').query(KTM).expect(200);
    expect(deals.body.items.some((i: { id: number; percentOff: number }) => i.id === momoId && i.percentOff > 0)).toBe(true);
    const codes = deals.body.coupons.map((c: { code: string }) => c.code);
    expect(codes).toContain('PUBLIC10');
    expect(codes).not.toContain('SECRET20');

    // Switching a service off hides its stores and stops its orders; the owner can mark it coming soon.
    const mods = await http.get('/v1/admin/modules').set(as(adminT)).expect(200);
    const food = mods.body.find((m: { slug: string }) => m.slug === 'food');
    await http.patch(`/v1/admin/modules/${food.id}`).set(as(adminT)).send({ color: 'orange' }).expect(400);
    await http.patch(`/v1/admin/modules/${food.id}`).set(as(adminT)).send({ active: false, comingSoon: false }).expect(200);
    const hidden = await http.get('/v1/stores').query({ ...KTM, module: 'food' }).expect(200);
    expect(hidden.body).toHaveLength(0);
    expect((await http.get('/v1/modules').expect(200)).body.map((m: { slug: string }) => m.slug)).not.toContain('food');
    await http.post('/v1/orders').set(as(customerT)).send({ storeId, drop: HOME, paymentMethod: 'cod', items: [{ itemId: cokeId, quantity: 1 }] }).expect(400);
    await http.patch(`/v1/admin/modules/${food.id}`).set(as(adminT)).send({ active: true, tagline: 'Hot food near you' }).expect(200);
    expect((await http.get('/v1/modules').expect(200)).body.find((m: { slug: string }) => m.slug === 'food').tagline).toBe('Hot food near you');
  });

  it('signs up and logs in with email and password, without leaking the hash', async () => {
    const reg = await http.post('/v1/auth/register').send({ name: 'Sita Rai', email: ' Sita@Example.com ', password: 'goodpass1' }).expect(201);
    expect(reg.body.accessToken).toBeTruthy();
    expect(reg.body.user.email).toBe('sita@example.com');
    expect(JSON.stringify(reg.body)).not.toMatch(/hash/i);
    await http.post('/v1/auth/register').send({ name: 'Copy', email: 'sita@example.com', password: 'goodpass1' }).expect(409);
    await http.post('/v1/auth/register').send({ name: 'Short', email: 'short@example.com', password: 'short' }).expect(400);

    await http.post('/v1/auth/login').send({ email: 'sita@example.com', password: 'wrongpass' }).expect(401);
    await http.post('/v1/auth/login').send({ email: 'nobody@example.com', password: 'goodpass1' }).expect(401);
    const signin = await http.post('/v1/auth/login').send({ email: 'SITA@example.com', password: 'goodpass1' }).expect(201);
    const me = await http.get('/v1/me').set(as(signin.body.accessToken)).expect(200);
    expect(me.body).toMatchObject({ email: 'sita@example.com', phone: null, hasPassword: true, google: false });
    expect(me.body.googleSub).toBeUndefined();

    // A browsing customer can order without a phone on the account (phone comes from the address).
    await http.get('/v1/me/addresses').set(as(signin.body.accessToken)).expect(200);

    // Changing password needs the current one.
    await http.post('/v1/me/password').set(as(signin.body.accessToken)).send({ password: 'newpass12', current: 'nope' }).expect(401);
    await http.post('/v1/me/password').set(as(signin.body.accessToken)).send({ password: 'newpass12', current: 'goodpass1' }).expect(201);
    await http.post('/v1/auth/login').send({ email: 'sita@example.com', password: 'newpass12' }).expect(201);

    // Cannot take another account's email through the profile.
    const other = await login('+9779811110001');
    await http.patch('/v1/me').set(as(other)).send({ email: 'sita@example.com' }).expect(409);
  });

  it('Google sign-in links safely and refuses bad tokens', async () => {
    process.env.GOOGLE_CLIENT_ID = 'test-client.apps.googleusercontent.com';
    const cfg = await http.get('/v1/auth/config').expect(200);
    expect(cfg.body.googleClientId).toBe('test-client.apps.googleusercontent.com');
    const spy = jest.spyOn(OAuth2Client.prototype, 'verifyIdToken');
    const asGoogle = (payload: object) => spy.mockResolvedValueOnce({ getPayload: () => payload } as never);

    spy.mockRejectedValueOnce(new Error('bad signature') as never);
    await http.post('/v1/auth/google').send({ credential: 'forged' }).expect(401);
    asGoogle({ sub: 'g-0', email: 'unverified@gmail.com', email_verified: false });
    await http.post('/v1/auth/google').send({ credential: 'x' }).expect(401);

    // New Google account.
    asGoogle({ sub: 'g-1', email: 'Ram@gmail.com', email_verified: true, name: 'Ram' });
    const g1 = await http.post('/v1/auth/google').send({ credential: 'x' }).expect(201);
    const me1 = await http.get('/v1/me').set(as(g1.body.accessToken)).expect(200);
    expect(me1.body).toMatchObject({ email: 'ram@gmail.com', emailVerified: true, google: true, name: 'Ram' });
    asGoogle({ sub: 'g-1', email: 'ram@gmail.com', email_verified: true });
    const again = await http.post('/v1/auth/google').send({ credential: 'x' }).expect(201);
    expect(again.body.user.id).toBe(me1.body.id);

    // Someone registered the Google owner's email with a password first: the owner takes it over,
    // and the squatter's password and sessions stop working.
    const squat = await http.post('/v1/auth/register').send({ name: 'Squatter', email: 'hari@gmail.com', password: 'squatpass' }).expect(201);
    asGoogle({ sub: 'g-2', email: 'hari@gmail.com', email_verified: true, name: 'Hari' });
    const g2 = await http.post('/v1/auth/google').send({ credential: 'x' }).expect(201);
    expect(g2.body.user.id).toBe(squat.body.user.id);
    await http.post('/v1/auth/login').send({ email: 'hari@gmail.com', password: 'squatpass' }).expect(401);
    await http.post('/v1/auth/refresh').send({ refreshToken: squat.body.refreshToken }).expect(401);

    // A phone account that only typed the email keeps its phone login but loses the email.
    const phoneUser = await login('+9779811110002');
    await http.patch('/v1/me').set(as(phoneUser)).send({ email: 'gita@gmail.com' }).expect(200);
    asGoogle({ sub: 'g-3', email: 'gita@gmail.com', email_verified: true });
    const g3 = await http.post('/v1/auth/google').send({ credential: 'x' }).expect(201);
    const phoneMe = await http.get('/v1/me').set(as(phoneUser)).expect(200);
    expect(g3.body.user.id).not.toBe(phoneMe.body.id);
    expect(phoneMe.body.email).toBeNull();

    // Google-only account can add a password and then log in with email too.
    await http.post('/v1/auth/login').send({ email: 'ram@gmail.com', password: 'anything1' }).expect(401);
    await http.post('/v1/me/password').set(as(g1.body.accessToken)).send({ password: 'rampass12' }).expect(201);
    await http.post('/v1/auth/login').send({ email: 'ram@gmail.com', password: 'rampass12' }).expect(201);

    delete process.env.GOOGLE_CLIENT_ID;
    await http.post('/v1/auth/google').send({ credential: 'x' }).expect(503);
    spy.mockRestore();
  });

  it('customer and store chat on an order; others cannot read it', async () => {
    const placed = await http.post('/v1/orders').set(as(customerT)).send({ storeId, drop: HOME, paymentMethod: 'cod', items: [{ itemId: momoId, quantity: 2, variation: 'Jhol' }] });
    if (placed.status !== 201) throw new Error(JSON.stringify(placed.body));
    const id = placed.body.id;
    await http.post(`/v1/orders/${id}/messages`).set(as(customerT)).send({ body: '   ' }).expect(400);
    await http.post(`/v1/orders/${id}/messages`).set(as(customerT)).send({ body: 'Please ring the bell twice' }).expect(201);
    await http.post(`/v1/orders/${id}/messages`).set(as(vendorT)).send({ body: 'Sure, on its way soon' }).expect(201);
    const forStore = await http.get(`/v1/orders/${id}/messages`).set(as(vendorT)).expect(200);
    expect(forStore.body.map((m: { body: string; senderRole: string; mine: boolean }) => [m.senderRole, m.mine])).toEqual([['customer', false], ['store', true]]);
    const stranger = await login('9866666667');
    await http.get(`/v1/orders/${id}/messages`).set(as(stranger)).expect(404);
    await http.post(`/v1/orders/${id}/messages`).set(as(stranger)).send({ body: 'hi' }).expect(404);
    const list = await http.get('/v1/orders').set(as(customerT)).expect(200);
    const row = list.body.find((o: { id: number }) => o.id === id);
    expect(row.store.name).toBeTruthy();
    expect(row.summary).toMatch(/^2 × /);
    expect(row.deliveryOtp).toBeUndefined();
  });

  it('launch stores wait for the owner account, then go live once, and sample stores retire', async () => {
    const launch = app.get(LaunchService);
    const made = await launch.ensure(); // no owner account yet: the admin holds them
    const zones = Number((await pool.query('SELECT count(*) n FROM zones WHERE active')).rows[0].n);
    expect(made).toEqual({ status: 'created', stores: zones * 2 + 3 }); // brand stores in every city + 3 Biratchowk businesses
    expect((await launch.ensure()).status).toBe('done');
    expect(await launch.handOver()).toBe('waiting');
    const adminHeld = Number((await pool.query("SELECT count(*) n FROM stores s JOIN users u ON u.id = s.owner_id WHERE u.role = 'admin' AND (s.slug LIKE 'tophimal-%' OR s.slug LIKE 'homeservices-%')")).rows[0].n);
    expect(adminHeld).toBe(zones * 2);
    await http.post('/v1/auth/register').send({ name: 'Tophimal Nepal', email: 'TophimalNP@gmail.com', password: 'goodpass1' }).expect(201);
    expect(await launch.handOver()).toBe('moved');
    expect(await launch.handOver()).toBe('done');
    const partners = (await pool.query("SELECT s.name, s.phone, u.role FROM stores s JOIN users u ON u.id = s.owner_id WHERE s.slug LIKE 'dajubhai-%' OR s.slug LIKE 'abcollection-%' OR s.slug LIKE 'nepalirika-%' ORDER BY s.name")).rows;
    expect(partners.map((r: { name: string }) => r.name)).toEqual(['AB collection', 'Daju Bhai Collection', 'Nepalirika Hotel']);
    expect(partners.every((r: { role: string; phone: string }) => r.role === 'admin' && r.phone?.startsWith('+977'))).toBe(true);
    // A guest at home in Kathmandu can book the Biratchowk hotel; hotels list in every city.
    const hotels = (await http.get('/v1/stores').query({ ...KTM, module: 'stays' }).expect(200)).body;
    expect(hotels.map((h: { name: string }) => h.name)).toContain('Nepalirika Hotel');
    const hotel = hotels.find((h: { name: string }) => h.name === 'Nepalirika Hotel');
    const room = (await http.get(`/v1/stores/${hotel.id}`).expect(200)).body.items.find((i: { name: string }) => /Room stay/.test(i.name));
    const checkIn = new Date(Date.now() + 2 * 86_400_000); checkIn.setUTCHours(8, 15, 0, 0); // 2 pm Nepal time
    const q = await http.post('/v1/orders/quote').set(as(customerT)).send({ storeId: hotel.id, drop: HOME, items: [{ itemId: room.id, quantity: 2 }], scheduledFor: checkIn.toISOString() }).expect(201);
    expect(q.body).toMatchObject({ isStay: true, isBooking: true });
    // Photos fill in where missing, and never replace an owner's photo.
    await pool.query("UPDATE items SET image_url = 'https://example.com/own.jpg' WHERE name = 'Room stay, per night'");
    expect(await launch.fillPhotos()).toBeGreaterThan(0);
    const mask = (await pool.query("SELECT image_url, images FROM items WHERE name LIKE 'Tophimal Organic Herbal Damage Repair%' LIMIT 1")).rows[0];
    expect(mask.image_url).toMatch(/^https:\/\/tophimal\.com\.np\//);
    expect(mask.images).toHaveLength(2);
    const roomRow = (await pool.query("SELECT image_url, images FROM items WHERE name = 'Room stay, per night'")).rows[0];
    expect(roomRow.image_url).toBe('https://example.com/own.jpg');
    expect(roomRow.images).toHaveLength(2);
    expect(await launch.fillPhotos()).toBe(0);
    const covers = Number((await pool.query("SELECT count(*) n FROM stores WHERE slug LIKE 'tophimal-%' AND cover_url IS NULL")).rows[0].n);
    expect(covers).toBe(0);
    const owner = (await pool.query("SELECT role FROM users WHERE email = 'tophimalnp@gmail.com'")).rows[0];
    expect(owner.role).toBe('vendor');
    const found = await http.get('/v1/search').query({ ...KTM, q: 'Fairy Skin' }).expect(200);
    expect(found.body.items[0]).toMatchObject({ price: 155000, storeName: 'Tophimal Nepal' });
    const plumber = await http.get('/v1/search').query({ ...KTM, q: 'Plumber visit' }).expect(200);
    expect(plumber.body.items.some((i: { price: number; storeName: string }) => i.price === 0 && i.storeName === 'Xaritoo Home Services')).toBe(true);
    const ownerT = (await http.post('/v1/auth/login').send({ email: 'tophimalnp@gmail.com', password: 'goodpass1' }).expect(201)).body.accessToken;
    const mine = (await http.get('/v1/vendor/stores').set(as(ownerT)).expect(200)).body;
    expect(mine).toHaveLength(zones * 2);
    const ktmServices = (await http.get('/v1/stores').query({ ...KTM, module: 'services' }).expect(200)).body.find((x: { name: string }) => x.name === 'Xaritoo Home Services');
    const menu = (await http.get(`/v1/vendor/items`).set(as(ownerT)).set('X-Store-Id', String(ktmServices.id)).expect(200)).body;
    expect(menu.map((i: { name: string }) => i.name)).toContain('Maid for a full day: Ful Maya');
    await http.get('/v1/vendor/items').set(as(ownerT)).set('X-Store-Id', String(storeId)).expect(404); // someone else's store
    const all = await http.get('/v1/vendor/orders').set(as(ownerT)).set('X-Store-Id', 'all').expect(200);
    expect(Array.isArray(all.body)).toBe(true);
    const sum = await http.get('/v1/vendor/summary').set(as(ownerT)).set('X-Store-Id', 'all').expect(200);
    expect(sum.body.balance).toBe(0);
    await launch.retireSamples();
    expect(Number((await pool.query("SELECT count(*) n FROM stores WHERE is_demo AND status = 'approved'")).rows[0].n)).toBe(0);
    expect(await launch.retireSamples()).toBeNull();
  });

  it('businesses can ask to advertise; admin sees and tracks the requests', async () => {
    await http.post('/v1/ad-requests').send({ company: 'Himal Tea', contactName: 'Sita', phone: 'abc', placements: ['home-banner'] }).expect(400);
    await http.post('/v1/ad-requests').send({ company: 'Himal Tea', contactName: 'Sita', phone: '9801234567', placements: ['billboard'] }).expect(400);
    await http.post('/v1/ad-requests').send({ company: 'Himal Tea', contactName: 'Sita Rai', phone: '9801234567', email: 'sita@himaltea.com', placements: ['home-banner', 'sponsored-store'], budget: 'Rs 25,000 to 50,000', message: 'Winter campaign' }).expect(201);
    await http.post('/v1/ad-requests').send({ company: 'Spam Co', contactName: 'Bot', phone: '9800000000', placements: [], site: 'http://x' }).expect(201);
    await http.get('/v1/admin/ad-requests').set(as(customerT)).expect(403);
    const list = (await http.get('/v1/admin/ad-requests').set(as(adminT)).expect(200)).body;
    expect(list.map((r: { company: string }) => r.company)).toEqual(['Himal Tea']);
    const upd = await http.patch(`/v1/admin/ad-requests/${list[0].id}`).set(as(adminT)).send({ status: 'contacted', note: 'Called, sending rate card' }).expect(200);
    expect(upd.body.status).toBe('contacted');
    const reach = (await http.get('/v1/advertise/reach').expect(200)).body;
    expect(reach.cities).toBeGreaterThan(0);
  });

  it('admin outreach: starting list, one-by-one emails, logs, do-not-contact and a daily limit', async () => {
    await app.get(OutreachController).onModuleInit();
    await http.get('/v1/admin/outreach').set(as(customerT)).expect(403);
    const list = (await http.get('/v1/admin/outreach').set(as(adminT)).expect(200)).body;
    expect(list.length).toBeGreaterThanOrEqual(15);
    expect(list[0].priority).toBe('High');
    const tpl = (await http.get('/v1/admin/outreach/templates/all').set(as(adminT)).expect(200)).body;
    expect(tpl[0].body).toContain('{company}');
    const esewa = list.find((p: { company: string }) => p.company === 'eSewa');
    // No email address yet, and email not set up
    await http.post(`/v1/admin/outreach/${esewa.id}/email`).set(as(adminT)).send({ subject: 'Hello', body: 'Namaste, a short note.' }).expect(400);
    await http.patch(`/v1/admin/outreach/${esewa.id}`).set(as(adminT)).send({ email: 'marketing@example.com', contactName: 'Marketing team', nextDate: '2026-12-30' }).expect(200);
    const off = await http.post(`/v1/admin/outreach/${esewa.id}/email`).set(as(adminT)).send({ subject: 'Hello', body: 'Namaste, a short note.' }).expect(400);
    expect(off.body.message).toMatch(/not set up/);
    // With email set up
    const mailer = app.get(MailerService);
    jest.spyOn(mailer, 'ready', 'get').mockReturnValue(true);
    const sent = jest.spyOn(mailer, 'send').mockResolvedValue('id-1');
    await http.post(`/v1/admin/outreach/${esewa.id}/email`).set(as(adminT)).send({ subject: 'Reach shoppers on Xaritoo', body: 'Namaste Marketing team, could we talk this week?' }).expect(201);
    expect(sent.mock.calls[0][0]).toBe('marketing@example.com');
    expect(sent.mock.calls[0][2]).toMatch(/reply "stop"/);
    const after = (await http.get('/v1/admin/outreach?view=contacted').set(as(adminT)).expect(200)).body;
    expect(after.find((p: { id: number }) => p.id === esewa.id).lastContact.channel).toBe('email');
    await http.post(`/v1/admin/outreach/${esewa.id}/log`).set(as(adminT)).send({ channel: 'call', body: 'Spoke to the team, sending rate card' }).expect(201);
    const log = (await http.get(`/v1/admin/outreach/${esewa.id}/log`).set(as(adminT)).expect(200)).body;
    expect(log.map((l: { channel: string; result: string }) => `${l.channel}:${l.result}`)).toEqual(['call:logged', 'email:sent']);
    await http.patch(`/v1/admin/outreach/${esewa.id}`).set(as(adminT)).send({ status: 'do_not_contact' }).expect(200);
    const blocked = await http.post(`/v1/admin/outreach/${esewa.id}/email`).set(as(adminT)).send({ subject: 'Again', body: 'Namaste, one more note.' }).expect(400);
    expect(blocked.body.message).toMatch(/asked not to be contacted/);
    // Daily limit
    await pool.query(`INSERT INTO outreach_log (prospect_id, channel, result) SELECT $1, 'email', 'sent' FROM generate_series(1, 40)`, [esewa.id]);
    await http.patch(`/v1/admin/outreach/${esewa.id}`).set(as(adminT)).send({ status: 'contacted' }).expect(200);
    const limit = await http.post(`/v1/admin/outreach/${esewa.id}/email`).set(as(adminT)).send({ subject: 'Again', body: 'Namaste, one more note.' }).expect(400);
    expect(limit.body.message).toMatch(/limit/);
    jest.restoreAllMocks();
  });

  it('live order updates reach only the people on that order', async () => {
    const { RealtimeGateway } = await import('../src/realtime/realtime.gateway');
    const gw = app.get(RealtimeGateway);
    const row = (await pool.query(`SELECT o.id, o.customer_id, s.owner_id, r.user_id FROM orders o JOIN stores s ON s.id = o.store_id JOIN riders r ON r.id = o.rider_id LIMIT 1`)).rows[0];
    for (const id of [row.customer_id, row.owner_id, row.user_id]) expect(await gw.mayWatchOrder({ id, role: 'customer' }, row.id)).toBe(true);
    expect(await gw.mayWatchOrder({ id: 999999, role: 'vendor' }, row.id)).toBe(false);
    expect(await gw.mayWatchOrder({ id: 999999, role: 'admin' }, row.id)).toBe(true);
    const join = jest.fn();
    expect(await gw.watchStore({ data: { user: { id: 999999, role: 'vendor' } }, join } as never, storeId)).toEqual({ ok: false });
    expect(join).not.toHaveBeenCalled();
  });

  it('rate limits count each visitor, not the proxy in front, and cannot be dodged with fake headers', async () => {
    const { clientIp } = await import('../src/common/client-ip');
    expect(clientIp({ ip: '::ffff:172.68.1.1', headers: { 'cf-connecting-ip': '27.34.1.1' } })).toBe('27.34.1.1');
    expect(clientIp({ ip: '27.34.1.2', headers: { 'cf-connecting-ip': '1.1.1.1' } })).toBe('27.34.1.2');
    const hit = (ip: string, extra = {}) => http.post('/v1/auth/login').set({ 'X-Forwarded-For': ip, ...extra }).send({ email: 'x@example.com', password: 'wrongpass' });
    for (let i = 0; i < 8; i++) await hit('27.34.9.9').expect(401);
    await hit('27.34.9.9').expect(429);
    await hit('27.34.9.9', { 'CF-Connecting-IP': '9.9.9.9' }).expect(429);
    await hit('5.5.5.5, 27.34.9.9').expect(429);
    await hit('27.34.9.10').expect(401); // a neighbour is not affected
  });

  it('forgotten password: one-time emailed link, no account leaks, other devices signed out', async () => {
    await http.post('/v1/auth/password/forgot').send({ email: 'gita@example.com' }).expect(503); // email not set up
    const mailer = app.get(MailerService);
    jest.spyOn(mailer, 'ready', 'get').mockReturnValue(true);
    const send = jest.spyOn(mailer, 'send').mockResolvedValue('id');
    expect((await http.get('/v1/auth/config').expect(200)).body.passwordReset).toBe(true);

    const reg = await http.post('/v1/auth/register').set('X-Forwarded-For', '27.34.8.8').send({ name: 'Gita', email: 'gita@example.com', password: 'oldpass12' }).expect(201);
    const unknown = await http.post('/v1/auth/password/forgot').send({ email: 'nobody@example.com' }).expect(201);
    expect(send).not.toHaveBeenCalled();
    const known = await http.post('/v1/auth/password/forgot').send({ email: ' Gita@Example.com' }).expect(201);
    expect(known.body).toEqual(unknown.body);
    const token = /token=([0-9a-f]{64})/.exec(send.mock.calls[0][2])![1];
    expect((await pool.query('SELECT token_hash FROM password_resets')).rows[0].token_hash).not.toBe(token);

    await http.post('/v1/auth/password/reset').send({ token, password: 'short' }).expect(400);
    const done = await http.post('/v1/auth/password/reset').send({ token, password: 'brandnew1' }).expect(201);
    expect(done.body.accessToken).toBeTruthy();
    await http.post('/v1/auth/password/reset').send({ token, password: 'brandnew2' }).expect(400); // used
    await http.post('/v1/auth/login').set('X-Forwarded-For', '27.34.8.8').send({ email: 'gita@example.com', password: 'oldpass12' }).expect(401);
    await http.post('/v1/auth/login').set('X-Forwarded-For', '27.34.8.8').send({ email: 'gita@example.com', password: 'brandnew1' }).expect(201);
    await http.post('/v1/auth/refresh').send({ refreshToken: reg.body.refreshToken }).expect(401);

    // A phone account that only typed an email never gets a link sent to that inbox.
    const phoneUser = await login('+9779811110077');
    await http.patch('/v1/me').set(as(phoneUser)).send({ email: 'typed@example.com' }).expect(200);
    send.mockClear();
    await http.post('/v1/auth/password/forgot').send({ email: 'typed@example.com' }).expect(201);
    expect(send).not.toHaveBeenCalled();
    jest.restoreAllMocks();
  });

  it('customers can delete their account; stores, open orders and wallet money block it', async () => {
    const t = await login('+9779811110088');
    await http.patch('/v1/me').set(as(t)).send({ name: 'Maya', email: 'maya@example.com' }).expect(200);
    const id = (await http.get('/v1/me').set(as(t)).expect(200)).body.id;
    const o = await http.post('/v1/orders').set(as(t)).send({
      storeId, drop: HOME, paymentMethod: 'cod', items: [{ itemId: momoId, quantity: 2, variation: 'Steam' }],
    }).expect(201);
    expect((await http.delete('/v1/me').set(as(t)).expect(400)).body.message).toMatch(/order in progress/);
    await http.post(`/v1/orders/${o.body.id}/cancel`).set(as(t)).send({}).expect(201);
    await pool.query('UPDATE users SET wallet_balance = 500 WHERE id=$1', [id]);
    expect((await http.delete('/v1/me').set(as(t)).expect(400)).body.message).toMatch(/wallet/);
    await pool.query('UPDATE users SET wallet_balance = 0 WHERE id=$1', [id]);
    await http.delete('/v1/me').set(as(t)).expect(200);
    const row = (await pool.query('SELECT name, email, phone, blocked FROM users WHERE id=$1', [id])).rows[0];
    expect(row).toEqual({ name: 'Deleted account', email: null, phone: null, blocked: true });
    const again = await http.post('/v1/auth/otp/request').send({ phone: '+9779811110088' }).expect(201); // number is free again
    expect(again.body.phone).toBe('+9779811110088');
    await http.delete('/v1/me').set(as(vendorT)).expect(400);
    await http.delete('/v1/me').set(as(adminT)).expect(400);
  });

  it('online payments: abandoned orders free their stock, and late or unreturned payments are never lost', async () => {
    const { OrdersService } = await import('../src/orders/orders.service');
    const { PaymentsService } = await import('../src/payments/payments.service');
    const orders = app.get(OrdersService), pay = app.get(PaymentsService);
    const t = await login('+9779811110099');
    await http.patch(`/v1/vendor/items/${cokeId}`).set(as(vendorT)).send({ stock: 10 }).expect(200);
    const stock = async () => (await pool.query('SELECT stock FROM items WHERE id=$1', [cokeId])).rows[0].stock;
    const place = async () => {
      const o = await http.post('/v1/orders').set(as(t)).send({ storeId, drop: HOME, paymentMethod: 'esewa', items: [{ itemId: cokeId, quantity: 3 }] }).expect(201);
      expect(o.body.status).toBe('pending_payment');
      await http.post('/v1/payments/init').set(as(t)).send({ purpose: 'order', gateway: 'esewa', orderId: o.body.id }).expect(201);
      return o.body as { id: number; total: number };
    };
    const age = async (id: number, minutes: number) => {
      await pool.query(`UPDATE orders SET created_at = now() - $2 * interval '1 minute' WHERE id=$1`, [id, minutes]);
      await pool.query(`UPDATE payments SET created_at = now() - $2 * interval '1 minute' WHERE order_id=$1`, [id, minutes]);
    };
    const status = async (id: number) => (await http.get(`/v1/orders/${id}`).set(as(t)).expect(200)).body;

    // Paid, but the customer never came back to the site.
    const a = await place();
    await age(a.id, 20);
    expect((await pay.reconcile()).settled).toBeGreaterThanOrEqual(1);
    expect(await status(a.id)).toMatchObject({ status: 'placed', paymentStatus: 'paid' });
    await orders.expireUnaccepted(8); // ordered 20 minutes ago, paid just now: the store still gets its time
    expect((await status(a.id)).status).toBe('placed');

    // Gateway down: wait. Then never paid: cancel and free the stock.
    const before = await stock();
    const b = await place();
    expect(await stock()).toBe(before - 3);
    await age(b.id, 40);
    gatewayMock.esewaStatus.mockRejectedValueOnce(new Error('down'));
    await orders.expireUnpaid(30, (await pay.reconcile()).unreachable);
    expect((await status(b.id)).status).toBe('pending_payment');
    gatewayMock.esewaStatus.mockResolvedValueOnce({ status: 'PENDING', ref: '' });
    await orders.expireUnpaid(30, (await pay.reconcile()).unreachable);
    expect((await status(b.id)).status).toBe('cancelled');
    expect(await stock()).toBe(before);

    // The payment lands after the order was closed: it goes to the wallet, once.
    await pay.reconcile();
    await pay.reconcile();
    expect((await status(b.id))).toMatchObject({ status: 'cancelled', paymentStatus: 'refunded' });
    expect((await http.get('/v1/me/wallet').set(as(t)).expect(200)).body.balance).toBe(b.total);
    expect(await sumLedger()).toBe(0);
  });

  it('test-mode gateways are hidden on the live server, and the launch checklist is honest', async () => {
    const env = process.env.NODE_ENV;
    const methods = async () => (await http.get('/v1/settings/public').expect(200)).body.paymentMethods;
    expect(await methods()).toContain('esewa');
    try {
      process.env.NODE_ENV = 'production';
      expect(await methods()).not.toContain('esewa');
      await http.post('/v1/payments/init').set(as(customerT)).send({ purpose: 'wallet_topup', gateway: 'esewa', amount: 100000 }).expect(400);
      await http.put('/v1/admin/settings/payments').set(as(adminT)).send({ esewa: { live: true, productCode: 'NP-REAL', secret: 'real' } }).expect(200);
      expect(await methods()).toContain('esewa');
    } finally { process.env.NODE_ENV = env; }

    await http.get('/v1/admin/readiness').set(as(customerT)).expect(403);
    const read = async () => {
      const r = (await http.get('/v1/admin/readiness').set(as(adminT)).expect(200)).body;
      return { ready: r.ready, ok: Object.fromEntries(r.checks.map((c: { key: string; ok: boolean }) => [c.key, c.ok])) };
    };
    expect((await read()).ok).toMatchObject({ support: false, otp_echo: true, riders: false });
    expect((await read()).ready).toBe(false);
    await http.put('/v1/admin/settings/business').set(as(adminT)).send({ supportPhone: '+9779800000000' }).expect(200);
    await http.put('/v1/admin/settings/app').set(as(adminT)).send({ otpDevEcho: true }).expect(200);
    expect((await read()).ok).toMatchObject({ support: true, otp_echo: false });
    await http.put('/v1/admin/settings/app').set(as(adminT)).send({ otpDevEcho: false }).expect(200);
  });
});
