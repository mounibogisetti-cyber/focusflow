# FocusFlow Security Specification

## 1. Data Invariants
1. **Strict Owner Isolation**: Every document inside `/users/{userId}` and its subcollections (`tasks`, `alarms`, `sessions`, `distractions`, `goals`) belongs exclusively to `userId`. No other authenticated or unauthenticated user can read, list, create, update, or delete another user's documents.
2. **Identity Integrity**: `ownerId` must always equal `request.auth.uid` on create and remain immutable on update.
3. **Verified Authentication**: All client writes require `request.auth != null && request.auth.token.email_verified == true`.
4. **No Shadow Fields**: Create operations validate exact allowed keys via `hasAll` + `hasOnly`, and update operations use `affectedKeys().hasOnly(...)` combined with full `isValid[Entity](incoming())` checks.
5. **Bounded Inputs**: Every string, number, and array enforces explicit length/range bounds matching `firebase-blueprint.json`. All document IDs match `^[a-zA-Z0-9_\\-]+$`.
6. **Temporal Integrity**: `createdAt` and `updatedAt` must equal `request.time`; `createdAt` is immutable on update.
7. **Default Deny**: Catch-all rule denies all unmapped paths (including `/test/connection`).

## 2. Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Cross-user read**: User A calls `get('/users/userB/tasks/t1')`.
2. **Cross-user list**: User A calls `list('/users/userB/alarms')`.
3. **Owner spoofing on create**: User A writes `/users/userA/tasks/t1` with `{ ownerId: 'userB', ... }`.
4. **Unverified email write**: User with `email_verified: false` attempts to create a task.
5. **Shadow/ghost field injection**: User A creates a task with extra field `{ isAdmin: true }`.
6. **Owner mutation on update**: User A updates `/users/userA/tasks/t1` changing `ownerId` to `'userB'`.
7. **Immutable timestamp tampering**: User A updates `/users/userA/goals/g1` modifying `createdAt`.
8. **Client-forged timestamp**: User A creates an alarm with `createdAt: '2020-01-01T00:00:00Z'` instead of `request.time`.
9. **ID poisoning**: User A creates a task at `/users/userA/tasks/bad$id!with*spaces`.
10. **String size exhaustion**: User A creates a task with `notes` exceeding 1,000 characters.
11. **Value poisoning on whitelisted update**: User A updates alarm `enabled` to `'yes'` (string instead of bool).
12. **Unbounded array injection**: User A updates `savedQuoteIds` with 51 elements (max 50).
