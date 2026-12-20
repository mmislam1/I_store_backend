import { MongoMemoryReplSet } from 'mongodb-memory-server-core';
import { spawn, spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:net';
import assert from 'node:assert/strict';

let mongo;
let server;
async function freePort() {
  const socket = createServer();
  await new Promise(resolve => socket.listen(0, '127.0.0.1', resolve));
  const port = socket.address().port;
  await new Promise(resolve => socket.close(resolve));
  return port;
}
try {
  mongo = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  const port = await freePort();
  const env = { ...process.env, DATABASE_URL: mongo.getUri('store_test'), PORT: String(port), CHECKOUT_DELAY_MS: '60000', SEED_SAMPLE_PRODUCTS: 'true' };
  const push = spawnSync(process.execPath, ['node_modules/prisma/build/index.js', 'db', 'push', '--skip-generate'], { env, stdio: 'inherit', timeout: 180000 });
  if (push.status !== 0) throw new Error('Prisma db push failed');
  server = spawn(process.execPath, ['dist/main.js'], { env, stdio: 'inherit' });
  const base = 'http://127.0.0.1:' + port;
  let products;
  for (let i = 0; i < 90; i++) {
    try {
      const response = await fetch(base + '/products');
      if (response.ok) { products = await response.json(); break; }
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  assert.equal(products?.length, 6, 'Startup should seed six products');
  assert.equal((await fetch(base + '/health/live')).status, 200);
  assert.equal((await fetch(base + '/health/ready')).status, 200);
  const key = randomUUID();
  const body = { clientId: randomUUID(), recipient: 'Test Recipient', address: 'Sample Address', items: [{ productId: products[0].id, quantity: 2 }] };
  const submit = (id, payload = body) => fetch(base + '/orders', { method: 'POST', headers: { 'content-type': 'application/json', 'idempotency-key': id }, body: JSON.stringify(payload) });
  const responses = await Promise.all([submit(key), submit(key)]);
  assert.deepEqual(responses.map(r => r.status), [201, 201]);
  const [first, second] = await Promise.all(responses.map(r => r.json()));
  assert.equal(first.id, second.id);
  assert.equal(first.totalCents, products[0].priceCents * 2);
  assert.equal((await submit(key, { ...body, address: 'Changed' })).status, 409);
  assert.equal((await submit(randomUUID())).status, 429);
  const anotherBrowser = { ...body, clientId: randomUUID() };
  const competing = await Promise.all([submit(randomUUID(), anotherBrowser), submit(randomUUID(), anotherBrowser)]);
  assert.deepEqual(competing.map(r => r.status).sort(), [201, 429], 'Only one distinct concurrent order should be accepted');
  console.log('MongoDB integration check passed.');
} finally {
  server?.kill();
  await mongo?.stop();
}
