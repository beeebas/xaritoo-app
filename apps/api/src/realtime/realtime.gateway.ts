import { Inject, Injectable, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  ConnectedSocket, MessageBody, OnGatewayConnection, SubscribeMessage, WebSocketGateway, WebSocketServer,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import { eq } from 'drizzle-orm';
import { DB, Database } from '../db/db.module';
import { orders, riders, stores } from '../db/schema';

/**
 * Socket.io gateway for live order status and rider tracking.
 * Clients connect with { auth: { token } }. Rooms:
 *   user:{id}   every user joins their own room
 *   order:{id}  customer, vendor and rider of that order (join with 'order.watch')
 *   store:{id}  vendor dashboards (join with 'store.watch')
 *   zone:{id}:riders  online riders receive new delivery offers
 */
@WebSocketGateway({ cors: { origin: '*' } })
export class RealtimeGateway implements OnGatewayConnection {
  @WebSocketServer() server: Server;
  private readonly log = new Logger(RealtimeGateway.name);

  constructor(private readonly jwt: JwtService, @Inject(DB) private readonly db: Database) {}

  handleConnection(client: Socket) {
    try {
      const token = (client.handshake.auth?.token as string) ?? '';
      const payload = this.jwt.verify(token);
      client.data.user = { id: payload.sub, role: payload.role };
      client.join(`user:${payload.sub}`);
    } catch {
      client.disconnect(true);
    }
  }

  /** Only the customer, the store's owner, the order's rider and admins may follow an order: it carries the rider's live position. */
  @SubscribeMessage('order.watch')
  async watchOrder(@ConnectedSocket() client: Socket, @MessageBody() orderId: number) {
    if (!(await this.mayWatchOrder(client.data.user, Number(orderId)))) return { ok: false };
    client.join(`order:${Number(orderId)}`);
    return { ok: true };
  }

  async mayWatchOrder(user: { id: number; role: string } | undefined, orderId: number) {
    if (!user || !Number.isSafeInteger(orderId)) return false;
    if (user.role === 'admin') return true;
    const [o] = await this.db.select({ customer: orders.customerId, owner: stores.ownerId, rider: riders.userId }).from(orders)
      .leftJoin(stores, eq(stores.id, orders.storeId)).leftJoin(riders, eq(riders.id, orders.riderId)).where(eq(orders.id, orderId));
    return !!o && [o.customer, o.owner, o.rider].includes(user.id);
  }

  @SubscribeMessage('store.watch')
  async watchStore(@ConnectedSocket() client: Socket, @MessageBody() storeId: number) {
    const user = client.data.user as { id: number; role: string } | undefined;
    if (!user || !Number.isSafeInteger(Number(storeId))) return { ok: false };
    if (user.role !== 'admin') {
      const [st] = await this.db.select({ owner: stores.ownerId }).from(stores).where(eq(stores.id, Number(storeId)));
      if (st?.owner !== user.id) return { ok: false };
    }
    client.join(`store:${Number(storeId)}`);
    return { ok: true };
  }

  @SubscribeMessage('zone.watch')
  watchZone(@ConnectedSocket() client: Socket, @MessageBody() zoneId: number) {
    if (!['rider', 'admin'].includes(client.data.user?.role)) return { ok: false };
    client.join(`zone:${Number(zoneId)}:riders`);
    return { ok: true };
  }
}

/** Thin emitter used by services, so they never depend on socket details. */
@Injectable()
export class RealtimeService {
  constructor(private readonly gateway: RealtimeGateway) {}

  private emit(room: string, event: string, data: unknown) {
    this.gateway.server?.to(room).emit(event, data);
  }

  orderUpdated(order: { id: number; customerId: number; storeId: number | null; riderId: number | null; status: string }, riderUserId?: number) {
    const data = { orderId: order.id, status: order.status, riderId: order.riderId };
    this.emit(`order:${order.id}`, 'order.updated', data);
    this.emit(`user:${order.customerId}`, 'order.updated', data);
    if (order.storeId) this.emit(`store:${order.storeId}`, 'order.updated', data);
    if (riderUserId) this.emit(`user:${riderUserId}`, 'order.updated', data);
  }

  /** Signals a new chat message. The text is not sent here; clients fetch it over the API. */
  orderMessage(order: { id: number; customerId: number; storeId: number | null }, msg: { id: number }, riderUserId?: number) {
    const data = { orderId: order.id, messageId: msg.id };
    this.emit(`order:${order.id}`, 'order.message', data);
    this.emit(`user:${order.customerId}`, 'order.message', data);
    if (order.storeId) this.emit(`store:${order.storeId}`, 'order.message', data);
    if (riderUserId) this.emit(`user:${riderUserId}`, 'order.message', data);
  }

  newOffer(zoneId: number, offer: unknown) {
    this.emit(`zone:${zoneId}:riders`, 'offer.new', offer);
  }

  riderLocation(orderIds: number[], loc: { riderId: number; lat: number; lng: number }) {
    for (const id of orderIds) this.emit(`order:${id}`, 'rider.location', loc);
  }
}
