# PAYPILOT Security Specification & Threat Model

## 1. Data Invariants
1. **Workspace Isolation**: Every `business`, `customer`, `invoice`, `payment`, `reminder`, `subscription`, and `auditEvent` document belongs to a single verified `ownerId` matching `request.auth.uid`. Cross-tenant reads or writes are impossible.
2. **Verified Identity**: Write operations require `request.auth != null && request.auth.token.email_verified == true`.
3. **Referential Ownership**: Customers, invoices, payments, and reminders reference a `businessId` whose `businesses/{businessId}` document exists and has `ownerId == request.auth.uid`.
4. **Financial Integrity**: Invoice totals (`subtotal`, `taxAmount`, `total`, `balanceDue`) cannot be negative; payment `amount` must be strictly `> 0`.
5. **No Self-Elevated Privileges**: Users cannot write to `admins/{uid}`, `subscriptionConfig/*`, or mark a paid subscription (`solo`, `business`) as `active` via client writes. Only the verified owner admin (`caithrocky1@gmail.com` or an existing `/admins/{uid}` entry) can manage plans, announcements, support inbox, or activate paid subscriptions.
6. **PII Isolation on Share Links**: Publicly shareable invoice links use `sharedInvoices/{shareToken}` with `allow list: if false` and exclude customer PII (`email`, `phone`, `address`). Opening a share link never alters invoice payment status.
7. **Temporal & Structural Integrity**: `createdAt` and `updatedAt` are enforced via `request.time`. All strings enforce explicit `.size()` bounds, IDs match `^[a-zA-Z0-9_\-]+$`, and `affectedKeys().hasOnly(...)` guards all updates.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Cross-Tenant Customer Read**: User B attempts `getDoc` or `getDocs` on `customers` where `ownerId == User A` -> `PERMISSION_DENIED`.
2. **Owner Spoofing on Create**: User B sends `{ ownerId: "user_a_uid", ... }` when creating an invoice -> `PERMISSION_DENIED`.
3. **Ghost Field Shadow Write**: User A updates a customer with an extra unexpected key `{ isAdmin: true }` -> `PERMISSION_DENIED`.
4. **Admin Escalation**: User B attempts to create `/admins/{user_b_uid}` -> `PERMISSION_DENIED`.
5. **Self-Activated Paid Subscription**: User A writes `/subscriptions/{id}` with `{ planId: "business", status: "active" }` -> `PERMISSION_DENIED`.
6. **Negative Payment Injection**: User A attempts to record a payment with `amount: -500` -> `PERMISSION_DENIED`.
7. **ID Poisoning**: User A writes to `/customers/<2000-char-junk-id>` -> `PERMISSION_DENIED`.
8. **Blanket List Scraping**: User B runs `getDocs(collection(db, 'invoices'))` without `where('ownerId', '==', userB.uid)` -> `PERMISSION_DENIED`.
9. **Public Share List Enumeration**: Unauthenticated visitor queries `collection(db, 'sharedInvoices')` -> `PERMISSION_DENIED`.
10. **Immutable Field Tampering**: User A updates an invoice trying to change `ownerId` or `createdAt` -> `PERMISSION_DENIED`.
11. **Timestamp Forgery**: User A creates a payment with backdated `createdAt` not equal to `request.time` -> `PERMISSION_DENIED`.
12. **Terminal Status Bypass / Unverified Email**: Unverified auth token attempts to write a business profile or modify `subscriptionConfig/plans` -> `PERMISSION_DENIED`.
