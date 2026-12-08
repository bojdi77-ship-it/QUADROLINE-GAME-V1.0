# Security Specification & Payload Audit

## 1. Data Invariants
1. Every document under `/users/{userId}` can only be read (`get`), created, or updated by the verified Google-authenticated user whose `request.auth.uid == userId` (or an admin for `get`/`update`/`delete`), with `list` explicitly denied to prevent user/PII scraping.
2. Every cloud save under `/users/{userId}/saves/{saveId}` requires the parent `/users/{userId}` document to exist (`Master Gate`), restricts access to verified owner `request.auth.uid == userId`, and verifies `ownerId == userId`.
3. `createdAt` and `updatedAt` are strictly server-stamped (`== request.time` on create; `createdAt` immutable and `updatedAt == request.time` on update).
4. `uid`, `ownerId`, and document IDs (`userId`, `saveId`, `adminId`) must match `^[a-zA-Z0-9_\-]+$` and stay within `<= 128` bytes.
5. `payload` must be Firestore `bytes` between 24 bytes (GAT3 header) and 512 KiB (`524288` bytes) — zero `JSON.stringify` strings.
6. Client writes to `/admins/{adminId}` are strictly forbidden to prevent self-assigned privilege escalation.

## 2. The "Dirty Dozen" Attack Payloads (All Must Fail with PERMISSION_DENIED)
1. **Unauthenticated read/write**: `request.auth == null` reading `/users/alice/saves/autosave`.
2. **Unverified email spoof**: `email == "privados709@gmail.com"` with `email_verified == false`.
3. **Cross-tenant read**: User `bob` calling `get` on `/users/alice` or `/users/alice/saves/autosave`.
4. **Blanket user list scrape**: Any non-admin listing `/users`.
5. **Identity spoofing on create**: User `bob` creating `/users/bob/saves/slot_1` with `{ ownerId: "alice" }`.
6. **Shadow/Ghost field injection**: Creating `/users/bob` with extra `{ isAdmin: true }` or `{ role: "superadmin" }`.
7. **ID poisoning**: Writing `/users/bob/saves/../../admins/bob` or 1,000-char ID.
8. **Type poisoning on save payload**: Sending `payload` as a 2MB string or JSON object instead of bounded `bytes`.
9. **Client timestamp forgery**: Sending `createdAt: Timestamp.fromMillis(0)` instead of `serverTimestamp()`.
10. **Immutable field mutation**: Updating `/users/bob/saves/slot_1` and changing `ownerId` or `createdAt`.
11. **Orphaned subcollection write**: Writing `/users/bob/saves/slot_1` when `/users/bob` does not exist.
12. **Self-promotion to admin**: User `bob` creating `/admins/bob` via client SDK.
