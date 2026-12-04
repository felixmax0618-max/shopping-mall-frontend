# Payment integration boundary

The payment lifecycle is owned by the existing Shoppex Nova API.

1. The customer signs in and adds products through the authenticated cart API.
2. The frontend creates an order using `POST /orders/checkout` and an idempotency key.
3. The frontend creates a payment using `POST /payments` and an idempotency key.
4. The provider handoff is taken from the backend response. Stripe uses `checkoutUrl`; PayPal uses its approval URL; NOWPayments uses its invoice URL or returned payment instructions.
5. The frontend reads payment state from `GET /payments/{id}`. NOWPayments can be refreshed with `POST /payments/{id}/crypto/refresh`; PayPal capture uses `POST /payments/{id}/paypal/capture` after approval.
6. The backend's verified webhook/provider result is the authority for whether an order is paid.

Supported backend provider identifiers in the current Shoppex Nova implementation are `STRIPE`, `PAYPAL`, `CRYPTO_GATEWAY`, `EVM_TESTNET`, and `SIMULATED`. This storefront exposes Stripe, PayPal Sandbox and NOWPayments Sandbox (`CRYPTO_GATEWAY`) only. It does not send `NOWPAYMENTS` as a provider identifier and does not pass unsupported network aliases for USDT.

Never use real funds or production credentials for this test storefront.
