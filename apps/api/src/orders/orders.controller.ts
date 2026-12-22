import { Body, Controller, Get, Param, ParseIntPipe, Post } from '@nestjs/common';
import { AuthUser, CurrentUser } from '../common/auth';
import { GoodsOrderInput, GoodsQuoteInput, ParcelOrderInput, ParcelQuoteInput, MessageDto, ReasonDto, ReviewInput } from './orders.dto';
import { OrdersService } from './orders.service';

@Controller()
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  /** Cart price check before checkout: subtotal, delivery fee, discount, total. */
  @Post('orders/quote')
  async quote(@CurrentUser() u: AuthUser, @Body() dto: GoodsQuoteInput) {
    const q = await this.orders.quoteGoods(u.id, dto);
    return {
      storeId: q.store.id,
      isBooking: q.isBooking,
      isStay: q.isStay,
      needsPrescription: q.rxItems,
      lines: q.lines.map((l) => ({
        itemId: l.item.id, name: l.item.name, variation: l.variation, addons: l.addons,
        unitPrice: l.unitPrice, quantity: l.quantity, lineTotal: l.lineTotal,
      })),
      ...q.summary,
      commission: undefined,
    };
  }

  @Post('orders')
  place(@CurrentUser() u: AuthUser, @Body() dto: GoodsOrderInput) {
    return this.orders.placeGoods(u.id, dto);
  }

  @Post('parcels/quote')
  async parcelQuote(@Body() dto: ParcelQuoteInput) {
    const q = await this.orders.quoteParcel(dto);
    return { category: q.cat.name, ...q.summary, commission: undefined };
  }

  @Post('parcels')
  parcel(@CurrentUser() u: AuthUser, @Body() dto: ParcelOrderInput) {
    return this.orders.placeParcel(u.id, dto);
  }

  @Get('orders')
  mine(@CurrentUser() u: AuthUser) {
    return this.orders.listForCustomer(u.id);
  }

  @Get('orders/:id')
  detail(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.orders.detail(u, id);
  }

  @Get('orders/:id/messages')
  messages(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.orders.messages(u, id);
  }

  @Post('orders/:id/messages')
  sendMessage(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: MessageDto) {
    return this.orders.sendMessage(u, id, dto.body);
  }

  @Post('orders/:id/cancel')
  cancel(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: ReasonDto) {
    return this.orders.customerCancel(u.id, id, dto.reason);
  }

  @Post('orders/:id/review')
  review(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: ReviewInput) {
    return this.orders.review(u.id, id, dto);
  }
}
