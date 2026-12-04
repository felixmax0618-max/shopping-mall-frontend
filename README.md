# Shoppex Nova Storefront — Backend-connected Frontend

A React + TypeScript + Vite storefront prepared to run against the existing Shoppex Nova NestJS API. This folder contains frontend code only. It does not create, migrate, seed, or modify the backend database.

## Start with one command

Keep the NestJS backend and PostgreSQL database running. In this frontend folder, run only:

```powershell
npm run dev
```

On the first run, the `predev` script automatically installs the frontend packages if they are missing. Later runs start Vite directly. No manual `.env.local` file is required: the frontend defaults to `http://localhost:3000/api`. Open `http://localhost:5173`.

The backend must allow `http://localhost:5173` in its `WEB_ORIGIN` CORS setting. This frontend runs independently and does not start, stop, or modify the backend or database.

## API integration implemented in this frontend

| Feature | API route | Frontend behavior |
|---|---|---|
| Product catalog | `GET /products?limit=100&page=1` | Live product list, search, category filter, stock filter, sorting and pagination |
| Categories | `GET /products/categories` | Optional category labels; falls back to categories found in live products |
| Product detail | `GET /products/{slug}` | Live product details |
| Register / login | `POST /auth/register`, `POST /auth/login` | Sends only the backend `email` and `password` fields; stores `accessToken` |
| Cart | `GET /cart`, `POST /cart/items`, `PATCH /cart/items/{productId}`, `DELETE /cart/items/{productId}` | Authenticated cart read and updates |
| Checkout | `POST /orders/checkout` | Sends email and shipping address; uses an idempotency key |
| Payment creation | `POST /payments` | Uses `STRIPE`, `PAYPAL`, or `CRYPTO_GATEWAY` |
| Payment lookup | `GET /payments/{id}` | Reads the backend payment status |
| PayPal capture | `POST /payments/{id}/paypal/capture` | User-triggered capture after PayPal approval |
| NOWPayments refresh | `POST /payments/{id}/crypto/refresh` | Requests a provider status refresh for the USDT invoice |
| Customer order history | `GET /orders/mine` | Displays orders and backend payment/fulfillment statuses |

### Payment provider mapping

- Stripe: `provider: "STRIPE"`; the frontend redirects to the backend-returned `checkoutUrl`.
- PayPal Sandbox: `provider: "PAYPAL"`; the frontend opens the backend-returned approval URL. After approval, the payment can be captured through the backend capture endpoint.
- NOWPayments Sandbox: `provider: "CRYPTO_GATEWAY"`; the frontend requests `asset: "usdttrc20"` and uses the returned invoice URL or payment instructions.

Apple Pay and Google Pay are not shown as independent providers. They may only be available inside Stripe Checkout if the Stripe account, browser, device and payment-method configuration support them. The frontend does not invent separate provider identifiers.

## Important backend boundaries

- The backend is authoritative for order totals, shipping, tax, inventory, payment status and fulfillment status. The frontend does not calculate or mark an order as paid.
- A successful browser redirect is not proof of payment. The frontend reads payment state from `GET /payments/{id}`.
- No demo products, fake ratings, fake admin totals, or mock payment success states are used as live data.
- Wishlist, profile editing, manufacturer management, admin write workflows, refunds, customer order cancellation, and other extension screens are not presented as working features here because their runtime availability and response contracts have not been confirmed against the current NestJS app.
- The supplied `docs/openapi.json` is retained as the source API document. Its response schemas are incomplete; see `docs/api-gaps.md`.

## Build and tests

```bash
npm install
npm test
npm run build
```

A successful build/test against the user's local machine still needs to be run after dependencies are installed. Browser-to-backend connectivity, CORS, credentials and payment-provider handoff must also be tested against the running local backend and sandbox accounts.

## Admin control center

The `/admin` route now includes a role-verified administration area. It calls `GET /auth/me` and only renders the console when the returned account role is `ADMIN`.

| Admin area | Backend routes used | Actions |
|---|---|---|
| Overview | `GET /admin/overview` | Live store summary and latest orders returned by the backend |
| Orders | `GET /orders/all`, `PATCH /orders/{id}/fulfillment` | Search orders and update fulfillment status |
| Products | `GET /products`, `POST /products`, `PUT /products/{id}`, `DELETE /products/{id}` | Load, create, edit and delete catalog products |
| Customers | `GET /admin/customers`, `GET /admin/customers/{id}`, `GET /admin/customers/{id}/orders` | Search and page through customers, inspect profile and recent orders |
| Customer controls | `PATCH /admin/customers/{id}`, `PATCH /admin/customers/{id}/status`, `PATCH /admin/customers/{id}/role` | Update profile, activate/suspend accounts, change CUSTOMER/ADMIN role |
| Payments & refunds | `GET /admin/payments`, `POST /payments/{id}/refunds` | Inspect payment attempts and submit full/partial refund requests |
| Notifications | `GET /admin/notifications` | Inspect notifications captured by the backend |

The customer console uses the new backend customer-management endpoints for profile editing, account activation/suspension, role changes and customer order history. It does not expose hard-delete because order/payment history must be retained. The admin interface does not invent analytics or payment outcomes. If an endpoint is not registered or the current ADMIN role cannot access it, the API error is shown in the console. Refunds are sent to the backend with an idempotency key; provider and webhook reconciliation remain backend responsibilities. Use sandbox/test transactions only.

To open it, sign in at `/account` using an account whose database role is `ADMIN`, then visit `http://localhost:5173/admin`. A customer account is not granted admin access by the frontend.
