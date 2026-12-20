import { BadRequestException } from '@nestjs/common';

export interface OrderInput {
  clientId: string;
  recipient: string;
  address: string;
  items: { productId: string; quantity: number }[];
}

export const isUuid = (value: unknown): value is string =>
  typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);

export function parseOrder(value: unknown): OrderInput {
  const fail = () => { throw new BadRequestException('Invalid order details'); };
  if (!value || typeof value !== 'object') return fail();
  const body = value as Record<string, unknown>;
  if (!isUuid(body.clientId) || typeof body.recipient !== 'string' || typeof body.address !== 'string' ||
      !Array.isArray(body.items) || body.items.length < 1 || body.items.length > 30) return fail();
  const recipient = body.recipient.trim();
  const address = body.address.trim();
  if (!recipient || recipient.length > 120 || !address || address.length > 500) return fail();
  const items = body.items.map((item: unknown) => {
    if (!item || typeof item !== 'object') return fail();
    const line = item as Record<string, unknown>;
    if (typeof line.productId !== 'string' || !/^[a-f0-9]{24}$/i.test(line.productId) ||
        typeof line.quantity !== 'number' || !Number.isInteger(line.quantity) ||
        line.quantity < 1 || line.quantity > 10) return fail();
    return { productId: line.productId.toLowerCase(), quantity: line.quantity };
  }).sort((a, b) => a.productId.localeCompare(b.productId));
  if (new Set(items.map(item => item.productId)).size !== items.length) return fail();
  return { clientId: body.clientId.toLowerCase(), recipient, address, items };
}
