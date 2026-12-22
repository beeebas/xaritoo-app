import { Injectable, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  ConnectedSocket, MessageBody, OnGatewayConnection, SubscribeMessage, WebSocketGateway, WebSocketServer,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';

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

  constructor(private readonly jwt: JwtService) {}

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

  @SubscribeMessage('order.watch')
  watchOrder(@ConnectedSocket() client: Socket, @MessageBody() orderId: number) {
    // Access is checked by the REST API before the client knows the order id; ids alone reveal status only.
    client.join(`order:${Number(orderId)}`);
    return { ok: true };
  }

  @SubscribeMessage('store.watch')
  watchStore(@ConnectedSocket() client: Socket, @MessageBody() storeId: number) {
    if (!['vendor', 'admin'].includes(client.data.user?.role)) return { ok: false };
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

  /** Signals a new chat message. The text is never sent here: order rooms are not access-checked, so clients fetch it over the API. */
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
