---
name: Per-user data scoping architecture
description: How every table is owned by a Clerk user ID, enforced via requireAuth middleware — the foundational security architecture implemented in Stage 1.
---

## Rule
Every user-owned table now has a `user_id TEXT` column (nullable for rows created before this change). The `profile` table uses `clerk_id TEXT` (with a partial unique index WHERE clerk_id IS NOT NULL). New rows always receive the authenticated Clerk user ID. Existing NULL rows are invisible to all authenticated users (fail-closed by design).

## Auth middleware
`artifacts/api-server/src/middlewares/requireAuth.ts` — uses `getAuth(req)` from `@clerk/express`. Populates `req.userId` (string). Applied via `router.use(requireAuth)` at the top of `routes/index.ts`.

Public paths exempt from auth (defined in `PUBLIC_PATHS` Set inside requireAuth):
- `/healthz`
- `/stripe/products`
- `/push/vapid-public-key`

## Ownership model
Clerk User ID → `profile.clerkId` → profile row per user.
All other tables: `userId TEXT` column = same Clerk user ID directly (no FK to profile.id, avoids JOIN overhead and simplifies scoping).

## Helper function signatures after Stage 1
- `getOrCreateProfile(userId: string)` — scoped by clerkId
- `getOrCreateGoals(userId: string)` — scoped by userId
- `getOrCreateRecoveryLog(userId: string)` — scoped by userId
- `ensureTodayMission(userId: string)` — scoped by userId
- `seedBadgesIfEmpty(userId: string)` — seeds 15 badges per user on first GET /badges
- `seedBossesIfEmpty(userId: string)` — seeds 4 bosses per user on first GET /boss-battles
- `seedChallengesIfEmpty(userId: string)` — seeds 4 challenges + 120 days per user on first GET /challenges
- `getOrCreateReward(userId: string)` — scoped by userId

## Tables with userId columns added (Stage 1)
profile (clerkId), workouts, meals, water_logs, meal_checkins, recovery_logs, user_goals, missions, badges, boss_battles, challenges, challenge_days, daily_reward, user_squad, push_subscriptions, coach_messages

## Migration approach
Historical ownership columns remain physically nullable because pre-scoping data
cannot be assigned to users without evidence. For fields that must be owned on
new writes, use a `NOT VALID` non-null CHECK: PostgreSQL enforces it for new or
updated rows without scanning or rewriting legacy NULL rows.

Do not add foreign keys from Clerk IDs to `profile.clerk_id` unless the product
first guarantees that every authenticated identity has a local profile row.
External Clerk identity is currently authoritative.

**Why:** Development and production contain substantial legitimate legacy/global
NULL rows. A direct `SET NOT NULL` or invented backfill would lose data or assign
false ownership, while an FK to a non-guaranteed profile row can reject valid
authenticated writes.

**How to apply:** Scope all routes by authenticated Clerk ID, keep legacy NULL
rows fail-closed, use `NOT VALID` checks to harden future writes, and add parent
FKs only after orphan preconditions pass. Validate same-named constraint/index
definitions on migration reruns instead of trusting names alone.
