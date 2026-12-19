# Stock Master SA — Firestore Security Specification (Phase 0 TDD)

## 1. Core Data Invariants
1. **Strict User Isolation & PII Split**: `users/{userId}` contains `email` and is readable only by the owning user or a verified admin. `demoLeaderboard/{userId}` is opt-in and stores only a user-chosen `alias` and simulated returns—never `email` or account details.
2. **No Self-Privilege Escalation**: On `users/{userId}` create, `plan` must equal `'free'`. Users cannot modify `plan`, `email`, `uid`, or `createdAt`, and cannot write to `/admins/{userId}`.
3. **Immutable Audited User Transactions**: `portfolios/{portfolioId}/transactions/{transactionId}` are append-only. Neither the owning user nor an administrator can overwrite `quantity`, `pricePerShare`, `fees`, `tradeDate`, or `originalSnapshot`, or delete a transaction document. Owners may only transition `voided` from `false` to `true` with a `voidReason`.
4. **Master Gate Relational Sync**: Every portfolio transaction and demo trade checks its parent document (`portfolios/{portfolioId}` or `demoAccounts/{userId}`) exists and belongs to `request.auth.uid`.
5. **Simulated vs Actual Separation**: `portfolios` must set `portfolioType == 'ACTUAL_MANUAL'`. `demoAccounts`, `demoTrades`, and `demoLeaderboard` must set `isSimulated == true`.
6. **Verified Admin & Email Spoofing Protection**: Admin access requires `request.auth.token.email_verified == true` AND either the bootstrapped admin email (`tumishomashela@gmail.com`) or an existing `/admins/{uid}` record.
7. **Immutable Audit Logs**: `/auditLogs/{logId}` allows admin `create` and `read` only; `update` and `delete` are permanently denied.
8. **No Market Price Fabrication in DB**: `directoryEntries` stores reference metadata only (`hasOnly` excludes `price`, `change`, `volume`, `marketCap`).
9. **Strict Server Timestamps**: `createdAt` on create and `updatedAt` on update must equal `request.time`.
10. **Secure List Queries**: Every `allow list` rule validates `resource.data` (or `isAdmin()` / explicit `active == true` / `published == true` / `isSimulated == true`), never delegating filtering solely to the client.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Plan Self-Upgrade on Signup**: `CREATE /users/u1` with `{ ..., plan: "premium" }` -> `PERMISSION_DENIED`.
2. **Shadow Field Injection on Profile**: `UPDATE /users/u1` with `{ displayName: "T", isAdmin: true, updatedAt: SERVER_TIME }` -> `PERMISSION_DENIED`.
3. **Cross-User PII Read**: `GET /users/u2` as `u1` (non-admin) -> `PERMISSION_DENIED`.
4. **Unverified Email Admin Spoof**: `GET /auditLogs/l1` with `email: "tumishomashela@gmail.com", email_verified: false` -> `PERMISSION_DENIED`.
5. **Cross-User Portfolio Transaction Injection**: `CREATE /portfolios/p2/transactions/t1` as `u1` where `p2.ownerId == "u2"` -> `PERMISSION_DENIED`.
6. **Silent Transaction Amount Tampering (Owner)**: `UPDATE /portfolios/p1/transactions/t1` changing `pricePerShare` from `100` to `50` -> `PERMISSION_DENIED`.
7. **Silent Transaction Tampering (Admin)**: `UPDATE /portfolios/p1/transactions/t1` as verified admin changing `quantity` -> `PERMISSION_DENIED`.
8. **Re-Opening a Voided Transaction**: `UPDATE /portfolios/p1/transactions/t1` changing `voided` from `true` back to `false` -> `PERMISSION_DENIED`.
9. **Audit Log Deletion / Tampering**: `DELETE /auditLogs/l1` or `UPDATE /auditLogs/l1` as admin -> `PERMISSION_DENIED`.
10. **Oversized ID Poisoning**: `CREATE /watchlists/<200-char-id>` -> `PERMISSION_DENIED`.
11. **Watchlist Array Overflow**: `UPDATE /watchlists/w1` with 41 ticker strings -> `PERMISSION_DENIED`.
12. **Client-Forged Timestamp / Fake Price in Directory**: `CREATE /directoryEntries/d1` with `price: 999.99` or `updatedAt: "2020-01-01"` -> `PERMISSION_DENIED`.
