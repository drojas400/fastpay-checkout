# FastPay Checkout

Mobile-first checkout to buy a product paying with a credit card through a
payment provider sandbox. Bilingual UI (Spanish / English).

> Work in progress. Sections marked _pending_ are completed as each feature lands.

## Business flow

1. **Product page** — product, description, price and units in stock.
2. **Card & delivery info** — "Pay with credit card" opens a modal with card
   validation (VISA / MasterCard detection) and delivery details.
3. **Summary** — product amount + base fee + delivery fee, shown in a backdrop.
4. **Final status** — the backend creates the transaction as `PENDING`, charges
   through the provider and settles the transaction, delivery and stock.
5. **Back to the product page** with the stock updated.

Progress survives a page refresh (Redux state persisted in `localStorage`).
Card data is **never** persisted nor sent to this backend: it is tokenized
directly with the payment provider from the browser.

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, Vite, TypeScript, Redux Toolkit, react-i18next, CSS Modules (flexbox / grid) |
| Backend | Nest.js 11, TypeScript, Hexagonal Architecture (Ports & Adapters), Railway Oriented Programming |
| Database | PostgreSQL 17 with TypeORM (versioned migrations, seeded products) |
| Tests | Jest (frontend and backend) |
| Infrastructure | Frontend: AWS S3 + CloudFront. Backend + DB: Docker on a Hetzner Cloud server behind Nginx (HTTPS) |

## Repository structure

```
fastpay-checkout/
├── backend/            Nest.js API
│   └── src/
│       ├── modules/    One folder per bounded context
│       │   └── <module>/
│       │       ├── domain/          Entities, value objects, ports (interfaces)
│       │       ├── application/     Use cases (ROP pipelines)
│       │       └── infrastructure/  Adapters: HTTP controllers, persistence, external APIs
│       └── shared/     Result type, config, cross-cutting infrastructure
├── frontend/           React SPA
│   └── src/
│       ├── app/        Store and typed hooks
│       ├── features/   Redux slices and screens per feature
│       ├── i18n/       Translations (es / en)
│       └── shared/     Reusable components, formatting, persistence
└── docker-compose.yml  Local PostgreSQL
```

## Running locally

Requirements: Node.js 22+, Docker.

```bash
# 1. Database
docker compose up -d

# 2. Backend
cd backend
cp .env.example .env   # fill in the sandbox keys
npm install
npm run start:dev      # http://localhost:3001/api/v1 — Swagger at /api/docs

# 3. Frontend
cd ../frontend
cp .env.example .env
npm install
npm run dev            # http://localhost:5173
```

## API

_pending_ — Swagger UI is served at `/api/docs`. Public URL will be added after deployment.

## Data model

PostgreSQL schema, created by versioned TypeORM migrations
(`backend/src/shared/infrastructure/persistence/migrations`). Amounts are integers in cents.

### products

| Column | Type | Notes |
| --- | --- | --- |
| id | uuid PK | `gen_random_uuid()` |
| name_es / name_en | varchar(120) | Bilingual name |
| description_es / description_en | text | Bilingual description |
| price_in_cents | integer | `CHECK > 0` |
| currency | char(3) | `COP` |
| stock | integer | `CHECK >= 0` — the database itself prevents negative stock |
| image_key | varchar(80) | Optimized WebP set served by the frontend CDN (`<key>-400.webp`, `<key>-800.webp`) |
| position | smallint | Catalog order |
| created_at | timestamptz | |

The catalog is seeded by a migration with 4 tools (no endpoint creates products).

_pending_ — customers, transactions and deliveries.

## Tests and coverage

```bash
cd backend && npm run test:cov
cd frontend && npm run test:cov
```

_pending_ — coverage results will be added here.

## Security

- Card data is tokenized in the browser with the provider's public key (encrypted payload); the backend only receives a single-use token.
- Integrity signature and provider status checks run only on the backend with secret keys loaded from environment variables.
- Helmet security headers, strict CORS, request validation (whitelist) and rate limiting on the API.
- _pending_ — HTTPS and security headers on the deployed frontend and API.

## Deployment

_pending_

## Credits

Product images were generated with AI for this project (no brands or trademarks) and optimized to WebP at 400 px and 800 px.

## License

All rights reserved. See [LICENSE](./LICENSE).
