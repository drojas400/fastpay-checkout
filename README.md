# FastPay Checkout

Mobile-first checkout to buy a product paying with a credit card through a
payment provider **sandbox** (no real money). Bilingual UI (Spanish / English).

| | URL |
| --- | --- |
| App (Hetzner, HTTPS) | https://fastpay.drojas400.com |
| App (AWS CloudFront + S3) | _pending AWS account verification for CloudFront — script ready, see [Deployment](#deployment)_ |
| API (Hetzner, HTTPS) | https://fastpay-api.drojas400.com/api/v1 |
| Swagger (OpenAPI) | https://fastpay-api.drojas400.com/api/docs |

## Business flow (5 steps)

1. **Product page** — tools with description, price and units in stock.
2. **Card & delivery** — "Pay with credit card" opens a modal: card number with
   VISA / Mastercard detection, Luhn, expiry and CVC validation, delivery data and
   the two mandatory acceptance contracts of the provider.
3. **Summary** — product amount + base fee + delivery fee, in a Material
   *backdrop* (the product stays on the back layer, the summary slides up).
4. **Final status** — the backend creates the transaction as `PENDING`, charges
   the card, and the screen polls until `APPROVED`, `DECLINED`, `VOIDED` or `ERROR`.
5. **Back to the product page** (automatically after 10 s) with the stock updated.

In English the prices also show a USD reference (`≈ US$111.45 · Charged in COP`)
using the official Colombian exchange rate (TRM). Charges are always in COP.

## Architecture

```
Browser ──HTTPS──► fastpay.drojas400.com (Nginx) ─┬─ /        → React SPA (static files)
                                                  └─ /api/*   → Nest.js API (Docker) ─► PostgreSQL (Docker, not exposed)

AWS alternative (pending account verification):
Browser ──HTTPS──► CloudFront ─┬─ /        → S3 (React SPA, private bucket)
                               └─ /api/*   → fastpay-api.drojas400.com (Nginx) → same API
Browser ──HTTPS──► payment provider (card tokenization only, encrypted JWE)
API     ──HTTPS──► payment provider (charge + status, private key, integrity signature)
```

| Layer | Technology |
| --- | --- |
| Frontend | React 19, Vite, TypeScript, Redux Toolkit (Flux), react-i18next, CSS Modules (flexbox / grid) |
| Backend | Nest.js 11, TypeScript, **Hexagonal Architecture (Ports & Adapters)**, **Railway Oriented Programming** |
| Database | PostgreSQL 17, TypeORM with versioned migrations (no `synchronize`) |
| Tests | Jest in both projects |
| Infrastructure | Docker + Nginx + Let's Encrypt on Hetzner Cloud (app, API, DB); AWS S3 + CloudFront script for the frontend |

### Hexagonal architecture

Each backend module has three layers. The domain and application layers never
import Nest HTTP, TypeORM or `fetch`: they depend on **ports** (interfaces), and
**adapters** in infrastructure implement them.

```
backend/src/modules/<module>/
├── domain/          Entities, value rules, domain errors, ports (interfaces)
├── application/     Use cases (ROP pipelines)
└── infrastructure/  Adapters: HTTP controllers, TypeORM repositories, payment provider client
```

Modules: `products`, `checkout`, `transactions`, `customers`, `deliveries`,
`payments` (provider port + HTTP adapter), `health`.

### Railway Oriented Programming

`backend/src/shared/domain/result.ts` defines `Result<T, E>` (`ok` / `err`) and
`bind`, `bindAsync`, `map`, `mapErr`, `match`, `tap`. Each use case is a pipeline
whose failure track carries typed domain errors (`OUT_OF_STOCK`,
`PRODUCT_NOT_FOUND`, …) that controllers translate to HTTP codes. Example:

```ts
const validQuantity = this.validateQuantity(command.quantity);
const product   = await bindAsync(validQuantity, () => this.loadProduct(command.productId));
const available = await bindAsync(product, (p) => Promise.resolve(this.checkStock(p, command.quantity)));
const pending   = await bindAsync(available, (p) => this.createPending(p, command));
return bindAsync(pending, (transaction) => this.charge(transaction, command).then(ok));
```

### Frontend (Flux / Redux)

`products` and `checkout` slices with async thunks. Progress (step, product,
quantity, delivery, transaction id, payment idempotency key, language) is
persisted in `localStorage` so a page refresh resumes where the customer was.
**Card data and card tokens are never stored**: the card lives only in the
modal's memory and is replaced by a token as soon as it is tokenized.

## Data model

PostgreSQL, created by migrations in
`backend/src/shared/infrastructure/persistence/migrations`. Amounts are integers
in cents (COP).

```
products 1 ──< transactions >── 1 customers
                    │ 1
                    └── 1 deliveries
```

### products
| Column | Type | Notes |
| --- | --- | --- |
| id | uuid PK | |
| name_es / name_en | varchar(120) | Bilingual |
| description_es / description_en | text | Bilingual |
| price_in_cents | integer | `CHECK > 0` |
| currency | char(3) | `COP` |
| stock | integer | `CHECK >= 0`: the database itself prevents overselling |
| image_key | varchar(80) | WebP set served by the CDN (`<key>-400.webp`, `<key>-800.webp`) |
| position | smallint | Catalog order |
| created_at | timestamptz | |

Seeded by a migration with 4 tools (there is no endpoint to create products).

### customers
| Column | Type | Notes |
| --- | --- | --- |
| id | uuid PK | |
| full_name | varchar(120) | |
| email | varchar(254) | `UNIQUE` (returning customers are matched by email) |
| phone | varchar(20) | Colombian mobile / landline |
| created_at / updated_at | timestamptz | |

### transactions
| Column | Type | Notes |
| --- | --- | --- |
| id | uuid PK | |
| reference | varchar(64) | `UNIQUE`, sent to the provider (`FP-<time>-<random>`) |
| idempotency_key | uuid | `UNIQUE`, generated by the browser per payment attempt |
| product_id / customer_id | uuid FK | |
| quantity | integer | `CHECK > 0` |
| unit_price_in_cents, product_amount_in_cents, base_fee_in_cents, delivery_fee_in_cents, total_in_cents | integer | Computed on the server |
| currency | char(3) | |
| status | varchar(12) | `PENDING`, `APPROVED`, `DECLINED`, `VOIDED`, `ERROR` (`CHECK`) |
| provider_transaction_id | varchar(64) | `UNIQUE`, id at the payment provider |
| status_message | varchar(255) | Provider / failure detail |
| client_ip | varchar(45) | Traceability and fraud analysis |
| created_at / updated_at / finalized_at | timestamptz | |

### deliveries
| Column | Type | Notes |
| --- | --- | --- |
| id | uuid PK | |
| transaction_id | uuid FK | `UNIQUE` (one delivery per transaction) |
| customer_id / product_id | uuid FK | |
| quantity | integer | |
| recipient_name, phone, address, city, region | varchar | |
| status | varchar(12) | `PENDING` → `ASSIGNED` (approved) or `CANCELLED` (`CHECK`) |
| created_at / updated_at | timestamptz | |

## API

Base path `/api/v1`. Full contract and examples in
[Swagger](https://fastpay-api.drojas400.com/api/docs). Errors always have the
shape `{ statusCode, code, message }`; the frontend translates `code`.

| Method | Path | Description |
| --- | --- | --- |
| GET | `/health` | Liveness |
| GET | `/products` | Catalog with stock |
| GET | `/products/:id` | One product (`404 PRODUCT_NOT_FOUND`) |
| GET | `/checkout/config` | Fees, provider acceptance contracts (single use, 1 h), card encryption key, USD reference rate |
| POST | `/transactions` | Header `Idempotency-Key` (UUID). Reserves stock, creates the `PENDING` transaction and delivery, charges the card. `409 OUT_OF_STOCK`, `422 INVALID_QUANTITY` |
| GET | `/transactions/:id` | Status; while `PENDING` it is synchronized with the provider |
| GET | `/transactions?idempotencyKey=` | Recovers a payment interrupted by a page reload |
| GET | `/customers/:id` | Customer with **masked** email and phone |
| GET | `/deliveries/:id` | Delivery status |

### Transaction lifecycle

1. Validate quantity → product exists → enough stock (domain rules).
2. **One database transaction**: conditional stock reservation
   (`UPDATE … SET stock = stock - :q WHERE stock >= :q`), customer upsert,
   `PENDING` transaction and `PENDING` delivery.
3. Charge the card with the provider (private key + integrity signature).
4. Settlement, **exactly once** (`UPDATE … WHERE status = 'PENDING'`):
   - `APPROVED` → delivery `ASSIGNED`.
   - `DECLINED` / `VOIDED` / `ERROR` → delivery `CANCELLED` and **stock released**.
5. Edge cases:
   - Provider rejects the request (4xx) → `ERROR`, stock released immediately.
   - Provider unreachable (network / 5xx) → stays `PENDING` (the charge may
     exist); if it is never confirmed within 15 minutes it becomes `ERROR`.
   - Same `Idempotency-Key` twice (double click, retry, reload) → the existing
     transaction is returned; never charged twice, even under concurrent requests.

## Security

- **Card data never reaches this API.** The browser encrypts the card as a JWE
  (RSA-OAEP-256 + A256GCM, native Web Crypto API) and tokenizes it directly with
  the provider; the API only receives a single-use token (`tok_…`). The request
  validator rejects anything that is not a token.
- Provider private key, integrity and events secrets only exist as environment
  variables on the server. The integrity signature is computed server side.
- Prices and totals are always computed by the backend; unknown fields (e.g. a
  client-side price) are rejected (`whitelist` + `forbidNonWhitelisted`).
- HTTPS everywhere. Headers: HSTS, Content-Security-Policy, `X-Frame-Options`,
  `X-Content-Type-Options`, `Referrer-Policy` (Helmet on the API, an Nginx
  snippet on the app — a CloudFront response headers policy on AWS — plus
  `Permissions-Policy`).
- Rate limiting (60 req/min per IP, 10 payments/min per IP), real client IP
  behind the reverse proxy (`TRUST_PROXY_HOPS`; Nginx overwrites `X-Forwarded-For`).
- PostgreSQL is not published outside Docker; the API listens on `127.0.0.1` only.
- On AWS: private S3 bucket readable only by the CloudFront distribution (Origin Access Control).
- Personal data is masked in `GET /customers/:id`.
- `npm audit --omit=dev`: **0 vulnerabilities** in both projects (remaining
  moderate advisories are in test-only tooling: `glob` / `minimatch` via Jest).

## Tests and coverage

Jest in both projects, with an 80 % global threshold enforced in the config.

```bash
cd backend && npm run test:cov
cd frontend && npm run test:cov
```

| Project | Tests | Statements | Branches | Functions | Lines |
| --- | --- | --- | --- | --- | --- |
| Backend | 129 | 99.58 % | 88.42 % | 97.76 % | 99.52 % |
| Frontend | 113 | 99.37 % | 98.05 % | 100 % | 100 % |

Also verified manually against the provider sandbox: approved card (stock −1,
delivery assigned), declined card (stock released, delivery cancelled), quantity
above stock (`409`), and a page reload in the middle of a payment (the result is
recovered and the card is charged once).

Responsive and cross-browser checks: iPhone SE (375 × 667, one column, no
horizontal overflow), tablet (768 × 1024, two columns) and desktop (1280 × 800,
four columns); full purchase flow verified on Chrome, Safari and Firefox
(Blink, WebKit and Gecko engines).

## Running locally

Requirements: Node.js 22+, Docker.

```bash
docker compose up -d                       # PostgreSQL

cd backend
cp .env.example .env                       # fill in the sandbox keys
npm install
npm run start:dev                          # http://localhost:3001/api/v1 — Swagger at /api/docs

cd ../frontend
cp .env.example .env
npm install
npm run dev                                # http://localhost:5173 (proxies /api to the backend)
```

Sandbox test cards: `4242 4242 4242 4242` (approved), `4111 1111 1111 1111`
(declined); any future expiry date and a 3-digit CVC.

## Deployment

- **API + database** (`deploy/docker-compose.prod.yml`, `deploy/nginx/`): Docker
  on a Hetzner Cloud server, Nginx reverse proxy with a Let's Encrypt certificate.
  Migrations run automatically when the API starts.
- **Frontend on Hetzner** (`deploy/hetzner/frontend.sh`, `deploy/nginx/fastpay-app.conf`):
  builds the SPA, generates the security headers snippet (CSP allows only this
  origin and the provider's tokenization host) and uploads it; Nginx serves the
  SPA and proxies `/api/` to the API on the same origin (no CORS). Hashed assets
  are cached 1 year, `index.html` is never cached.
- **Frontend on AWS** (`deploy/aws/frontend.sh`, pending CloudFront account
  verification): `setup` creates the private S3 bucket,
  the Origin Access Control, the security headers policy and the CloudFront
  distribution (`/api/*` routed to the API); `deploy` builds, uploads (hashed
  assets cached 1 year, `index.html` never cached) and invalidates the cache.
  Runs with a dedicated least-privilege IAM user.

## Design decisions

- **Stock is reserved when the payment starts** (not after approval) and released
  on failure, so two customers can never pay for the last unit.
- **Acceptance contracts are single use** at the provider: fresh ones are
  requested right before each payment; if the contracts changed, the customer is
  asked to accept them again.
- **Polling instead of webhooks** as the primary status mechanism: the sandbox
  account is shared, so its events URL cannot be configured for this app.
- **USD reference only in English**: Spanish-speaking customers (Colombia) see
  pesos only, keeping the UI clean.
- **Nest.js 11** (not 12) because the challenge requires Jest and Nest 12 ships
  Vitest by default.

## Use of AI

Built with an AI coding assistant (Claude) as recommended by the challenge, with
feature branches and pull requests per feature. Every change was reviewed, run
and tested locally and against the provider sandbox.

## Credits

Product images were generated with AI for this project (no brands or
trademarks) and optimized to WebP at 400 px and 800 px.

## License

All rights reserved. See [LICENSE](./LICENSE).
