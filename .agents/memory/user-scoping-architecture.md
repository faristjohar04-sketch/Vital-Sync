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
Raw SQL via pg pool (drizzle-kit push requires TTY for interactive prompts).
All columns: `ALTER TABLE x ADD COLUMN IF NOT EXISTS user_id TEXT` (nullable).
Partial unique indexes used for profile.clerk_id and user_goals.user_id (WHERE NOT NULL) to allow multiple NULL rows for historical data.

**Why:** Existing rows predate multi-user support. Making the column nullable means zero data loss. NULL rows never match any authenticated userId query, so they're silently isolated.

**How to apply:** Any future table needing user scoping should follow this pattern. Always add userId nullable, apply partial unique index if it's a singleton-per-user table, update getOrCreate* helpers to take userId, add eq(table.userId, userId) to all queries.
