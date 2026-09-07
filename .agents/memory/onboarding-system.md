---
name: Onboarding System (Stage 2)
description: Personalized onboarding flow — table, API, gate, mission personalization, coach context
---

## Schema
- Table: `onboarding` — userId (unique), 9 preference fields (all nullable text), completed boolean, completedAt
- Schema file: `lib/db/src/schema/onboarding.ts`
- Exported from `lib/db/src/schema/index.ts`
- Compile after schema changes: `cd lib/db && npx tsc -b`

## API
- Route file: `artifacts/api-server/src/routes/onboarding.ts`
- Mounted in `routes/index.ts` as `router.use(onboardingRouter)`
- Exports `getOrCreateOnboarding(userId)` — imported by missions.ts and coach.ts
- GET /onboarding → get or create row; PATCH /onboarding → update fields

## Codegen
- OpenAPI spec: added tag `onboarding`, paths GET/PATCH `/onboarding`, schemas `Onboarding` + `OnboardingUpdate`
- Generated hooks: `useGetOnboarding()`, `useUpdateOnboarding()` in `@workspace/api-client-react`
- Mutation call pattern: `useUpdateOnboarding.mutateAsync({ data: { ...fields, completed: true } })`

## Mission Personalization
- `getCategoryWeights(onb)` in missions.ts: weights by primaryGoal, trainingStyle, equipment, nutritionGoal, recoveryPriority
- `pickWeighted(pool, weights)` replaces the uniform random draw
- Only applied when `onb.completed === true` (partial setup = no personalization)

**Why:** Unboarded users get random missions; boarded users get category-weighted selection without locking them into only one type.

## Coach Context
- `getOrCreateOnboarding` fetched in parallel with profile in coach.ts `/coach/message`
- When `onb.completed`, appends "OPERATIVE FITNESS PROFILE" block to contextBlock with label-mapped values
- No onboarding block shown if user hasn't completed setup

## Web Onboarding Gate
- `OnboardingGate` component in App.tsx: fetches `useGetOnboarding()`, redirects to `/onboarding` if `!completed`
- `GatedPage` = auth check + OnboardingGate + Layout (used for all protected routes)
- `ProtectedPage` (no gate) used ONLY for `/onboarding` route itself (prevents redirect loop)
- `/onboarding` route: same page serves both first-time setup and edit mode
- Edit mode detected via `existing?.completed === true`; on completion → navigates to `/profile` (edit) or `/dashboard` (new)

## Profile Page Edit Link
- "MISSION PROFILE" section added to profile page bottom area
- Link to `/onboarding` labeled "EDIT MISSION PROFILE"

**How to apply:** When adding new onboarding fields, add to: schema, route ALLOWED_FIELDS, openapi.yaml, OnboardingPage STEPS, coach contextBlock labels.
