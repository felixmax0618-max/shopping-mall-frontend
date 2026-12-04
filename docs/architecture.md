# Frontend integration architecture

The storefront is a React/Vite application that calls the existing Shoppex Nova NestJS REST API. The API base URL is configured through `VITE_API_BASE_URL` and defaults to `http://localhost:3000/api` for the local development setup.

`src/api.ts` centralizes the API base URL, bearer-token handling, JSON requests, error normalization, product normalization and list-envelope handling. `src/App.tsx` implements live catalog discovery, product detail, authenticated cart operations, registration/login, checkout, provider handoff, payment status lookup and customer order history.

## Trust boundaries

- The backend owns inventory, shipping, tax, order totals, payment state and fulfillment state.
- The frontend sends the order and payment creation requests; it does not infer payment success from a redirect.
- Stripe uses the backend-created hosted Checkout URL.
- PayPal uses the backend-provided approval URL and backend capture endpoint.
- NOWPayments uses the backend `CRYPTO_GATEWAY` provider identifier and the `usdttrc20` asset.
- The frontend only displays data returned by the API. It does not fabricate product ratings, admin metrics, order totals or payment success.

The browser must be able to reach `http://localhost:3000`, and backend CORS must allow the frontend origin `http://localhost:5173`.
