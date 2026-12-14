# AEROSENSE AI Firestore Security Specification

## Access Matrix & Security Invariants

1. **Default Deny**: Every unmatched path under `/databases/{database}/documents` is explicitly denied (`allow read, write: if false`).
2. **Authentication & Email Verification**:
   - All reads require `request.auth != null`.
   - All writes require `request.auth != null && request.auth.token.email_verified == true`.
3. **Collection `/users/{userId}`**:
   - `get`: Only `request.auth.uid == userId`.
   - `list`: Denied (`false`) to prevent user directory enumeration.
   - `create` / `update` / `delete`: Strictly `request.auth.uid == userId`, verified email, valid document ID regex, exact field allowlist, immutable `uid` and `createdAt`, `request.time` timestamp integrity.
4. **Collection `/missionLogs/{logId}`**:
   - `get` / `list`: Strictly `request.auth != null && resource.data.ownerId == request.auth.uid`. Client queries MUST filter with `where('ownerId', '==', uid)`.
   - `create`: Verified user, valid document ID, `request.resource.data.ownerId == request.auth.uid`, strict field allowlist (`hasAll` + `hasOnly`), bounded string lengths & numeric ranges, `createdAt == request.time && updatedAt == request.time`.
   - `update`: Verified owner, immutable `ownerId` and `createdAt`, `affectedKeys().hasOnly(...)`, `updatedAt == request.time`.
   - `delete`: Verified owner only.

## Dirty Dozen Adversarial Payloads Defended

1. Unauthenticated read/write -> blocked by `isAuthenticated()` / `isVerifiedUser()`.
2. Cross-tenant `missionLogs` get/list -> blocked by `resource.data.ownerId == request.auth.uid`.
3. `users` collection scan (`list`) -> blocked by `allow list: if false`.
4. Mass assignment / extra hidden fields (e.g., `role: "admin"`) -> blocked by `hasOnly(...)` & `affectedKeys().hasOnly(...)`.
5. Forged `ownerId` on create -> blocked by `data.ownerId == request.auth.uid`.
6. Owner hijack on update -> blocked by `ownerId` excluded from `affectedKeys().hasOnly(...)` and `data.ownerId == existing.ownerId`.
7. Backdated timestamps -> blocked by `createdAt == request.time` and `updatedAt == request.time`.
8. Unbounded string payload DoS -> blocked by `.size()` caps on every string field.
9. Invalid enum values (`vehicleId`, `rangeId`, `preferredLayout`) -> blocked by strict `in [...]` checks.
10. Out-of-range telemetry numbers (`vvPassedCount > 3`, negative apogee) -> blocked by numeric range bounds.
11. Path traversal / malformed document IDs -> blocked by `isValidId(id)` regex `^[a-zA-Z0-9_-]+$`.
12. Unverified email account writes -> blocked by `request.auth.token.email_verified == true`.
