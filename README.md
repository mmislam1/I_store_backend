# Store backend

The NestJS API uses TypeScript, Prisma Client, and MongoDB for the catalog, orders, and checkout timing records.

## Prerequisites

- Node.js 22.12 or newer on the Node 22 line and npm
- A reachable MongoDB replica set

## Local development

Run these commands from this folder.

```powershell
Copy-Item .env.example .env
# Set DATABASE_URL in .env to your MongoDB replica-set connection string.
npm ci
npm run generate
npm run db:push
npm run dev
```

The API defaults to port 3001. Development inserts missing sample products on startup. Run `npm run seed` to seed separately using the local `.env`.

## Configuration

| Variable | Default | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Required | MongoDB replica-set connection string |
| `PORT` | `3001` | API port |
| `CHECKOUT_DELAY_MS` | `2000` | Minimum interval between new orders from the same browser identifier |
| `SEED_SAMPLE_PRODUCTS` | Enabled outside production | Set to `true` to insert missing sample SKUs |

The example environment enables sample products. Production skips them unless explicitly enabled.

## Build and deploy

```powershell
npm ci
npm run generate
npm run build
npm run db:push
npm start
```

Set `NODE_ENV=production` and supply the environment variables through your hosting platform. Run `npm run db:push` as a release step before serving traffic. It creates the unique indexes used for order idempotency.

To build the container from this folder, run

```powershell
docker build -t store-api-build --target build .
docker build -t store-api .
```

The build target includes the Prisma CLI. Run `npm run db:push` from that image with the deployment database environment supplied. The runtime image starts the compiled API.

## Endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/products` | List products |
| GET | `/products/:id` | Get a product |
| POST | `/orders` | Create or replay an order |
| GET | `/health/live` | Process liveness |
| GET | `/health/ready` | Database readiness |

Orders require a UUID v4 in the `Idempotency-Key` header. A unique MongoDB index prevents duplicate order records. Reusing a key with a different normalized payload returns 409. The API calculates prices from the catalog and returns 429 for closely spaced new orders from the same browser identifier. This identifier does not represent an authenticated user.

## Checks

```powershell
npm test
npm run test:integration
```

The integration test starts a temporary MongoDB replica set and may download a MongoDB binary. After building both services, run `node ../scripts/smoke-production.mjs` from this folder to test the production bundles together.

## Structure

- `src/catalog` contains product routes and sample data.
- `src/orders` contains order validation and submission handling.
- `src/database` provides Prisma Client.
- `src/health` contains health endpoints.
- `prisma/schema.prisma` defines the MongoDB models.

Orders are demo records. Account registration, login, payments, and fulfillment administration remain unimplemented. Prisma 6.19.3 is pinned for its stable MongoDB connector and Prisma Client API.
