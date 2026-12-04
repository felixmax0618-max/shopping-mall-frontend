# Admin frontend integration

- Admin entry: `/admin`
- Access check: authenticated `GET /api/auth/me`; UI requires `user.role === "ADMIN"`. Backend JWT and role checks remain authoritative.
- Dashboard: `GET /api/admin/overview` (uses the backend's `products`, `customers`, `orders`, `payments`, `revenue` and `latest` fields).
- Orders: `GET /api/orders/all`; `PATCH /api/orders/{id}/fulfillment` with `{ "status": "PROCESSING|SHIPPED|DELIVERED|CANCELLED" }`. Confirm accepted fulfillment enum values in the current Swagger schema.
- Products: `GET /api/products`, `POST /api/products`, `PUT /api/products/{id}`, `DELETE /api/products/{id}`. Product write payloads must match the current DTOs.
- Customer directory: `GET /api/admin/customers?search=&page=1&limit=20`.
- Customer detail: `GET /api/admin/customers/{id}`.
- Customer order history: `GET /api/admin/customers/{id}/orders?page=1&limit=10`.
- Update customer profile: `PATCH /api/admin/customers/{id}` with optional `email`, `firstName`, `lastName`.
- Activate/suspend: `PATCH /api/admin/customers/{id}/status` with `{ "isActive": true|false }`.
- Change role: `PATCH /api/admin/customers/{id}/role` with `{ "role": "CUSTOMER"|"ADMIN" }`.
- Payments/refunds: `GET /api/admin/payments`, `POST /api/payments/{id}/refunds` with `{ "amount": number, "reason": string }` and `Idempotency-Key` header.
- Notifications: `GET /api/admin/notifications`.

The frontend does not hard-delete customer accounts. The backend is expected to prevent self-demotion and protect the last active administrator. Suspended accounts should be rejected by both login and JWT validation. Hiding a control in the browser is not a security boundary; authorization must remain enforced by NestJS.

Use sandbox/test transactions only. Verify each route and request body in the currently running Swagger page before end-to-end testing.
