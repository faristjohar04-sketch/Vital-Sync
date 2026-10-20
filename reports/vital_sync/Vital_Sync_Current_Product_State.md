# VITAL SYNC — AUTHORITATIVE PRODUCT STATE EXPORT REPORT

## 1–6. Export identity and freshness
- Exporter: `scripts/product-state/export.mjs` (Node built-ins; no credentials/network/database client).
- Canonical machine handoff: `vital_sync_current_product_state.json`. Existing root location retained; no competing product-state JSON.
- Human report: `reports/vital_sync/Vital_Sync_Current_Product_State.md`.
- Generated: 2026-10-20T06:39:55.322Z. Source freshness: **CURRENT_VERIFIED**, scope **SOURCE STATE ONLY**.
- Source commit: `cd600b884994a58887c0b9ad9a2e246ed8a02931`; branch: `main`.
- Inventory: 380 files; digest `8c11a9a002ace101a3139207f209c6533f0ec98031b463ed243268296ffba86c`.
- Source method: direct_source_audit_with_fingerprint_revalidation; human audit: 2026-10-20T06:39:54.513Z.
- Package version: 0.0.0 (not a release/build identifier).
- Deployment identifier/source commit: unavailable. A successful deployment build is not proof it matches this source.

## 7–13. Audited product areas
- Areas: 41. Connections: 21.
- IMPLEMENTED: authentication, user_scoping, training, nutrition, recovery, alignment, directive_engine, directive_mission_connection, missions, xp, streaks, boss_battles, squad_real_activity, squad_authorization, squad_privacy, ai_coach, web_push, mobile_push, mobile
- PARTIAL: database_integrity, training_depth, nutrition_intelligence, recovery_adaptation, challenges, squad_roles, squads, ai_coach_context, analytics, monetization, adaptive_intelligence, ambient_ai_brief, keep_the_promise
- MISSING: training_load, progressive_overload, personal_records, rpe, squad_invites, squad_challenges, apple_health, wearables, performance_context
- BROKEN: None established (not used as a synonym for incomplete).
- BLOCKED source areas: None established. Production blockers are separate below.

| Area | Source status | Production status | Confidence | Scope / limitation |
|---|---|---|---|---|
| authentication | IMPLEMENTED | NOT_VERIFIED | HIGH | Clerk middleware, protected product routes, web and native sign-in. Source implementation does not establish production sign-in behavior. |
| user_scoping | IMPLEMENTED | NOT_VERIFIED | HIGH | Authenticated identity scopes the inspected profile, mission, workout, meal, recovery and analytics flows; not a proof of every possible cross-user path. |
| database_integrity | PARTIAL | NOT_VERIFIED | HIGH | Security migration protects new ownership writes and validates parent FKs; legacy nullable ownership is intentionally retained, not fully remediated. Production constraints are separately inspected. |
| training | IMPLEMENTED | NOT_VERIFIED | HIGH | Basic session tracking is connected to web, mobile, XP and Alignment. |
| training_depth | PARTIAL | NOT_VERIFIED | HIGH | Session summaries exist; structured exercises, sets, reps, external load and performance history are absent. |
| training_load | MISSING | NOT_VERIFIED | HIGH | No substantive volume/intensity/fatigue load model found in the audited implementation. |
| progressive_overload | MISSING | NOT_VERIFIED | HIGH | No measured progression engine or adjusted training prescription found. |
| personal_records | MISSING | NOT_VERIFIED | HIGH | No structured PR or one-rep-max model found. |
| rpe | MISSING | NOT_VERIFIED | HIGH | No structured RPE/RIR input or model found; free-text notes are not RPE tracking. |
| nutrition | IMPLEMENTED | NOT_VERIFIED | HIGH | Meal logging includes calories, protein, carbs, fat and adherence check-ins; goals and hydration are separate connected routes. |
| nutrition_intelligence | PARTIAL | NOT_VERIFIED | HIGH | Goal adherence feeds Alignment; no full longitudinal or adaptive nutrition-prescription engine found. |
| recovery | IMPLEMENTED | NOT_VERIFIED | HIGH | Manual sleep, energy, soreness, stress and mobility check-ins produce a bounded recovery score/state and feed Alignment. |
| recovery_adaptation | PARTIAL | NOT_VERIFIED | HIGH | Recovery influences the daily Directive and compatible mission category, not detailed workout prescription or load adjustment. |
| alignment | IMPLEMENTED | NOT_VERIFIED | HIGH | V2 combines training/nutrition/recovery at weights 0.30/0.35/0.35 with missing-data redistribution and confidence. Daily Directive persists a snapshot, not a complete independent Alignment history store. |
| directive_engine | IMPLEMENTED | BLOCKED | HIGH | Six deterministic outcomes, confidence, low-data fallback, daily persistence and lifecycle events are connected. Not an LLM-selected Directive. |
| directive_mission_connection | IMPLEMENTED | BLOCKED | HIGH | Directive-compatible selection, primary mission link and per-user/day uniqueness connect recommendation to action. |
| missions | IMPLEMENTED | BLOCKED | HIGH | Daily scoped primary missions, onboarding personalization, completion and celebrations connect to XP and streaks. |
| xp | IMPLEMENTED | NOT_VERIFIED | HIGH | Mission XP is awarded with a locked profile in a transaction; level/identity helpers and badges consume progression. This does not imply every unrelated XP-awarding route is concurrency-hardened. |
| streaks | IMPLEMENTED | NOT_VERIFIED | HIGH | UTC mission completion updates streak, with one-missed-day Shield recovery subject to seven-day cooldown; some client deadlines still use local midnight. |
| challenges | PARTIAL | NOT_VERIFIED | HIGH | Challenge templates and user-scoped progress/check-ins exist; not a comprehensive adaptive challenge system. |
| boss_battles | IMPLEMENTED | NOT_VERIFIED | HIGH | User boss-battle progress and check-in/reward behavior are connected to the dashboard. |
| squad_real_activity | IMPLEMENTED | NOT_VERIFIED | HIGH | Actual active member missions/workouts determine counts, completion, streak and weekly XP; empty squads remain empty. |
| squad_authorization | IMPLEMENTED | NOT_VERIFIED | HIGH | Squad APIs are behind Clerk middleware and derive user identity server-side; management roles are not implied. |
| squad_privacy | IMPLEMENTED | NOT_VERIFIED | HIGH | Private squads require active membership; inactive squads are excluded and visibility filtering precedes aggregates in discovery/leaderboard. |
| squad_invites | MISSING | NOT_VERIFIED | HIGH | Schema has join-method/code fields, but only open public joining is implemented; no invite lifecycle or acceptance route found. |
| squad_roles | PARTIAL | NOT_VERIFIED | HIGH | Owner/admin/member schema vocabulary exists; ordinary joins set member role. No owner/admin management authorization UI/API lifecycle found. |
| squad_challenges | MISSING | NOT_VERIFIED | HIGH | Generic challenges are not linked to squads; no squad-specific challenge lifecycle found. |
| squads | PARTIAL | NOT_VERIFIED | HIGH | Real activity, open-group joining, authentication and private visibility exist; invites, role administration and squad-specific challenges are incomplete. |
| ai_coach | IMPLEMENTED | NOT_VERIFIED | HIGH | Authenticated LLM chat and a deterministic brief endpoint exist with web/mobile consumers. |
| ai_coach_context | PARTIAL | NOT_VERIFIED | HIGH | Connected: profile/onboarding, XP/level/rank/streak, recent missions, Directive and Alignment snapshot. Missing: detailed workout, nutrition, recovery histories and PRs; not fully fitness-context-aware. |
| analytics | PARTIAL | NOT_VERIFIED | HIGH | First-party collection, anonymous/authenticated/session identity, allowlisted scalar props, DB dedupe, product events, summary and restricted export exist. Rate limiting is process-local; no shared limiter, full cohort engine or automated retention purge found. |
| monetization | PARTIAL | NOT_VERIFIED | HIGH | Stripe products/subscription lookup, checkout and portal plus webhook handling exist. Production billing, signature configuration and customer conversion are not verified; missing-secret webhook fallback needs explicit caution. |
| web_push | IMPLEMENTED | NOT_VERIFIED | HIGH | Authenticated scoped subscription/rotation/unsubscribe and server reminders exist; real browser delivery is not verified by source or mocked tests. |
| mobile_push | IMPLEMENTED | NOT_VERIFIED | HIGH | Expo remote token ownership and authenticated opt-in/out plus native local scheduled reminders are connected. Device delivery is not production-verified. |
| mobile | IMPLEMENTED | NOT_VERIFIED | HIGH | Existing Expo app includes auth, onboarding, five tabs and recovery/challenge/squad/profile/reward surfaces. Source coverage is not App Store or physical-device verification. |
| apple_health | MISSING | NOT_VERIFIED | HIGH | No HealthKit native bridge, health entitlement, permission flow or ingestion pipeline found in the audited product. |
| wearables | MISSING | NOT_VERIFIED | HIGH | No meaningful Health Connect, Garmin, Fitbit, Oura or wearable metric ingestion/adapters found. |
| performance_context | MISSING | NOT_VERIFIED | HIGH | No substantive strength/endurance/PR/load performance-context model found beyond session summaries. |
| adaptive_intelligence | PARTIAL | NOT_VERIFIED | HIGH | Bounded daily Directive and mission-category selection adapt to available Alignment evidence. No closed-loop program/load progression based on performance feedback found. |
| ambient_ai_brief | PARTIAL | NOT_VERIFIED | HIGH | Coach brief endpoint exists; proactive ambient sensing, scheduled AI brief generation and delivery are not established. |
| keep_the_promise | PARTIAL | NOT_VERIFIED | HIGH | Streak maintenance, Shield recovery, return cues and recovery-sensitive Directive exist. A distinct fatigue-aware training-consistency engine is not implemented. |

## 14–15. Development/production and security
- Observation timestamp: 2026-10-20T06:26:13Z; freshness: CURRENT_VERIFIED_SCHEMA_ONLY.
- Development Directive schema: EXPECTED_OBJECTS_PRESENT.
- Development security objects: EXPECTED_INSPECTED_OBJECTS_PRESENT_WITH_LEGACY_NOT_VALID_CHECKS.
- Production Directive migration-equivalent objects: **NOT_APPLIED**.
- Production security migration-equivalent objects: **NOT_APPLIED**.
- Catalog-only read-only inspection; no personal/application rows queried and no database writes.
- Legacy NOT VALID ownership checks protect new/updated writes without proving historical ownership cleanliness. Development still retains nullable legacy columns.
- Auth/route scoping and private-squad filters exist; no blanket security or live cross-user-isolation guarantee.
- Analytics limiter is process-local. Webhook handling has a missing-signing-secret fallback; deployed configuration was not inspected.

## 16–21. Critical systems and depth
- directive_engine: **IMPLEMENTED** — Six deterministic outcomes, confidence, low-data fallback, daily persistence and lifecycle events are connected. Not an LLM-selected Directive.
- directive_mission_connection: **IMPLEMENTED** — Directive-compatible selection, primary mission link and per-user/day uniqueness connect recommendation to action.
- squads: **PARTIAL** — Real activity, open-group joining, authentication and private visibility exist; invites, role administration and squad-specific challenges are incomplete.
- analytics: **PARTIAL** — First-party collection, anonymous/authenticated/session identity, allowlisted scalar props, DB dedupe, product events, summary and restricted export exist. Rate limiting is process-local; no shared limiter, full cohort engine or automated retention purge found.
- ai_coach_context: **PARTIAL** — Connected: profile/onboarding, XP/level/rank/streak, recent missions, Directive and Alignment snapshot. Missing: detailed workout, nutrition, recovery histories and PRs; not fully fitness-context-aware.
- training_depth: **PARTIAL** — Session summaries exist; structured exercises, sets, reps, external load and performance history are absent.
- apple_health: **MISSING** — No HealthKit native bridge, health entitlement, permission flow or ingestion pipeline found in the audited product.
- wearables: **MISSING** — No meaningful Health Connect, Garmin, Fitbit, Oura or wearable metric ingestion/adapters found.

## 8. Cross-system connections
| From | To | Status | Actual flow / boundary |
|---|---|---|---|
| training | alignment | CONNECTED | Workout count/session evidence feeds the training pillar, not detailed training load. |
| nutrition | alignment | CONNECTED | Meal macros/check-ins, hydration and goals feed nutrition scoring. |
| recovery | alignment | CONNECTED | Manual recovery observations feed the recovery pillar. |
| training | recovery | PARTIAL | Combined downstream by Alignment/Directive; no direct session-load-to-recovery calculation found. |
| nutrition | recovery | PARTIAL | Hydration is exposed with recovery; no measured macro-to-recovery readiness model. |
| sleep | recovery | CONNECTED | Manually logged sleep contributes to recovery scoring. |
| sleep | performance | MISSING | No performance outcome model consuming sleep found. |
| alignment | directive | CONNECTED | Current per-user Alignment evidence selects a bounded daily decision. |
| directive | mission | CONNECTED | Primary mission selection and association use the persisted Directive. |
| mission | xp | CONNECTED | Conditional completion and locked profile update award XP transactionally. |
| mission | streak | CONNECTED | Successful scoped completion updates UTC-day streak and Shield state. |
| directive | analytics | CONNECTED | Lifecycle event persistence and web/native viewing events exist. |
| directive | ai_coach | CONNECTED | Prompt receives current persisted Directive and reason. |
| training | ai_coach | PARTIAL | Onboarding training preferences and aggregate Alignment snapshot are not detailed training session history. |
| nutrition | ai_coach | PARTIAL | Onboarding nutrition goal and aggregate Alignment snapshot, not meal/macro history. |
| recovery | ai_coach | PARTIAL | Onboarding recovery priority and snapshot, not current sleep/readiness history. |
| alignment | ai_coach | CONNECTED | Prompt receives the Directive's saved Alignment score and confidence, not a full live pillar/history feed. |
| squad_activity | real_user_actions | CONNECTED | Active members' actual completed missions and logged workouts drive activity. |
| progress | program_adjustment | MISSING | No measured progression-to-program-adjustment flow found. |
| recovery | workout_recommendation | PARTIAL | Recovery can change Directive and mission category, not prescribe measured workout details. |
| training_load | fatigue_recovery | MISSING | No load/fatigue model or corresponding recovery consumer found. |

## 22. Evidence-derived roadmap
- analytics_hardening: **IN_PROGRESS**; production: NOT_VERIFIED; evidence area: analytics.
- stage_3_25_alignment_directive_mission: **IMPLEMENTED**; production: BLOCKED; evidence area: directive_mission_connection.
- stage_3_5_squads: **IN_PROGRESS**; production: NOT_VERIFIED; evidence area: squads.
- stage_4_apple_health: **NOT_STARTED**; production: NOT_VERIFIED; evidence area: apple_health.
- stage_5_training_depth: **NOT_STARTED**; production: NOT_VERIFIED; evidence area: training_depth.
- stage_6_performance_context: **NOT_STARTED**; production: NOT_VERIFIED; evidence area: performance_context.
- stage_7_adaptive_intelligence: **IN_PROGRESS**; production: NOT_VERIFIED; evidence area: adaptive_intelligence.
- stage_8_keep_the_promise: **IN_PROGRESS**; production: NOT_VERIFIED; evidence area: keep_the_promise.
These are capability groupings, not completion of every roadmap criterion and not authorization to start further stages.

## 23. Reverified historical findings
- Squad routes unauthenticated: **RESOLVED** in source; source IMPLEMENTED, production NOT_VERIFIED.
- Private Squad privacy broken: **RESOLVED** in source; source IMPLEMENTED, production NOT_VERIFIED.
- Database integrity entirely broken: **SUPERSEDED** in source; source PARTIAL, production NOT_VERIFIED.
- Directive Engine missing: **RESOLVED** in source; source IMPLEMENTED, production BLOCKED.
- Directive to Mission missing: **RESOLVED** in source; source IMPLEMENTED, production BLOCKED.
- Analytics missing: **SUPERSEDED** in source; source PARTIAL, production NOT_VERIFIED.
- Per-user scoping missing: **RESOLVED** in source; source IMPLEMENTED, production NOT_VERIFIED.

## 24. State delta
Historical baseline: 2026-09-07T12:23:33+00:00, 256 concatenated legacy documents. Baseline statuses are not current evidence. It is pinned so repeat runs do not shift the comparison window.
- authentication: PARTIAL → IMPLEMENTED (IMPROVED).
- user_scoping: PARTIAL → IMPLEMENTED (IMPROVED).
- database_integrity: BROKEN → PARTIAL (IMPROVED).
- training: MISSING → IMPLEMENTED (IMPROVED).
- training_depth: no prior area → PARTIAL (NEW).
- training_load: no prior area → MISSING (NEW).
- progressive_overload: no prior area → MISSING (NEW).
- personal_records: no prior area → MISSING (NEW).
- rpe: no prior area → MISSING (NEW).
- nutrition: PARTIAL → IMPLEMENTED (IMPROVED).
- nutrition_intelligence: no prior area → PARTIAL (NEW).
- recovery: PARTIAL → IMPLEMENTED (IMPROVED).
- recovery_adaptation: no prior area → PARTIAL (NEW).
- alignment: PARTIAL → IMPLEMENTED (IMPROVED).
- directive_engine: MISSING → IMPLEMENTED (IMPROVED).
- directive_mission_connection: MISSING → IMPLEMENTED (IMPROVED).
- missions: PARTIAL → IMPLEMENTED (IMPROVED).
- xp: PARTIAL → IMPLEMENTED (IMPROVED).
- streaks: PARTIAL → IMPLEMENTED (IMPROVED).
- challenges: PARTIAL → PARTIAL (UNCHANGED_VERIFIED).
- boss_battles: PARTIAL → IMPLEMENTED (IMPROVED).
- squad_real_activity: PARTIAL → IMPLEMENTED (IMPROVED).
- squad_authorization: BROKEN → IMPLEMENTED (RESOLVED).
- squad_privacy: no prior area → IMPLEMENTED (NEW).
- squad_invites: MISSING → MISSING (UNCHANGED_VERIFIED).
- squad_roles: PARTIAL → PARTIAL (UNCHANGED_VERIFIED).
- squad_challenges: no prior area → MISSING (NEW).
- squads: PARTIAL → PARTIAL (UNCHANGED_VERIFIED).
- ai_coach: PARTIAL → IMPLEMENTED (IMPROVED).
- ai_coach_context: PARTIAL → PARTIAL (UNCHANGED_VERIFIED).
- analytics: PARTIAL → PARTIAL (UNCHANGED_VERIFIED).
- monetization: PARTIAL → PARTIAL (UNCHANGED_VERIFIED).
- web_push: no prior area → IMPLEMENTED (NEW).
- mobile_push: no prior area → IMPLEMENTED (NEW).
- mobile: COMPLETE → IMPLEMENTED (UNKNOWN).
- apple_health: MISSING → MISSING (UNCHANGED_VERIFIED).
- wearables: MISSING → MISSING (UNCHANGED_VERIFIED).
- performance_context: no prior area → MISSING (NEW).
- adaptive_intelligence: no prior area → PARTIAL (NEW).
- ambient_ai_brief: no prior area → PARTIAL (NEW).
- keep_the_promise: no prior area → PARTIAL (NEW).

## 25. Claim safety
### safe
- Gamified consistency: Source supports the loop; no retention efficacy claim.
- Track training, nutrition and recovery: Session/manual tracking, not deep performance or wearable data.
- See how training, nutrition and recovery line up: V2 supports pillar scoring with data-sufficiency qualifications.
### qualifier_required
- Get a daily Directive based on Alignment: Implemented in source/development; production schema prerequisites are missing.
- AI Coach knows your fitness context: Limited onboarding/profile/mission and Directive snapshot context, not full logs.
- Real Squad accountability: Real group activity exists; invite/role-management/challenge depth is incomplete.
### unsafe
- Adaptive workout programming: Bounded daily priorities are not structured adaptive programming.
- Wearable-based readiness: Manual check-ins are not wearable readings.
All safety classifications concern source-supported capability, not verified production availability or demonstrated health/retention effects. Workflow 02 still owns marketing.

## 26. Production blockers
- production_directive_schema_gap: active=true. Production lacks the inspected Directive schema prerequisites; source presence must not be marketed as verified live availability.
- production_security_schema_gap: active=true. Production lacks the security-foundation constraints/index inspected in development; no migration was applied.
- historical_publish_sql_failure: active=UNKNOWN. Historical malformed schema-diff SQL was not reproduced. Do not infer that a prior blocker is still active or resolved.
The historical malformed Publish schema-diff SQL blocker is **UNKNOWN**, not assumed active and not declared resolved. Publish was not invoked.

## 27–29. Validation
- JSON structure/status/evidence/timestamp validation: passed before writing.
- Scoped output secret/contact/connection-string pattern scan: passed before writing. This is not an exhaustive application credential audit.
- Development mocked unit tests: 44 passed, 0 failed; current source matches run: true.
- Semantic digest: `1f1a6f537b67f8e0f5b0c68e42aaf3354a579a4915ebd5998a570004955e63ce`. Repeat-run result is recorded in `reports/vital_sync/export_validation.json` by the verification command; do not infer it merely from this report.

## 30–33. Files and non-mutation boundary
- Exporter/audit/validation files: `scripts/product-state/`; generated handoff: `vital_sync_current_product_state.json`; report/validation evidence: `reports/vital_sync/`.
- Product runtime code modified by this task: **NO**.
- Database/schema/production data modified: **NO**.
- External Workflow 01/02/03, marketing, synchronization and production publishing modified: **NO**.
- Created: `scripts/product-state/{catalog.mjs,export.mjs,schema-validator.mjs,product-state.schema.json,export.test.mjs,verify.mjs,README.md,observations.json,reviewed-evidence.json,historical-baseline.json}`, this report, and `reports/vital_sync/export_validation.json`.
- Changed: existing root `vital_sync_current_product_state.json`, replacing malformed concatenated legacy exports with one validated document.

## A–L. Explicit handoff answers
A. Current Replit source rather than old Workflow/GitHub state: **YES**; see inventory, commit and fingerprints.
B. Exact verification time: **YES**, generated_at and freshness.verified_at; original human review and schema observation times are distinct.
C. Source vs production distinguishable: **YES**, separate statuses and schema evidence.
D. Important statuses backed by evidence: **YES**, paths/symbols/lines/hashes; changed evidence becomes UNKNOWN.
E. Old Squad authentication/privacy findings reverified: **YES**, current middleware/filter flows and mocked tests.
F. Directive Engine reverified: **YES**, not inferred from an old report.
G. Directive-to-Mission reverified: **YES**, current selection and persistence flow.
H. Database security separated by environment: **YES**, read-only catalogs and source migrations.
I. Can an older stale mirror override CURRENT_VERIFIED source truth: **NO**.
J. Product features changed to improve the report: **NO**.
K. Database/production data modified: **NO**.
L. Safe Workflow 01 handoff: **YES within the documented scope** after the validation command passes; not a production-readiness certification.

## Evidence references
### authentication
- `artifacts/api-server/src/app.ts:4` — `clerkMiddleware`: Clerk identity is installed before the API router. [fingerprint verified]
- `artifacts/api-server/src/routes/index.ts:33` — `router.use(requireAuth)`: The authentication middleware precedes all mounted product routers. [fingerprint verified]
- `artifacts/api-server/src/middlewares/requireAuth.ts:5` — `PUBLIC_PATHS`: Only explicit public paths bypass Clerk; missing identity returns 401. [fingerprint verified]
- `artifacts/vital-sync-mobile/app/(auth)/sign-in.tsx:1` — `useSignIn`: Native sign-in consumes Clerk. [fingerprint verified]

### user_scoping
- `artifacts/api-server/src/routes/index.ts:33` — `router.use(requireAuth)`: The authentication middleware precedes all mounted product routers. [fingerprint verified]
- `artifacts/api-server/src/routes/profile.ts:84` — `getOrCreateProfile`: Profile lookup is keyed to authenticated Clerk identity. [fingerprint verified]
- `artifacts/api-server/src/routes/workouts.ts:10` — `"/workouts"`: User-scoped session logging and deletion; no set/exercise performance model. [fingerprint verified]
- `artifacts/api-server/src/routes/meals.ts:16` — `"/meals"`: Stores user-scoped meals with calories and macronutrients and meal check-ins. [fingerprint verified]
- `artifacts/api-server/src/routes/recovery.ts:7` — `computeRecoveryScoreV2`: Manual sleep/readiness/mobility check-ins are scored; this is not wearable readiness. [fingerprint verified]
- `artifacts/api-server/src/routes/analytics.ts:70` — `validateAnalyticsProperties`: Validated event allowlists, server-owned user identity, dedupe, summary and restricted export. [fingerprint verified]

### database_integrity
- `lib/db/migrations/0003_security_foundation.sql:10` — `NOT VALID`: Precondition-guarded, legacy-safe ownership checks plus parent foreign keys and membership uniqueness. [fingerprint verified]
- `lib/db/src/schema/profile.ts:8` — `clerkId`: Source schema retains legacy nullable identity. [fingerprint verified]
- `lib/db/src/schema/user-squad.ts:5` — `userId`: Legacy membership ownership remains nullable. [fingerprint verified]

### training
- `artifacts/api-server/src/routes/workouts.ts:10` — `"/workouts"`: User-scoped session logging and deletion; no set/exercise performance model. [fingerprint verified]
- `lib/db/src/schema/workouts.ts:5` — `workoutsTable`: Session fields are name, duration, type, notes and timestamp; no sets, reps, loads, RPE or PR model. [fingerprint verified]
- `artifacts/vital-sync/src/pages/workouts.tsx:3` — `useGetWorkouts`: Web consumes workout data. [fingerprint verified]
- `artifacts/vital-sync-mobile/app/(tabs)/train.tsx:10` — `useGetWorkouts`: Native training consumes workout data. [fingerprint verified]
- `artifacts/api-server/src/routes/alignment.ts:302` — `getAlignmentV2`: Computes user-scoped pillar scores, sufficiency and confidence. [fingerprint verified]

### training_depth
- `artifacts/api-server/src/routes/workouts.ts:10` — `"/workouts"`: User-scoped session logging and deletion; no set/exercise performance model. [fingerprint verified]
- `lib/db/src/schema/workouts.ts:5` — `workoutsTable`: Session fields are name, duration, type, notes and timestamp; no sets, reps, loads, RPE or PR model. [fingerprint verified]

### training_load
- `lib/db/src/schema/workouts.ts:5` — `workoutsTable`: Session fields are name, duration, type, notes and timestamp; no sets, reps, loads, RPE or PR model. [fingerprint verified]
- `artifacts/api-server/src/routes/alignment.ts:302` — `getAlignmentV2`: Computes user-scoped pillar scores, sufficiency and confidence. [fingerprint verified]

### progressive_overload
- `lib/db/src/schema/workouts.ts:5` — `workoutsTable`: Session fields are name, duration, type, notes and timestamp; no sets, reps, loads, RPE or PR model. [fingerprint verified]
- `artifacts/api-server/src/routes/workouts.ts:10` — `"/workouts"`: User-scoped session logging and deletion; no set/exercise performance model. [fingerprint verified]

### personal_records
- `lib/db/src/schema/workouts.ts:5` — `workoutsTable`: Session fields are name, duration, type, notes and timestamp; no sets, reps, loads, RPE or PR model. [fingerprint verified]

### rpe
- `lib/db/src/schema/workouts.ts:5` — `workoutsTable`: Session fields are name, duration, type, notes and timestamp; no sets, reps, loads, RPE or PR model. [fingerprint verified]

### nutrition
- `artifacts/api-server/src/routes/meals.ts:16` — `"/meals"`: Stores user-scoped meals with calories and macronutrients and meal check-ins. [fingerprint verified]
- `lib/db/src/schema/meals.ts:10` — `protein`: Macro fields are persisted. [fingerprint verified]
- `artifacts/api-server/src/routes/water.ts:17` — `userId`: Hydration is user-scoped. [fingerprint verified]
- `artifacts/api-server/src/routes/goals.ts:14` — `getOrCreateGoals`: Per-user targets feed adherence scoring. [fingerprint verified]
- `artifacts/vital-sync/src/pages/meals.tsx:3` — `useGetMeals`: Web meal consumer. [fingerprint verified]
- `artifacts/vital-sync-mobile/app/(tabs)/nutrition.tsx:10` — `useGetMeals`: Mobile meal consumer. [fingerprint verified]

Sub-capabilities (see referenced areas' source evidence):
- meal_logging: **IMPLEMENTED** — User-scoped create/list/delete; recent list limited to 50, not a longitudinal intelligence engine. Evidence areas: nutrition, nutrition_intelligence, alignment, ai_coach_context.
- calories: **IMPLEMENTED** — Persisted meal field. Evidence areas: nutrition, nutrition_intelligence, alignment, ai_coach_context.
- protein: **IMPLEMENTED** — Persisted meal field. Evidence areas: nutrition, nutrition_intelligence, alignment, ai_coach_context.
- carbs: **IMPLEMENTED** — Persisted meal field. Evidence areas: nutrition, nutrition_intelligence, alignment, ai_coach_context.
- fat: **IMPLEMENTED** — Persisted meal field. Evidence areas: nutrition, nutrition_intelligence, alignment, ai_coach_context.
- hydration: **IMPLEMENTED** — Scoped water logs and daily goal consumption. Evidence areas: nutrition, nutrition_intelligence, alignment, ai_coach_context.
- targets: **IMPLEMENTED** — Per-user goals route. Evidence areas: nutrition, nutrition_intelligence, alignment, ai_coach_context.
- goal_adherence: **IMPLEMENTED** — Meal check-ins and goal evidence feed scoring. Evidence areas: nutrition, nutrition_intelligence, alignment, ai_coach_context.
- alignment_integration: **IMPLEMENTED** — Nutrition evidence feeds weighted pillar. Evidence areas: nutrition, nutrition_intelligence, alignment, ai_coach_context.
- ai_coach_integration: **PARTIAL** — Onboarding preferences and saved Alignment snapshot, not meal history. Evidence areas: nutrition, nutrition_intelligence, alignment, ai_coach_context.
- trend_history_intelligence: **PARTIAL** — Recent logs exist; no adaptive longitudinal prescription engine found. Evidence areas: nutrition, nutrition_intelligence, alignment, ai_coach_context.

### nutrition_intelligence
- `artifacts/api-server/src/routes/meals.ts:16` — `"/meals"`: Stores user-scoped meals with calories and macronutrients and meal check-ins. [fingerprint verified]
- `artifacts/api-server/src/routes/alignment.ts:302` — `getAlignmentV2`: Computes user-scoped pillar scores, sufficiency and confidence. [fingerprint verified]

### recovery
- `artifacts/api-server/src/routes/recovery.ts:7` — `computeRecoveryScoreV2`: Manual sleep/readiness/mobility check-ins are scored; this is not wearable readiness. [fingerprint verified]
- `lib/db/src/schema/recovery-logs.ts:7` — `sleepHours`: Manual recovery measurements are persisted. [fingerprint verified]
- `artifacts/vital-sync/src/pages/recovery.tsx:4` — `useGetRecovery`: Web recovery consumer. [fingerprint verified]
- `artifacts/vital-sync-mobile/app/recovery.tsx:11` — `useGetRecovery`: Native recovery consumer. [fingerprint verified]

Sub-capabilities (see referenced areas' source evidence):
- calculation: **IMPLEMENTED** — Bounded V2 score from manual inputs. Evidence areas: recovery, recovery_adaptation, directive_engine, directive_mission_connection, training_depth, ai_coach_context.
- checkins: **IMPLEMENTED** — Current-day get/create/update. Evidence areas: recovery, recovery_adaptation, directive_engine, directive_mission_connection, training_depth, ai_coach_context.
- sleep: **IMPLEMENTED** — Manual hours/morning-feel, not wearable sleep staging. Evidence areas: recovery, recovery_adaptation, directive_engine, directive_mission_connection, training_depth, ai_coach_context.
- readiness_presentation: **IMPLEMENTED** — Web/native recovery score presentation. Evidence areas: recovery, recovery_adaptation, directive_engine, directive_mission_connection, training_depth, ai_coach_context.
- history_trends: **PARTIAL** — Dated rows persist; inspected recovery routes expose current-day state, not a trend-analysis API. Evidence areas: recovery, recovery_adaptation, directive_engine, directive_mission_connection, training_depth, ai_coach_context.
- alignment_integration: **IMPLEMENTED** — Recovery pillar is weighted by Alignment. Evidence areas: recovery, recovery_adaptation, directive_engine, directive_mission_connection, training_depth, ai_coach_context.
- mission_integration: **PARTIAL** — Indirect via Alignment and Directive category, not exercise/load prescription. Evidence areas: recovery, recovery_adaptation, directive_engine, directive_mission_connection, training_depth, ai_coach_context.
- directive_integration: **IMPLEMENTED** — Readiness evidence can select bounded recovery priority. Evidence areas: recovery, recovery_adaptation, directive_engine, directive_mission_connection, training_depth, ai_coach_context.
- workout_adaptation: **MISSING** — No measured load or detailed workout adjustment model. Evidence areas: recovery, recovery_adaptation, directive_engine, directive_mission_connection, training_depth, ai_coach_context.
- ai_coach_context: **PARTIAL** — Recovery priority and Directive snapshot, not current detailed readiness/history. Evidence areas: recovery, recovery_adaptation, directive_engine, directive_mission_connection, training_depth, ai_coach_context.

### recovery_adaptation
- `artifacts/api-server/src/routes/recovery.ts:7` — `computeRecoveryScoreV2`: Manual sleep/readiness/mobility check-ins are scored; this is not wearable readiness. [fingerprint verified]
- `artifacts/api-server/src/routes/alignment.ts:302` — `getAlignmentV2`: Computes user-scoped pillar scores, sufficiency and confidence. [fingerprint verified]
- `artifacts/api-server/src/services/directives.ts:97` — `getOrCreateDailyDirective`: Persists the first bounded daily decision using Alignment and a per-user/day conflict guard. [fingerprint verified]
- `artifacts/api-server/src/routes/missions.ts:163` — `directive.id`: Assigns a primary user/day mission linked to the persisted Directive. [fingerprint verified]

### alignment
- `artifacts/api-server/src/routes/alignment.ts:302` — `getAlignmentV2`: Computes user-scoped pillar scores, sufficiency and confidence. [fingerprint verified]
- `artifacts/api-server/src/routes/alignment.ts:63` — `redistributeWeights`: Missing pillars are excluded rather than treated as real zero measurements. [fingerprint verified]
- `lib/db/src/schema/directives.ts:27` — `directives_user_date_unique`: Canonical per-user/day snapshot and primary-mission association. [fingerprint verified]
- `artifacts/vital-sync/src/pages/dashboard.tsx:3` — `useGetAlignment`: Web consumer. [fingerprint verified]
- `artifacts/vital-sync-mobile/app/recovery.tsx:12` — `useGetAlignment`: Native consumer. [fingerprint verified]

Sub-capabilities (see referenced areas' source evidence):
- v2_calculation: **IMPLEMENTED** — Training/nutrition/recovery weighted 0.30/0.35/0.35. Evidence areas: alignment, analytics, directive_engine, ai_coach_context.
- missing_data: **IMPLEMENTED** — Available-pillar redistribution and confidence/sufficiency; missing evidence is not measured zero. Evidence areas: alignment, analytics, directive_engine, ai_coach_context.
- persistence: **PARTIAL** — Daily Directive stores an Alignment snapshot; no complete independent Alignment time series model. Evidence areas: alignment, analytics, directive_engine, ai_coach_context.
- web_mobile: **IMPLEMENTED** — Both clients consume score/pillars. Evidence areas: alignment, analytics, directive_engine, ai_coach_context.
- analytics: **IMPLEMENTED** — Allowlisted alignment_viewed event and client consumers. Evidence areas: alignment, analytics, directive_engine, ai_coach_context.
- downstream: **IMPLEMENTED** — Directive consumes evidence; Coach receives saved Directive snapshot. Evidence areas: alignment, analytics, directive_engine, ai_coach_context.

### directive_engine
- `artifacts/api-server/src/services/directives.ts:97` — `getOrCreateDailyDirective`: Persists the first bounded daily decision using Alignment and a per-user/day conflict guard. [fingerprint verified]
- `lib/db/src/schema/directives.ts:27` — `directives_user_date_unique`: Canonical per-user/day snapshot and primary-mission association. [fingerprint verified]
- `lib/db/migrations/0002_directives.sql:1` — `CREATE TABLE`: Directive migration exists in source; application is checked separately by environment. [fingerprint verified]
- `artifacts/api-server/src/routes/directives.ts:8` — `"/directives/today"`: Authenticated daily route. [fingerprint verified]
- `artifacts/vital-sync/src/pages/dashboard.tsx:6` — `useGetTodayDirective`: Web consumer. [fingerprint verified]
- `artifacts/vital-sync-mobile/app/(tabs)/index.tsx:14` — `useGetTodayDirective`: Native consumer. [fingerprint verified]

### directive_mission_connection
- `artifacts/api-server/src/routes/missions.ts:163` — `directive.id`: Assigns a primary user/day mission linked to the persisted Directive. [fingerprint verified]
- `lib/db/src/schema/missions.ts:19` — `missions_primary_user_date_unique`: Database declaration protects one primary mission per user/day. [fingerprint verified]
- `lib/db/src/schema/directives.ts:27` — `directives_user_date_unique`: Canonical per-user/day snapshot and primary-mission association. [fingerprint verified]

### missions
- `artifacts/api-server/src/routes/missions.ts:163` — `directive.id`: Assigns a primary user/day mission linked to the persisted Directive. [fingerprint verified]
- `artifacts/api-server/src/routes/missions.ts:249` — `already_completed`: Duplicate requests return zero additional XP. [fingerprint verified]
- `artifacts/vital-sync/src/pages/missions.tsx:3` — `useGetMissions`: Web mission list. [fingerprint verified]
- `artifacts/vital-sync-mobile/app/(tabs)/index.tsx:3` — `useCompleteMission`: Mobile completion consumer. [fingerprint verified]

### xp
- `artifacts/api-server/src/routes/missions.ts:245` — `for("update")`: Locked profile and conditional mission update prevent duplicate mission rewards. [fingerprint verified]
- `artifacts/api-server/src/routes/profile.ts:9` — `getLevelInfo`: Level thresholds and progression helpers. [fingerprint verified]
- `artifacts/api-server/src/routes/badges.ts:27` — `userId`: Scoped reward unlocks. [fingerprint verified]

### streaks
- `artifacts/api-server/src/routes/missions.ts:287` — `streakRecovered`: Streak and recovery calculation. [fingerprint verified]
- `artifacts/api-server/src/routes/streak-freeze.ts:11` — `userId`: Authenticated manual Shield route. [fingerprint verified]
- `artifacts/vital-sync/src/pages/dashboard.tsx:74` — `getTimeUntilMidnight`: Remaining local-midnight deadline UI is a limitation, not a UTC source-rule change. [fingerprint verified]

### challenges
- `artifacts/api-server/src/routes/challenges.ts:72` — `userId`: User challenge routes. [fingerprint verified]
- `lib/db/src/schema/challenges.ts:17` — `challengeDaysTable`: Challenge day data model. [fingerprint verified]
- `artifacts/vital-sync/src/pages/challenges.tsx:2` — `useGetChallenges`: Web consumer. [fingerprint verified]
- `artifacts/vital-sync-mobile/app/challenges.tsx:11` — `useGetChallenges`: Mobile consumer. [fingerprint verified]

### boss_battles
- `artifacts/api-server/src/routes/boss-battles.ts:45` — `userId`: Scoped boss-battle routes. [fingerprint verified]
- `lib/db/src/schema/boss-battles.ts:3` — `bossBattlesTable`: Battle progress model. [fingerprint verified]
- `artifacts/vital-sync/src/pages/dashboard.tsx:4` — `useCheckInBossBattle`: Active web battle consumer. [fingerprint verified]

### squad_real_activity
- `artifacts/api-server/src/routes/squads.ts:44` — `getMemberIds`: Loads active user identities from real memberships. [fingerprint verified]
- `artifacts/api-server/src/routes/squads.ts:21` — `COMPLETION_TARGET`: Member completion ratios drive real group streak. [fingerprint verified]

### squad_authorization
- `artifacts/api-server/src/routes/index.ts:33` — `router.use(requireAuth)`: The authentication middleware precedes all mounted product routers. [fingerprint verified]
- `artifacts/api-server/src/routes/squads.ts:5` — `AuthedRequest`: Routes consume authenticated identity. [fingerprint verified]

### squad_privacy
- `artifacts/api-server/src/routes/squads.ts:6` — `filterVisibleSquads`: Discovery and leaderboard filter visibility before computing member activity. [fingerprint verified]
- `artifacts/api-server/src/routes/squad-visibility.ts:15` — `isSquadVisibleToUser`: Explicit public-or-active-member policy. [fingerprint verified]

### squad_invites
- `artifacts/api-server/src/routes/squads.ts:261` — `squad.joinMethod !== "open"`: Join handler rejects non-open groups. [fingerprint verified]
- `lib/db/src/schema/squads.ts:14` — `joinCode`: A field is not an invitation flow. [fingerprint verified]

### squad_roles
- `lib/db/src/schema/user-squad.ts:7` — `default("member")`: Stored membership role. [fingerprint verified]
- `artifacts/api-server/src/routes/squads.ts:276` — `role: "member"`: Joining does not implement administrative operations. [fingerprint verified]

### squad_challenges
- `lib/db/src/schema/challenges.ts:5` — `challengesTable`: No squad linkage in challenge schema. [fingerprint verified]
- `artifacts/api-server/src/routes/squads.ts:6` — `filterVisibleSquads`: Discovery and leaderboard filter visibility before computing member activity. [fingerprint verified]

### squads
- `artifacts/api-server/src/routes/squads.ts:6` — `filterVisibleSquads`: Discovery and leaderboard filter visibility before computing member activity. [fingerprint verified]
- `artifacts/vital-sync/src/pages/squad.tsx:3` — `useGetMySquad`: Web consumer. [fingerprint verified]
- `artifacts/vital-sync-mobile/app/squad.tsx:11` — `useGetMySquad`: Mobile consumer. [fingerprint verified]

### ai_coach
- `artifacts/api-server/src/routes/coach.ts:108` — `contextBlock`: Prompt includes profile, onboarding, recent missions, Directive and its Alignment snapshot; not detailed workout/meal/recovery history. [fingerprint verified]
- `artifacts/api-server/src/routes/coach.ts:141` — `"/coach/brief"`: Deterministic short brief, not proactive ambient intelligence. [fingerprint verified]
- `artifacts/vital-sync/src/pages/coach.tsx:52` — `sendMessage`: Web Coach UI. [fingerprint verified]
- `artifacts/vital-sync-mobile/app/(tabs)/coach.tsx:83` — `coach/message`: Native Coach sends authenticated messages. [fingerprint verified]

### ai_coach_context
- `artifacts/api-server/src/routes/coach.ts:108` — `contextBlock`: Prompt includes profile, onboarding, recent missions, Directive and its Alignment snapshot; not detailed workout/meal/recovery history. [fingerprint verified]

Sub-capabilities (see referenced areas' source evidence):
- profile_onboarding: **IMPLEMENTED** — Goals, preferences, equipment, recovery priority and injuries. Evidence areas: ai_coach_context.
- missions_progress: **IMPLEMENTED** — Recent missions, XP, level, rank and streak. Evidence areas: ai_coach_context.
- directive_alignment_snapshot: **IMPLEMENTED** — Current persisted Directive plus saved score/confidence. Evidence areas: ai_coach_context.
- training_history: **MISSING** — No detailed workout/sets/loads/PR context feed. Evidence areas: ai_coach_context.
- nutrition_history: **MISSING** — No detailed meals/macros history feed. Evidence areas: ai_coach_context.
- recovery_history: **MISSING** — No detailed sleep/readiness history feed. Evidence areas: ai_coach_context.
- adaptive_coaching: **PARTIAL** — Contextual chat/brief is not a closed-loop training prescription engine. Evidence areas: ai_coach_context.

### analytics
- `artifacts/api-server/src/routes/analytics.ts:70` — `validateAnalyticsProperties`: Validated event allowlists, server-owned user identity, dedupe, summary and restricted export. [fingerprint verified]
- `artifacts/api-server/src/routes/analytics.ts:145` — `reserveAnalyticsRateLimit`: In-memory buckets are not cross-instance rate limiting. [fingerprint verified]
- `lib/api-client-react/src/analytics.ts:3` — `ANALYTICS_EVENT_NAMES`: Shared web/native event identity and collection. [fingerprint verified]
- `artifacts/vital-sync/src/App.tsx:203` — `"landing_viewed"`: Actual acquisition and route-level Alignment/product event emission, not only an event vocabulary. [fingerprint verified]
- `lib/db/src/schema/analytics-events.ts:5` — `analyticsEventsTable`: Stored event identity, version and properties. [fingerprint verified]

Sub-capabilities (see referenced areas' source evidence):
- schema_validation_allowlists: **IMPLEMENTED** — Event schema plus bounded scalar per-event property allowlists. Evidence areas: analytics, directive_engine, missions, squads, ai_coach.
- anonymous_identity: **IMPLEMENTED** — Anonymous identifier persisted by platform storage adapter. Evidence areas: analytics, directive_engine, missions, squads, ai_coach.
- authenticated_identity: **IMPLEMENTED** — Server-derived identity, not client-supplied ownership. Evidence areas: analytics, directive_engine, missions, squads, ai_coach.
- session_identity: **IMPLEMENTED** — Session ID stored with events. Evidence areas: analytics, directive_engine, missions, squads, ai_coach.
- dedupe: **IMPLEMENTED** — Batch and DB event-ID dedupe. Evidence areas: analytics, directive_engine, missions, squads, ai_coach.
- product_events: **IMPLEMENTED** — Mission/training/nutrition/recovery and other named core-loop events. Evidence areas: analytics, directive_engine, missions, squads, ai_coach.
- acquisition_events: **IMPLEMENTED** — Landing/signup/activation instrumentation; not attribution analysis. Evidence areas: analytics, directive_engine, missions, squads, ai_coach.
- alignment_events: **IMPLEMENTED** — alignment_viewed allowlist/client event. Evidence areas: analytics, directive_engine, missions, squads, ai_coach.
- directive_events: **IMPLEMENTED** — Server lifecycle events plus client viewing event. Evidence areas: analytics, directive_engine, missions, squads, ai_coach.
- mission_events: **IMPLEMENTED** — View/start/completion instrumentation. Evidence areas: analytics, directive_engine, missions, squads, ai_coach.
- squad_events: **IMPLEMENTED** — View/join instrumentation. Evidence areas: analytics, directive_engine, missions, squads, ai_coach.
- coach_events: **IMPLEMENTED** — View/message instrumentation. Evidence areas: analytics, directive_engine, missions, squads, ai_coach.
- export: **IMPLEMENTED** — Authenticated restricted export route. Evidence areas: analytics, directive_engine, missions, squads, ai_coach.
- aggregation: **IMPLEMENTED** — Summary endpoint; not a cohort-analysis engine. Evidence areas: analytics, directive_engine, missions, squads, ai_coach.
- retention_cohort_logic: **MISSING** — No full retention/cohort computation engine found; belongs to separate Workflow 03 analysis. Evidence areas: analytics, directive_engine, missions, squads, ai_coach.
- privacy_retention_policy: **PARTIAL** — Property minimization/validation and request event-age bound exist; no stored-event purge or full retention enforcement found. Evidence areas: analytics, directive_engine, missions, squads, ai_coach.
- shared_rate_limiting: **MISSING** — In-memory buckets are process-local, not cross-instance shared limits. Evidence areas: analytics, directive_engine, missions, squads, ai_coach.

### monetization
- `artifacts/api-server/src/routes/stripe.ts:89` — `stripe.checkout.sessions.create`: Subscription checkout is implemented. [fingerprint verified]
- `artifacts/api-server/src/webhookHandlers.ts:9` — `processWebhook`: Signature verification is conditional on configured signing secret; fallback parses JSON. [fingerprint verified]

### web_push
- `artifacts/api-server/src/routes/push.ts:138` — `"/push/subscribe"`: Persists user-owned subscription. [fingerprint verified]
- `artifacts/vital-sync/src/hooks/use-push-notifications.tsx:136` — `usePushNotifications`: Browser subscription/permission lifecycle. [fingerprint verified]
- `artifacts/api-server/src/lib/reminderScheduler.ts:92` — `checkAndSendReminder`: Server reminder scheduler. [fingerprint verified]

### mobile_push
- `artifacts/api-server/src/routes/push.ts:201` — `"/push/expo-token"`: Authenticated native token endpoints. [fingerprint verified]
- `artifacts/vital-sync-mobile/hooks/useStreakNotifications.ts:93` — `registerExpoPushToken`: Device permission, token and local reminder lifecycle. [fingerprint verified]

### mobile
- `artifacts/vital-sync-mobile/app/_layout.tsx:11` — `setAuthTokenGetter`: Shared API client receives Clerk bearer tokens. [fingerprint verified]
- `artifacts/vital-sync-mobile/app/(tabs)/_layout.tsx:3` — `Tabs`: Mobile navigation. [fingerprint verified]
- `artifacts/vital-sync-mobile/app/(tabs)/index.tsx:3` — `useCompleteMission`: Core daily completion consumer. [fingerprint verified]

### apple_health
- `artifacts/vital-sync-mobile/package.json:5` — `expo`: Native dependency boundary. [fingerprint verified]
- `artifacts/vital-sync-mobile/app.json:2` — `expo`: Native app configuration. [fingerprint verified]

### wearables
- `artifacts/vital-sync-mobile/package.json:26` — `devDependencies`: Native dependency inventory. [fingerprint verified]
- `lib/db/src/schema/index.ts:1` — `export`: Product persistence inventory. [fingerprint verified]

### performance_context
- `lib/db/src/schema/workouts.ts:5` — `workoutsTable`: Session fields are name, duration, type, notes and timestamp; no sets, reps, loads, RPE or PR model. [fingerprint verified]
- `artifacts/api-server/src/routes/coach.ts:108` — `contextBlock`: Prompt includes profile, onboarding, recent missions, Directive and its Alignment snapshot; not detailed workout/meal/recovery history. [fingerprint verified]

### adaptive_intelligence
- `artifacts/api-server/src/routes/alignment.ts:302` — `getAlignmentV2`: Computes user-scoped pillar scores, sufficiency and confidence. [fingerprint verified]
- `artifacts/api-server/src/services/directives.ts:97` — `getOrCreateDailyDirective`: Persists the first bounded daily decision using Alignment and a per-user/day conflict guard. [fingerprint verified]
- `artifacts/api-server/src/routes/missions.ts:163` — `directive.id`: Assigns a primary user/day mission linked to the persisted Directive. [fingerprint verified]
- `lib/db/src/schema/workouts.ts:5` — `workoutsTable`: Session fields are name, duration, type, notes and timestamp; no sets, reps, loads, RPE or PR model. [fingerprint verified]

### ambient_ai_brief
- `artifacts/api-server/src/routes/coach.ts:141` — `"/coach/brief"`: Request-driven brief only. [fingerprint verified]
- `artifacts/api-server/src/lib/reminderScheduler.ts:146` — `setInterval`: Reminder scheduling is not ambient AI. [fingerprint verified]

### keep_the_promise
- `artifacts/api-server/src/routes/missions.ts:287` — `streakRecovered`: One missed-day recovery. [fingerprint verified]
- `artifacts/api-server/src/services/directives.ts:97` — `getOrCreateDailyDirective`: Persists the first bounded daily decision using Alignment and a per-user/day conflict guard. [fingerprint verified]
- `lib/db/src/schema/workouts.ts:5` — `workoutsTable`: Session fields are name, duration, type, notes and timestamp; no sets, reps, loads, RPE or PR model. [fingerprint verified]
