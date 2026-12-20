import 'dotenv/config';
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { PrismaService } from './database/prisma.service.js';
import { seedProducts } from './catalog/samples.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  await seedProducts(app.get(PrismaService));
  app.enableShutdownHooks();
  await app.listen(Number(process.env.PORT ?? 3001));
}
void bootstrap();
