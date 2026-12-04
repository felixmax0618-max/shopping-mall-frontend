# Frontend/API requirement traceability

This table distinguishes implemented UI/API calls from backend features that still need confirmation. A route appearing in the supplied OpenAPI file is not, by itself, proof that the current running NestJS app exposes it.

| Area | Frontend status | Notes |
|---|---|---|
| Account registration/login | Connected | Sends only email/password; expects the backend access token |
| Product catalog | Connected | Reads products; search/filter/sort/pagination are client-side over the loaded result set |
| Product detail | Connected | Reads product by slug/id route value |
| Persistent cart | Connected | Requires JWT; add, quantity update and remove use cart endpoints |
| Checkout/order creation | Connected | Uses idempotency key; server calculates final totals |
| Stripe Checkout | Handoff implemented | Redirects to `checkoutUrl`; must be tested with current `WEB_ORIGIN` and Stripe webhook listener |
| PayPal Sandbox | Handoff/capture controls implemented | Approval URL and capture response shapes must be confirmed against the running API |
| NOWPayments USDT | Handoff/refresh controls implemented | Uses `CRYPTO_GATEWAY` and `usdttrc20`; Sandbox credentials and invoice response must be verified |
| Payment status | Connected | Reads `GET /payments/{id}`; no browser redirect is treated as payment proof |
| Customer order history | Connected | Reads `GET /orders/mine` |
| Admin customer directory | Connected in UI | Uses `/admin/customers` with search and page/limit parameters |
| Admin customer profile | Connected in UI | Reads `/admin/customers/{id}` and `/admin/customers/{id}/orders` |
| Admin account controls | Connected in UI | PATCH profile, active status and role; backend authorization and last-admin protections remain authoritative |
| Wishlist/profile editing/extended store features | Not presented as complete | Confirm actual module registration, guards and response schemas before adding working UI |
| Admin refunds | Existing UI retained | Requires end-to-end verification of provider refund state and idempotency behavior |

Do not mark provider flows complete until tested against the local API, the matching sandbox account and the corresponding webhook/status verification path.
