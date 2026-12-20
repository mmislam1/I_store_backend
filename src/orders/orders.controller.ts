import { Body, Controller, Headers, Post } from '@nestjs/common';
import { OrdersService } from './orders.service.js';

@Controller('orders')
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}
  @Post()
  create(@Headers('idempotency-key') key: string | undefined, @Body() body: unknown) {
    return this.orders.create(key, body);
  }
}
