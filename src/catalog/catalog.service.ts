import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';

@Injectable()
export class CatalogService {
  constructor(private readonly db: PrismaService) {}
  list() {
    return this.db.product.findMany({ orderBy: { sku: 'asc' } });
  }
  async get(id: string) {
    if (!/^[a-f0-9]{24}$/i.test(id)) throw new NotFoundException('Product not found');
    const product = await this.db.product.findUnique({ where: { id } });
    if (!product) throw new NotFoundException('Product not found');
    return product;
  }
}
