# Common Goods

A portfolio-ready, full-stack demo storefront for thoughtful everyday goods. It combines a responsive React and TypeScript shopping experience with a Python FastAPI API and a persistent SQLite catalog and demo-order database.

> **Checkout is a simulation.** The app stores an order and calculates its price on the server, but it does not collect card details or process payments.

## What it demonstrates

- Responsive storefront with accessible navigation, product search, category filters, favorites, and persistent cart state
- Interactive hanging-bulb light/dark switch that remembers the shopper's theme
- Typed React components and product/order models, with loading, empty, and error states
- FastAPI endpoints with generated OpenAPI docs at `/docs`
- SQLite schema for products, orders, and order items; product seed data is applied on API startup
- Server-side price calculation, field validation, bounded quantities, and atomic order writes
- Focused API tests for catalog behavior, filters, order persistence, validation, and quantity limits
- Reduced-motion support, keyboard-operable controls, semantic landmarks, and image alt text

## Requirements

- Python 3.11 or newer
- Node.js 20.19+ or 22.12+ (required by Vite 6)
- npm

## Run locally

Open two terminals from this project directory.

### 1. Start the API

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python -m uvicorn backend.app.main:app --reload
```

The API is at `http://localhost:8000`. Interactive API documentation is at `http://localhost:8000/docs`. On first startup, SQLite creates `store.db` and seeds the catalog.

### 2. Start the storefront

```bash
npm install
npm run dev
```

Open the Vite URL printed in the terminal (normally `http://localhost:5173`). The app uses that origin in the API's default CORS allowlist.

To point the frontend at another API URL, create `.env.local` with:

```dotenv
VITE_API_URL=http://localhost:8000
```

To use a different SQLite file or allow additional frontend origins, set `COMMON_GOODS_DB` or `COMMON_GOODS_ORIGINS` before starting the API. Separate multiple origins with commas.

## Checks

```bash
# From the project root, with the Python dependencies installed
python -m unittest backend.tests.test_api -v

# From the project root, with npm dependencies installed
npm run typecheck
npm run build
```

## API overview

| Method | Route | Purpose |
|---|---|---|
| `GET` | `/api/health` | Health check |
| `GET` | `/api/products` | Product catalog; optional `category`, `search`, and `featured` filters |
| `POST` | `/api/orders` | Validate shopper details, calculate a server-priced subtotal, and save a demo order |
| `GET` | `/api/orders/{order_id}` | Retrieve a saved demo order |

Example order request:

```json
{
  "customer_name": "Alex Example",
  "customer_email": "alex@example.com",
  "shipping_address": "10 Example Street, Sample City",
  "items": [
    { "product_id": "mug-sunday", "quantity": 2 }
  ]
}
```

The browser sends product IDs and quantities only. It never supplies a trusted price or subtotal. The API reads current catalog prices from SQLite before storing the order.

## Project layout

```text
common-goods/
├── backend/
│   ├── app/main.py          # FastAPI app, SQLite schema, routes, and validation
│   └── tests/test_api.py    # Isolated API tests using temporary SQLite databases
├── src/
│   ├── App.tsx              # Storefront, cart, theme, and demo checkout
│   ├── main.tsx             # React entry point
│   ├── styles.css           # Responsive design system and motion
│   └── types.ts             # Shared frontend data contracts
├── index.html
├── package.json
└── requirements.txt
```

## Portfolio / CV description

**Common Goods — Full-stack storefront** · React, TypeScript, FastAPI, SQLite  
Built a responsive commerce demo with product discovery, a persistent cart, accessible theme switching, and a validated checkout flow. Designed REST endpoints and a relational SQLite schema; computed order totals from server-side catalog data and added automated API tests.

## Production next steps

This is a demo foundation, not a production payment service. Before handling real customers, add authentication and authorization for order access, CSRF/rate-limit protections as appropriate to the deployment, a real payment provider using its hosted/tokenized checkout, inventory and shipping integrations, privacy/retention policies, production database migrations/backups, monitoring, and deployment secrets/configuration.

Product photography is loaded from Unsplash and web fonts from Google Fonts, so the demo needs an internet connection for those assets. Replace these with licensed/local assets before public commercial use.
