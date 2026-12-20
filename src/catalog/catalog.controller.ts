import { Controller, Get, Param } from '@nestjs/common';
import { CatalogService } from './catalog.service.js';

@Controller('products')
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}
  @Get()
  list() { return this.catalog.list(); }
  @Get(':id')
  get(@Param('id') id: string) { return this.catalog.get(id); }
}
