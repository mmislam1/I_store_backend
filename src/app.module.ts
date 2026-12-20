import { Module } from '@nestjs/common';
import { DatabaseModule } from './database/database.module.js';
import { CatalogModule } from './catalog/catalog.module.js';
import { OrdersModule } from './orders/orders.module.js';
import { HealthModule } from './health/health.module.js';

@Module({ imports: [DatabaseModule, CatalogModule, OrdersModule, HealthModule] })
export class AppModule {}
