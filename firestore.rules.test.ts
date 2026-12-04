/**
 * NEGM STORE — Payload-First Security TDD (Dirty Dozen Adversarial Suite)
 * Run with Firebase Emulator Suite (`@firebase/rules-unit-testing`) when testing locally.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

export const DIRTY_DOZEN_PAYLOADS = [
  {
    name: '01. Unverified Admin Email Spoof',
    auth: { uid: 'spoof_uid', email: 'tiknegm@gmail.com', email_verified: false },
    path: '/apps/fake-app',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '02. Self-Promotion to Admin',
    auth: { uid: 'attacker_1', email: 'attacker@example.com', email_verified: true },
    path: '/admins/attacker_1',
    operation: 'create',
    payload: { uid: 'attacker_1', email: 'attacker@example.com', addedBy: 'attacker_1' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '03. Shadow Field Injection on User Profile',
    auth: { uid: 'user_1', email: 'user1@example.com', email_verified: true },
    path: '/users/user_1',
    operation: 'create',
    payload: { uid: 'user_1', displayName: 'User', favorites: [], followedCategories: [], role: 'owner' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '04. Draft Leakage via Unfiltered List Query',
    auth: null,
    path: '/apps',
    operation: 'list_all_without_status_published',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '05. Direct Counter Inflation (downloadsCount)',
    auth: { uid: 'user_1', email: 'user1@example.com', email_verified: true },
    path: '/apps/pubg-mobile',
    operation: 'update',
    payload: { downloadsCount: 999999 },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '06. Duplicate Like / Multi-Increment',
    auth: { uid: 'user_1', email: 'user1@example.com', email_verified: true },
    path: '/apps/pubg-mobile',
    operation: 'update_likes_plus_5',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '07. Out-of-Range Rating Poisoning',
    auth: { uid: 'user_1', email: 'user1@example.com', email_verified: true },
    path: '/apps/pubg-mobile/ratings/user_1',
    operation: 'create',
    payload: { appId: 'pubg-mobile', uid: 'user_1', stars: 99 },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '08. Comment Author Spoofing',
    auth: { uid: 'user_1', email: 'user1@example.com', email_verified: true },
    path: '/apps/pubg-mobile/comments/c1',
    operation: 'create',
    payload: { appId: 'pubg-mobile', uid: 'victim_uid', authorName: 'Victim', text: 'Fake', status: 'visible', reported: false },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '09. Unauthorized Owner Reply Injection',
    auth: { uid: 'user_1', email: 'user1@example.com', email_verified: true },
    path: '/apps/pubg-mobile/comments/c1',
    operation: 'update',
    payload: { ownerReply: 'Verified Safe by Owner' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '10. PII Cross-User Read',
    auth: { uid: 'user_1', email: 'user1@example.com', email_verified: true },
    path: '/users/user_2/private/info',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '11. Oversized Path ID Poisoning',
    auth: { uid: 'tiknegm_uid', email: 'tiknegm@gmail.com', email_verified: true },
    path: `/apps/${'a'.repeat(250)}`,
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '12. Timestamp Backdating',
    auth: { uid: 'user_1', email: 'user1@example.com', email_verified: true },
    path: '/apps/pubg-mobile/comments/c2',
    operation: 'create',
    payload: { createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
];

describe('NEGM STORE Security Rules Specification', () => {
  it('defines all 12 adversarial payloads', () => {
    assert.equal(DIRTY_DOZEN_PAYLOADS.length, 12);
  });
});
