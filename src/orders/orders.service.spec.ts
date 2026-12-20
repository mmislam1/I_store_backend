import { afterEach, describe, expect, it, vi } from 'vitest';
import { Prisma } from '@prisma/client';
import { OrdersService } from './orders.service.js';
import type { PrismaService } from '../database/prisma.service.js';
import { parseOrder } from './order-input.js';

const clientId = '11111111-1111-4111-8111-111111111111';
const key = '22222222-2222-4222-8222-222222222222';
const otherKey = '33333333-3333-4333-8333-333333333333';
const productId = '0123456789abcdef01234567';
const body = { clientId, recipient: 'Ada', address: '12 Sample Street', items: [{ productId, quantity: 2 }] };
const duplicate = () => new Prisma.PrismaClientKnownRequestError('Duplicate', { code: 'P2002', clientVersion: 'test' });

function fixture() {
  const orders = new Map<string, any>();
  const windows = new Map<string, { key: string; nextAllowedAt: Date }>();
  const db = {
    product: { findMany: async () => [{ id: productId, name: 'Lamp', priceCents: 8900 }] },
    order: {
      findUnique: async ({ where }: any) => orders.get(where.idempotencyKey) ?? null,
      create: async ({ data }: any) => {
        if (orders.has(data.idempotencyKey)) throw duplicate();
        const order = { ...data, id: 'order-1', createdAt: new Date() };
        orders.set(data.idempotencyKey, order);
        return order;
      },
    },
    checkoutWindow: {
      create: async ({ data }: any) => {
        if (windows.has(data.id)) throw duplicate();
        windows.set(data.id, data);
      },
      updateMany: async ({ where, data }: any) => {
        const window = windows.get(where.id);
        if (!window || (window.nextAllowedAt > where.OR[0].nextAllowedAt.lte && window.key !== where.OR[1].key)) return { count: 0 };
        windows.set(where.id, data);
        return { count: 1 };
      },
    },
  };
  return { db, orders, service: new OrdersService(db as unknown as PrismaService) };
}
afterEach(() => vi.unstubAllEnvs());

describe('order submissions', () => {
  it('replays the same key and rejects changed payloads', async () => {
    const { service, orders } = fixture();
    const first = await service.create(key, body);
    expect(await service.create(key, body)).toEqual(first);
    expect(first.totalCents).toBe(17800);
    await expect(service.create(key, { ...body, address: 'Another address' })).rejects.toMatchObject({ status: 409 });
    expect(orders.size).toBe(1);
  });
  it('treats UUID letter casing consistently', async () => {
    const { service, orders } = fixture();
    const uuid = 'abcdefab-cdef-4abc-8def-abcdefabcdef';
    const first = await service.create(uuid, { ...body, clientId: uuid });
    const replay = await service.create(uuid.toUpperCase(), { ...body, clientId: uuid.toUpperCase() });
    expect(replay).toEqual(first);
    expect(orders.size).toBe(1);
  });
  it('rejects a later distinct key inside the delay', async () => {
    vi.stubEnv('CHECKOUT_DELAY_MS', '60000');
    const { service, orders } = fixture();
    await service.create(key, body);
    await expect(service.create(otherKey, body)).rejects.toMatchObject({ status: 429 });
    expect(orders.size).toBe(1);
  });
  it('creates one order for simultaneous retries across service instances', async () => {
    const { service, db, orders } = fixture();
    const second = new OrdersService(db as unknown as PrismaService);
    const [a, b] = await Promise.all([service.create(key, body), second.create(key, body)]);
    expect(a).toEqual(b);
    expect(orders.size).toBe(1);
  });
  it('allows retry after a failure following reservation', async () => {
    const { service, db, orders } = fixture();
    const create = db.order.create;
    db.order.create = async () => { throw new Error('Temporary failure'); };
    await expect(service.create(key, body)).rejects.toThrow('Temporary failure');
    db.order.create = create;
    await service.create(key, body);
    expect(orders.size).toBe(1);
  });
  it('rejects invalid or duplicate lines', () => {
    expect(() => parseOrder({ ...body, items: [...body.items, ...body.items] })).toThrow();
    expect(() => parseOrder({ ...body, items: [{ productId, quantity: 0 }] })).toThrow();
  });
});
