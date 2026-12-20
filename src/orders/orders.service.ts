import { BadRequestException, ConflictException, HttpException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service.js';
import { isUuid, parseOrder } from './order-input.js';

function isUniqueConflict(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}

@Injectable()
export class OrdersService {
  private readonly delayMs = Math.max(0, Math.min(60000, Number(process.env.CHECKOUT_DELAY_MS ?? 2000) || 0));
  constructor(private readonly db: PrismaService) {}

  async create(rawKey: unknown, raw: unknown) {
    if (!isUuid(rawKey)) throw new BadRequestException('A UUID v4 idempotency key is required');
    const key = rawKey.toLowerCase();
    const input = parseOrder(raw);
    const requestBody = JSON.stringify(input);
    const replay = (order: { requestBody: string; clientId: string }) => {
      if (order.requestBody !== requestBody || order.clientId !== input.clientId) {
        throw new ConflictException('This key was already used for a different order');
      }
    };
    const existing = await this.db.order.findUnique({ where: { idempotencyKey: key } });
    if (existing) { replay(existing); return this.result(existing); }

    const products = await this.db.product.findMany({
      where: { id: { in: input.items.map(item => item.productId) } },
    });
    if (products.length !== input.items.length) throw new BadRequestException('A product is unavailable');
    const lines = input.items.map(item => {
      const product = products.find(p => p.id === item.productId)!;
      return { ...item, name: product.name, priceCents: product.priceCents };
    });

    // A persistent per-browser window coordinates separate API instances.
    // The same key can resume after a failure between reservation and order creation.
    try {
      await this.db.checkoutWindow.create({
        data: { id: input.clientId, key: '', nextAllowedAt: new Date(0) },
      });
    } catch (error) {
      if (!isUniqueConflict(error)) throw error;
    }
    const now = new Date();
    const reservation = await this.db.checkoutWindow.updateMany({
      where: { id: input.clientId, OR: [{ nextAllowedAt: { lte: now } }, { key }] },
      data: { key, nextAllowedAt: new Date(now.getTime() + this.delayMs) },
    });
    if (!reservation.count) throw new HttpException('Please wait before placing another order', 429);

    try {
      const order = await this.db.order.create({
        data: {
          idempotencyKey: key, clientId: input.clientId, requestBody, lines,
          recipient: input.recipient, address: input.address,
          totalCents: lines.reduce((sum, line) => sum + line.priceCents * line.quantity, 0),
        },
      });
      return this.result(order);
    } catch (error) {
      if (!isUniqueConflict(error)) throw error;
      const order = await this.db.order.findUnique({ where: { idempotencyKey: key } });
      if (!order) throw error;
      replay(order);
      return this.result(order);
    }
  }

  private result(order: { id: string; lines: unknown; totalCents: number; createdAt: Date }) {
    return { id: order.id, lines: order.lines, totalCents: order.totalCents, createdAt: order.createdAt };
  }
}
