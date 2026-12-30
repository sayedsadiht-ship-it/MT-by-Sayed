# Security Specification — My Money Tracker Cloud Sync

## 1. Data Invariants
1. A `/users/{userId}` document can only be read, created, or updated by the authenticated user whose `request.auth.uid == userId`.
2. Every write requires `request.auth != null` and `request.auth.token.email_verified == true`.
3. `ownerId` and `createdAt` are immutable after creation; `ownerId` must always equal `request.auth.uid`.
4. Profile photos stay strictly local on device (never uploaded as base64 blobs into Firestore).
5. `/users/{userId}/transactions/{transactionId}` requires its parent `/users/{userId}` document to exist (Master Gate).
6. Transactions are strictly append-only (`update` and `delete` denied).
7. Every `balance`, `income`, and `spent` value must be a non-negative number (`>= 0`).
8. Every `amount` must be strictly positive (`> 0`) and bounded (`<= 1000000000`).
9. `mode == 'expense'` requires a non-empty `category` within `1..60` characters.
10. `pinEnabled == true` requires non-empty hex `pinHash` (`64` chars SHA-256) and hex `pinSalt` (`16..64` chars).
11. All document IDs must match `^[a-zA-Z0-9_\-]+$` and be at most 128 characters.
12. All `update` actions on `/users/{userId}` use `affectedKeys().hasOnly(...)` and validate the full incoming entity via `isValidUserAccount(...)`.

## 2. "Dirty Dozen" Adversarial Payloads (All Must Be Denied)
1. **Cross-user read**: User B attempts `get /users/userA`.
2. **Cross-user list**: User B attempts `list /users/userA/transactions`.
3. **Identity spoofing**: User A creates `/users/userA` with `ownerId: "userB"`.
4. **Shadow field on create**: User A creates `/users/userA` with extra `isAdmin: true`.
5. **Shadow field on update**: User A updates `/users/userA` with extra `role: "admin"`.
6. **Immutable ownerId hijack**: User A updates `/users/userA` changing `ownerId` to `"userB"`.
7. **Client timestamp forgery**: User A creates transaction with hardcoded `createdAt` instead of `request.time`.
8. **Negative balance**: User A updates `/users/userA` with `balance: -500`.
9. **Zero/negative expense amount**: User A creates transaction with `amount: 0` or `amount: -100`.
10. **Expense without category**: User A creates transaction with `mode: "expense", category: ""`.
11. **Oversized note poisoning**: User A creates transaction with 2000-character `note`.
12. **Unverified email write**: User A with `email_verified: false` attempts to create `/users/userA`.
