# Frontend audit and repair report

## Findings in the uploaded frontend

1. The API default pointed to a fixed LAN IP (`192.168.0.131`) rather than the local NestJS API (`localhost:3000`).
2. Registration submitted `firstName` and `lastName` although the current backend `CredentialsDto` accepts email/password only and the API uses strict validation. This could produce a 400 validation error.
3. The crypto payment request used `NOWPAYMENTS` as the provider and sent `USDT` / `POLYGON`. The current backend provider identifier is `CRYPTO_GATEWAY`; the NOWPayments USDT asset is `usdttrc20`.
4. The original checkout created a payment but navigated to an internal pending page without redirecting to the returned Stripe Checkout URL, PayPal approval URL or NOWPayments invoice URL.
5. Product, category and manufacturer requests were grouped in one `Promise.all`. A failure from an optional endpoint could prevent an otherwise successful product catalog from rendering.
6. The original cart/checkout display invented shipping and tax estimates instead of clearly deferring the final total to the backend.
7. Demo product data, fabricated review counts, demo admin totals and several inactive/placeholder controls could be mistaken for live backend data or working features.
8. The source OpenAPI document contains more extension routes than can be confirmed from the currently registered backend modules. Calling unconfirmed endpoints risks 404 responses.

## Changes made

- Changed the API default to `http://localhost:3000/api` and improved request/error handling.
- Aligned registration payload to email/password.
- Aligned payment identifiers to `STRIPE`, `PAYPAL`, and `CRYPTO_GATEWAY`; NOWPayments USDT uses `usdttrc20`.
- Added provider handoff redirect handling and backend payment status lookup/refresh controls.
- Made category loading optional and derived categories from live products when needed.
- Removed fake product fixtures, fake ratings, fake admin totals and unverified wishlist controls.
- Removed unverified admin and extension screens rather than presenting them as complete.
- Changed checkout/cart totals to explicitly state that final shipping, tax and total are calculated by the backend.
- Updated Shoppex Nova branding, responsive styling, focus states and empty/error states.
- Added focused unit tests for product normalization, list envelopes and USD formatting.

## Verification status

- TypeScript/TSX syntax transpilation: passed for the edited source files.
- CSS brace balance: passed.
- Full `npm run build` and `npm test`: not verified in this environment because dependency installation did not complete (network/package retrieval timed out).
- Live API/browser/CORS/provider tests: not performed here; they must be run against the user's local NestJS API and sandbox provider accounts.
