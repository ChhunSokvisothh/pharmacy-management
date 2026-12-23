# Architecture

## Approach

Use a modular monolith. Keep business domains separated inside one Django application and one PostgreSQL database. Do not introduce microservices.

## Runtime

- React/Vite frontend served as a static web application.
- Django REST Framework API under /api/v1/.
- PostgreSQL is the authoritative store for inventory and transactions.
- Browser caching is for presentation and read performance only. Checkout must always validate current prices and stock on the server.

## Core domains

Accounts, businesses, products, inventory, purchasing, sales, expenses, reports, documents, imports, and settings.

## Data integrity

Use Decimal/Numeric values for all money and quantities. Checkout must be atomic, lock affected stock rows, reject overselling, and use an idempotency key to prevent duplicate sales on retries. Completed sales are reversed through void/refund records rather than deleted.

Expiry-tracked stock is held in expiry-specific quantity records and consumed FEFO. Product aggregate stock must reconcile with those balances.

## Localization and currency

Timezone: Asia/Phnom_Penh. Support English and Khmer. Store USD/KHR prices as decimal values and preserve the exchange-rate snapshot on each transaction.

## Performance

Paginate API collections, index common search/filter fields, cache product catalogue reads with mutation invalidation, and cache reports by date range with invalidation after transactions. Measure API duration and query counts before tuning.
