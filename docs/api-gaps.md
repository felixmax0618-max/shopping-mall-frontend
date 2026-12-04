# Remaining API integration checks

The supplied `docs/openapi.json` is retained for reference. It describes many operations but does not provide complete response schemas. The frontend has therefore been narrowed to the core endpoints known from the current Shoppex Nova backend implementation and payment work.

## Verify against the running Swagger page

Open `http://localhost:3000/docs` and confirm the following before end-to-end testing:

1. `GET /api/products` response envelope and exact product fields (`id`, `slug`, `name`, `price`, `stock`, `imageUrl`, category relation).
2. `GET /api/products/categories` is registered. If it is not, the storefront derives department labels from the product list.
3. `POST /api/auth/register` and `POST /api/auth/login` return `accessToken` (the current frontend sends only `email` and `password`).
4. `GET /api/cart` returns cart items with `productId`, `quantity` and preferably an embedded `product` object.
5. `POST /api/orders/checkout` returns an order identifier at `id`, `orderId`, or `order.id`.
6. `POST /api/payments` returns a payment identifier and provider handoff fields. Stripe should return `checkoutUrl`; PayPal should return an approval URL; NOWPayments should return an invoice URL and/or address/amount/currency/expiry fields.
7. `GET /api/payments/{id}` returns the payment's provider and status fields.
8. PayPal capture and NOWPayments refresh endpoints accept the authenticated payment owner and return updated status.
9. Admin customer endpoints are registered: list/search, detail, orders, profile update, status update and role update. Confirm ADMIN-only authorization and the `isActive` JWT/login checks.
10. Confirm `GET /api/orders/all` and `GET /api/products?limit=100&page=1` are accessible to ADMIN accounts in the running app.

## Features intentionally not claimed as complete

The source OpenAPI document includes profile/address, wishlist, comparison, reviews, discounts, content, newsletter, vendors, gift cards and rewards. These are not enabled in this storefront unless their controllers are confirmed as registered in the current `AppModule` and their response contracts are tested. Admin customer management is now connected to the newly added customer endpoints; it still requires end-to-end verification against the running API. This avoids shipping buttons that call missing endpoints.

The backend remains authoritative for validation, totals, stock reservation, idempotency, webhook signatures, payment reconciliation and refund state. The frontend cannot verify provider credentials or webhook correctness by itself.
