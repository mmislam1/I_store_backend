import 'dotenv/config';
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { PrismaService } from './database/prisma.service.js';
import { seedProducts } from './catalog/samples.js';

async function bootstrap() {
  const port = Number(process.env.PORT ?? 3001);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT must be a valid TCP port');
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();
  const seed = process.env.SEED_SAMPLE_PRODUCTS;
  if (seed === 'true' || (seed === undefined && process.env.NODE_ENV !== 'production')) {
    await seedProducts(app.get(PrismaService));
  }
  await app.listen(port);
}
void bootstrap();
