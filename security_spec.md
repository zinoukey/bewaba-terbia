# Security Specification — Bewaba Tarbia (بوابة التربية)

## 1. Data Invariants
1. **Deny-by-Default Global Gate**: No path in Firestore is readable or writable unless explicitly permitted.
2. **Admin-Only Private Data**: `orders`, `adminUsers`, `questionKeys`, and `contactMessages` contain PII, RBAC privileges, or protected answer keys and are strictly restricted to verified active administrators (`isAdmin()`).
3. **No Self-Promotion**: Public or authenticated non-admin users cannot write to `adminUsers` or assign themselves any role.
4. **Published Content Only for Public Reads**: Public visitors may only `get` or `list` records where `isPublished == true`, `isActive == true`, `active == true`, or `publicationStatus == 'published'`.
5. **Key-Protected Answer Separation**: `questions` stores only question text and options; `correctAnswerIndex` and `explanation` reside exclusively in `questionKeys`, accessible only to admins/server.
6. **Digital Asset Isolation**: `digitalAssets` public reads never expose `storagePath` for `paid_verified` assets in client downloads; private files are stored outside webroot and served via verified server entitlement checks.
7. **Strict Validation & Size Bounds**: Every write validates document ID (`isValidId`), required and allowed keys (`hasAll` + `hasOnly`), field types, string `.size()` bounds, and server timestamps (`request.time`).

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Product Creation**: Anonymous client attempts to create `/products/hack-1`.
2. **Self-Admin Escalation**: Authenticated non-admin user attempts to write `/adminUsers/{uid}` with `role: 'super_admin'`.
3. **Unverified Admin Email Spoof**: User token with `email == 'halimmz5@gmail.com'` but `email_verified == false` attempts admin write.
4. **Public Order Scraping**: Unauthenticated or non-admin user runs `list` on `/orders`.
5. **Public Order Forgery**: Unauthenticated client attempts direct Firestore write to `/orders/fake-order` with `totalAmount: 1`.
6. **Answer Key Leak**: Public visitor attempts `get` or `list` on `/questionKeys`.
7. **Unpublished Product Read**: Public visitor attempts `get` on `/products/draft-item` where `isPublished == false`.
8. **Shadow Field Injection on Product**: Admin or attacker injects extra ghost field `isOfficialMinistryVerified: true` onto `/products/p1`.
9. **ID Poisoning**: Write attempt with 300-character document ID containing invalid characters `/products/../../admin`.
10. **Denial-of-Wallet Payload**: Write attempt with 500KB string in `title` or 1000-element `gallery` array.
11. **Timestamp Forgery**: Write attempt setting `createdAt` to a past date instead of `request.time`.
12. **Contact Message Snooping**: Non-admin authenticated user attempts to read `/contactMessages`.
