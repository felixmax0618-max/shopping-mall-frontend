# Shoppex Nova frontend update notes

## Included in this revision

- Preserved the existing storefront, product browsing/detail, account registration/login, cart, checkout, Stripe/PayPal/NOWPayments handoff, payment-status lookup, and customer order-history flows.
- Reworked the visual layer across the storefront and administration workspace with an ivory/forest-green/brass palette, refined typography, clearer spacing, responsive layouts, and updated hover/focus states.
- Connected the Admin customer directory to the backend search and page/limit parameters.
- Added customer profile detail and recent-order views.
- Added customer profile update, activate/suspend, and CUSTOMER/ADMIN role controls using the newly implemented backend routes.
- Kept customer deletion out of the UI to preserve order and payment history.
- Aligned the dashboard KPI mapping with the current `/admin/overview` response (`products`, `customers`, `orders`, `payments`, `revenue`, `latest`).
- Updated the Admin list requests to use `/orders/all` and `/products` rather than the older `/orders/admin/all` and `/products/admin/all` assumptions.

## Verification status

- TypeScript/TSX syntax transpilation: passed for `Admin.tsx`, `App.tsx`, and `api.ts`.
- Full `npm run build` and `npm test`: not run in this packaging environment because npm dependency installation did not complete. Run both locally after `npm install --workspaces=false`.
- API end-to-end verification: still required against the user's running NestJS server and Swagger. In particular, confirm the `GET /orders/all`, `GET /products`, and new Admin customer routes are registered and accept the documented request fields.

## Local run

1. Extract this ZIP into a separate frontend folder.
2. Copy `.env.example` to `.env.local` (or create `.env.local`) and keep `VITE_API_BASE_URL=http://localhost:3000/api`.
3. Confirm the backend `.env` CORS allowlist includes `http://localhost:5173`.
4. In the frontend folder, run `npm install --workspaces=false`, then `npm run build`, `npm test`, and `npm run dev`.
5. Open `http://localhost:5173`; sign in with an account whose database role is `ADMIN`, then open `/admin`.

Use sandbox/testnet payments only. The backend remains authoritative for authentication, authorization, order totals, payment status, webhook reconciliation and refunds.
