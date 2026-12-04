# NEGM STORE — Security Specification & Payload-First TDD

## 1. Data Invariants
1. **Owner Privilege Isolation**: Only the bootstrapped verified owner (`tiknegm@gmail.com` with `email_verified == true`) or UIDs present in `/admins/{uid}` may create, update, or delete store catalog items (`apps`, `categories`, `tutorials`, `releases`, `settings`, `adminLogs`, `admins`).
2. **Draft Isolation**: Documents in `apps` and `tutorials` with `status == "draft"` are strictly unreadable (`get`/`list`) by non-owners.
3. **PII Isolation**: User email addresses reside exclusively in `/users/{userId}/private/info` and are readable only by the owning `userId` or `isAdmin()`.
4. **Anti-Tamper Counters**: Users cannot directly mutate `downloadsCount`, `likesCount`, `ratingSum`, `ratingCount`, or `star1..star5` arbitrarily. Every counter change requires an atomic batch operation synced with a deterministic `{userId}` sub-document (`likes/{uid}`, `ratings/{uid}`, `downloads/{uid}`) verified via `exists()`, `existsAfter()`, `get()`, and `getAfter()`.
5. **Comment Ownership & Moderation**: Users can create comments with `uid == request.auth.uid`, `reported == false`, `status == "visible"`, `ownerReply == ""`, edit/delete only their own comment text, or report another user's comment (`reported: true`). Only the Owner can set `ownerReply` or `status: "hidden"` or delete abusive comments.
6. **Temporal & Path Integrity**: All IDs match `^[a-zA-Z0-9_\-]+$`; all strings have strict `.size()` bounds; all `createdAt` / `updatedAt` timestamps equal `request.time`.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Unverified Admin Email Spoof**: User signs in with `tiknegm@gmail.com` where `email_verified == false` and attempts to create `/apps/fake-app`.
2. **Self-Promotion to Admin**: Regular authenticated user attempts `setDoc(/admins/{myUid}, { uid: myUid, email: "attacker@evil.com", addedBy: myUid, createdAt: serverTimestamp() })`.
3. **Shadow Field Injection on User Profile**: User creates `/users/{myUid}` with extra ghost field `isAdmin: true` or `role: "owner"`.
4. **Draft Leakage via List Query**: Non-owner executes `getDocs(collection(db, "apps"))` without `where("status", "==", "published")`.
5. **Direct Counter Inflation**: User sends `updateDoc(/apps/pubg-mobile, { downloadsCount: 999999 })` without an atomic `/downloads/{uid}` write.
6. **Duplicate Like / Multi-Increment**: User already has `/apps/pubg-mobile/likes/{uid}` and tries to increment `likesCount` by `+5` or create a second like.
7. **Out-of-Range Rating Poisoning**: User submits `/apps/pubg-mobile/ratings/{uid}` with `stars: 99` or mismatches `ratingSum` delta.
8. **Comment Author Spoofing**: User A creates `/apps/pubg-mobile/comments/c1` with `uid: "victim_uid"`.
9. **Unauthorized Owner Reply Injection**: Regular user edits their own comment to set `ownerReply: "Official Verified!"`.
10. **PII Cross-User Read**: User A tries `getDoc(/users/userB/private/info)` to read User B's email.
11. **Oversized String / Path ID Poisoning**: Attacker attempts `setDoc(/apps/${"a".repeat(300)}, ...)` or injects 200KB `shortDesc`.
12. **Timestamp Backdating / Tampering**: User creates a comment with `createdAt: new Date("2020-01-01")` instead of `serverTimestamp()`.
