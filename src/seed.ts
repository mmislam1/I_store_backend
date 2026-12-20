import { PrismaClient } from '@prisma/client';
import { seedProducts } from './catalog/samples.js';

const db = new PrismaClient();
try {
  await seedProducts(db);
  console.log('Sample products are ready.');
} finally {
  await db.$disconnect();
}
