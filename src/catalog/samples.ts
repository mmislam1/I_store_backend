import type { PrismaClient } from '@prisma/client';

export const samples = [
  { sku: 'LAMP-01', name: 'Arc Table Lamp', category: 'Lighting', priceCents: 8900, image: '/products/lamp.svg', description: 'A softly rounded shade and sculptural base bring a warm glow to any corner.' },
  { sku: 'MUG-01', name: 'Stoneware Mug', category: 'Tableware', priceCents: 2400, image: '/products/mug.svg', description: 'A generous ceramic cup with a matte glaze and an easy, rounded handle.' },
  { sku: 'SPEAKER-01', name: 'Shelf Speaker', category: 'Audio', priceCents: 12900, image: '/products/speaker.svg', description: 'A compact wireless speaker with a tactile woven front and warm wood finish.' },
  { sku: 'VASE-01', name: 'Forma Vase', category: 'Decor', priceCents: 4800, image: '/products/vase.svg', description: 'An expressive, fluted vessel for stems or a quiet sculptural accent.' },
  { sku: 'TRAY-01', name: 'Oak Catchall', category: 'Decor', priceCents: 3600, image: '/products/tray.svg', description: 'A shallow oak tray for keys, jewelry, and the little things you reach for daily.' },
  { sku: 'CUSHION-01', name: 'Linen Cushion', category: 'Textiles', priceCents: 5600, image: '/products/cushion.svg', description: 'A relaxed woven cushion with a soft texture and a gently tailored edge.' },
];

export async function seedProducts(db: PrismaClient) {
  for (const product of samples) {
    await db.product.upsert({ where: { sku: product.sku }, update: {}, create: product });
  }
}
