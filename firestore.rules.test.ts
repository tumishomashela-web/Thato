/**
 * Stock Master SA — Firestore Security Rules Static & Emulator Spec (Phase 0 TDD)
 * Verifies the 12 adversarial "Dirty Dozen" payloads against firestore.rules.
 */

export interface AdversarialCase {
  id: number;
  name: string;
  actor: { uid: string; email?: string; email_verified?: boolean } | null;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
  enforcingGuard: string;
}

export const DIRTY_DOZEN_CASES: AdversarialCase[] = [
  {
    id: 1,
    name: 'Plan self-upgrade on signup',
    actor: { uid: 'user_1', email: 'u1@example.com', email_verified: true },
    operation: 'create',
    path: '/users/user_1',
    payload: { uid: 'user_1', plan: 'premium' },
    expected: 'PERMISSION_DENIED',
    enforcingGuard: "incoming().plan == 'free'",
  },
  {
    id: 2,
    name: 'Shadow field injection on user profile',
    actor: { uid: 'user_1', email: 'u1@example.com', email_verified: true },
    operation: 'update',
    path: '/users/user_1',
    payload: { displayName: 'Test', isAdmin: true },
    expected: 'PERMISSION_DENIED',
    enforcingGuard: 'isValidUserProfile().hasOnly(...) & affectedKeys().hasOnly(...)',
  },
  {
    id: 3,
    name: 'Cross-user PII read',
    actor: { uid: 'user_1', email: 'u1@example.com', email_verified: true },
    operation: 'get',
    path: '/users/user_2',
    expected: 'PERMISSION_DENIED',
    enforcingGuard: 'isOwner(userId) || isAdmin()',
  },
  {
    id: 4,
    name: 'Unverified email admin spoof',
    actor: { uid: 'attacker', email: 'tumishomashela@gmail.com', email_verified: false },
    operation: 'get',
    path: '/auditLogs/log_1',
    expected: 'PERMISSION_DENIED',
    enforcingGuard: 'request.auth.token.email_verified == true',
  },
  {
    id: 5,
    name: 'Cross-user portfolio transaction injection',
    actor: { uid: 'user_1', email: 'u1@example.com', email_verified: true },
    operation: 'create',
    path: '/portfolios/portfolio_of_user_2/transactions/tx_1',
    payload: { ownerId: 'user_1', portfolioId: 'portfolio_of_user_2' },
    expected: 'PERMISSION_DENIED',
    enforcingGuard: 'get(/portfolios/$(portfolioId)).data.ownerId == request.auth.uid',
  },
  {
    id: 6,
    name: 'Silent transaction price tampering by owner',
    actor: { uid: 'user_1', email: 'u1@example.com', email_verified: true },
    operation: 'update',
    path: '/portfolios/p1/transactions/tx_1',
    payload: { pricePerShare: 50 },
    expected: 'PERMISSION_DENIED',
    enforcingGuard: "affectedKeys().hasOnly(['voided', 'voidReason'])",
  },
  {
    id: 7,
    name: 'Silent transaction tampering by admin',
    actor: { uid: 'admin_1', email: 'tumishomashela@gmail.com', email_verified: true },
    operation: 'update',
    path: '/portfolios/p1/transactions/tx_1',
    payload: { quantity: 999 },
    expected: 'PERMISSION_DENIED',
    enforcingGuard: 'No isAdmin() override on portfolio transactions',
  },
  {
    id: 8,
    name: 'Re-opening a voided transaction',
    actor: { uid: 'user_1', email: 'u1@example.com', email_verified: true },
    operation: 'update',
    path: '/portfolios/p1/transactions/tx_voided',
    payload: { voided: false, voidReason: '' },
    expected: 'PERMISSION_DENIED',
    enforcingGuard: 'existing().voided == false && incoming().voided == true',
  },
  {
    id: 9,
    name: 'Audit log deletion by admin',
    actor: { uid: 'admin_1', email: 'tumishomashela@gmail.com', email_verified: true },
    operation: 'delete',
    path: '/auditLogs/log_1',
    expected: 'PERMISSION_DENIED',
    enforcingGuard: 'allow update: if false; allow delete: if false;',
  },
  {
    id: 10,
    name: 'Oversized document ID poisoning',
    actor: { uid: 'user_1', email: 'u1@example.com', email_verified: true },
    operation: 'create',
    path: `/watchlists/${'a'.repeat(200)}`,
    payload: { ownerId: 'user_1', name: 'Bad', tickers: [] },
    expected: 'PERMISSION_DENIED',
    enforcingGuard: 'isValidId(watchlistId) <= 128',
  },
  {
    id: 11,
    name: 'Watchlist array overflow',
    actor: { uid: 'user_1', email: 'u1@example.com', email_verified: true },
    operation: 'update',
    path: '/watchlists/w1',
    payload: { tickers: Array.from({ length: 41 }, (_, i) => `T${i}`) },
    expected: 'PERMISSION_DENIED',
    enforcingGuard: 'data.tickers.size() <= 40',
  },
  {
    id: 12,
    name: 'Injecting fabricated price into directoryEntries',
    actor: { uid: 'admin_1', email: 'tumishomashela@gmail.com', email_verified: true },
    operation: 'create',
    path: '/directoryEntries/NPN',
    payload: { ticker: 'NPN', price: 9999.99 },
    expected: 'PERMISSION_DENIED',
    enforcingGuard: 'isValidDirectoryEntry().hasOnly(...) excludes price fields',
  },
];
