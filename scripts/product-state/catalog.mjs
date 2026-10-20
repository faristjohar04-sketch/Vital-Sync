// Human-reviewed capability boundaries, not a feature-name detector.
// The exporter trusts these conclusions ONLY while their audited evidence
// fingerprints match. Re-audit changed code before renewing the audit seal.
const R = (name, anchor, reason) => E(`artifacts/api-server/src/routes/${name}.ts`, anchor, reason);
const S = (name, anchor, reason) => E(`lib/db/src/schema/${name}.ts`, anchor, reason);
const W = (name, anchor, reason) => E(`artifacts/vital-sync/src/pages/${name}.tsx`, anchor, reason);
const M = (name, anchor, reason) => E(`artifacts/vital-sync-mobile/app/${name}.tsx`, anchor, reason);
const E = (path, anchor, reason) => ({ path, anchor, reason });
const A = (id, status, summary, evidence, options = {}) => ({
  id, status, summary, evidence, ...options,
});
const alignment = R("alignment", "getAlignmentV2", "Computes user-scoped pillar scores, sufficiency and confidence.");
const directive = E("artifacts/api-server/src/services/directives.ts", "getOrCreateDailyDirective", "Persists the first bounded daily decision using Alignment and a per-user/day conflict guard.");
const mission = R("missions", "directive.id", "Assigns a primary user/day mission linked to the persisted Directive.");
const coach = R("coach", "contextBlock", "Prompt includes profile, onboarding, recent missions, Directive and its Alignment snapshot; not detailed workout/meal/recovery history.");
const workout = R("workouts", '"/workouts"', "User-scoped session logging and deletion; no set/exercise performance model.");
const trainingModel = S("workouts", "workoutsTable", "Session fields are name, duration, type, notes and timestamp; no sets, reps, loads, RPE or PR model.");
const nutrition = R("meals", '"/meals"', "Stores user-scoped meals with calories and macronutrients and meal check-ins.");
const recovery = R("recovery", "computeRecoveryScoreV2", "Manual sleep/readiness/mobility check-ins are scored; this is not wearable readiness.");
const squad = R("squads", "filterVisibleSquads", "Discovery and leaderboard filter visibility before computing member activity.");
const auth = E("artifacts/api-server/src/routes/index.ts", "router.use(requireAuth)", "The authentication middleware precedes all mounted product routers.");
const analytics = R("analytics", "validateAnalyticsProperties", "Validated event allowlists, server-owned user identity, dedupe, summary and restricted export.");
const ownership = E("lib/db/migrations/0003_security_foundation.sql", "NOT VALID", "Precondition-guarded, legacy-safe ownership checks plus parent foreign keys and membership uniqueness.");
const directiveSchema = S("directives", "directives_user_date_unique", "Canonical per-user/day snapshot and primary-mission association.");
const deepMissing = { absence: true };

export const areas = [
  A("authentication", "IMPLEMENTED", "Clerk middleware, protected product routes, web and native sign-in. Source implementation does not establish production sign-in behavior.", [
    E("artifacts/api-server/src/app.ts", "clerkMiddleware", "Clerk identity is installed before the API router."),
    auth, E("artifacts/api-server/src/middlewares/requireAuth.ts", "PUBLIC_PATHS", "Only explicit public paths bypass Clerk; missing identity returns 401."),
    M("(auth)/sign-in", "useSignIn", "Native sign-in consumes Clerk."),
  ]),
  A("user_scoping", "IMPLEMENTED", "Authenticated identity scopes the inspected profile, mission, workout, meal, recovery and analytics flows; not a proof of every possible cross-user path.", [
    auth, R("profile", "getOrCreateProfile", "Profile lookup is keyed to authenticated Clerk identity."),
    workout, nutrition, recovery, analytics,
  ]),
  A("database_integrity", "PARTIAL", "Security migration protects new ownership writes and validates parent FKs; legacy nullable ownership is intentionally retained, not fully remediated. Production constraints are separately inspected.", [ownership, S("profile", "clerkId", "Source schema retains legacy nullable identity."), S("user-squad", "userId", "Legacy membership ownership remains nullable.")]),
  A("training", "IMPLEMENTED", "Basic session tracking is connected to web, mobile, XP and Alignment.", [
    workout, trainingModel, W("workouts", "useGetWorkouts", "Web consumes workout data."),
    M("(tabs)/train", "useGetWorkouts", "Native training consumes workout data."), alignment,
  ]),
  A("training_depth", "PARTIAL", "Session summaries exist; structured exercises, sets, reps, external load and performance history are absent.", [workout, trainingModel], deepMissing),
  A("training_load", "MISSING", "No substantive volume/intensity/fatigue load model found in the audited implementation.", [trainingModel, alignment], deepMissing),
  A("progressive_overload", "MISSING", "No measured progression engine or adjusted training prescription found.", [trainingModel, workout], deepMissing),
  A("personal_records", "MISSING", "No structured PR or one-rep-max model found.", [trainingModel], deepMissing),
  A("rpe", "MISSING", "No structured RPE/RIR input or model found; free-text notes are not RPE tracking.", [trainingModel], deepMissing),
  A("nutrition", "IMPLEMENTED", "Meal logging includes calories, protein, carbs, fat and adherence check-ins; goals and hydration are separate connected routes.", [nutrition, S("meals", "protein", "Macro fields are persisted."), R("water", "userId", "Hydration is user-scoped."), R("goals", "getOrCreateGoals", "Per-user targets feed adherence scoring."), W("meals", "useGetMeals", "Web meal consumer."), M("(tabs)/nutrition", "useGetMeals", "Mobile meal consumer.")]),
  A("nutrition_intelligence", "PARTIAL", "Goal adherence feeds Alignment; no full longitudinal or adaptive nutrition-prescription engine found.", [nutrition, alignment], deepMissing),
  A("recovery", "IMPLEMENTED", "Manual sleep, energy, soreness, stress and mobility check-ins produce a bounded recovery score/state and feed Alignment.", [recovery, S("recovery-logs", "sleepHours", "Manual recovery measurements are persisted."), W("recovery", "useGetRecovery", "Web recovery consumer."), M("recovery", "useGetRecovery", "Native recovery consumer.")]),
  A("recovery_adaptation", "PARTIAL", "Recovery influences the daily Directive and compatible mission category, not detailed workout prescription or load adjustment.", [recovery, alignment, directive, mission]),
  A("alignment", "IMPLEMENTED", "V2 combines training/nutrition/recovery at weights 0.30/0.35/0.35 with missing-data redistribution and confidence. Daily Directive persists a snapshot, not a complete independent Alignment history store.", [alignment, R("alignment", "redistributeWeights", "Missing pillars are excluded rather than treated as real zero measurements."), directiveSchema, W("dashboard", "useGetAlignment", "Web consumer."), M("recovery", "useGetAlignment", "Native consumer.")]),
  A("directive_engine", "IMPLEMENTED", "Six deterministic outcomes, confidence, low-data fallback, daily persistence and lifecycle events are connected. Not an LLM-selected Directive.", [directive, directiveSchema, E("lib/db/migrations/0002_directives.sql", "CREATE TABLE", "Directive migration exists in source; application is checked separately by environment."), R("directives", '"/directives/today"', "Authenticated daily route."), W("dashboard", "useGetTodayDirective", "Web consumer."), M("(tabs)/index", "useGetTodayDirective", "Native consumer.")], { requiresDirectiveSchema: true }),
  A("directive_mission_connection", "IMPLEMENTED", "Directive-compatible selection, primary mission link and per-user/day uniqueness connect recommendation to action.", [mission, S("missions", "missions_primary_user_date_unique", "Database declaration protects one primary mission per user/day."), directiveSchema], { requiresDirectiveSchema: true }),
  A("missions", "IMPLEMENTED", "Daily scoped primary missions, onboarding personalization, completion and celebrations connect to XP and streaks.", [mission, R("missions", "already_completed", "Duplicate requests return zero additional XP."), W("missions", "useGetMissions", "Web mission list."), M("(tabs)/index", "useCompleteMission", "Mobile completion consumer.")], { requiresDirectiveSchema: true }),
  A("xp", "IMPLEMENTED", "Mission XP is awarded with a locked profile in a transaction; level/identity helpers and badges consume progression. This does not imply every unrelated XP-awarding route is concurrency-hardened.", [R("missions", 'for("update")', "Locked profile and conditional mission update prevent duplicate mission rewards."), R("profile", "getLevelInfo", "Level thresholds and progression helpers."), R("badges", "userId", "Scoped reward unlocks.")]),
  A("streaks", "IMPLEMENTED", "UTC mission completion updates streak, with one-missed-day Shield recovery subject to seven-day cooldown; some client deadlines still use local midnight.", [R("missions", "streakRecovered", "Streak and recovery calculation."), R("streak-freeze", "userId", "Authenticated manual Shield route."), W("dashboard", "getTimeUntilMidnight", "Remaining local-midnight deadline UI is a limitation, not a UTC source-rule change.")]),
  A("challenges", "PARTIAL", "Challenge templates and user-scoped progress/check-ins exist; not a comprehensive adaptive challenge system.", [R("challenges", "userId", "User challenge routes."), S("challenges", "challengeDaysTable", "Challenge day data model."), W("challenges", "useGetChallenges", "Web consumer."), M("challenges", "useGetChallenges", "Mobile consumer.")]),
  A("boss_battles", "IMPLEMENTED", "User boss-battle progress and check-in/reward behavior are connected to the dashboard.", [R("boss-battles", "userId", "Scoped boss-battle routes."), S("boss-battles", "bossBattlesTable", "Battle progress model."), W("dashboard", "useCheckInBossBattle", "Active web battle consumer.")]),
  A("squad_real_activity", "IMPLEMENTED", "Actual active member missions/workouts determine counts, completion, streak and weekly XP; empty squads remain empty.", [R("squads", "getMemberIds", "Loads active user identities from real memberships."), R("squads", "COMPLETION_TARGET", "Member completion ratios drive real group streak.")]),
  A("squad_authorization", "IMPLEMENTED", "Squad APIs are behind Clerk middleware and derive user identity server-side; management roles are not implied.", [auth, R("squads", "AuthedRequest", "Routes consume authenticated identity.")]),
  A("squad_privacy", "IMPLEMENTED", "Private squads require active membership; inactive squads are excluded and visibility filtering precedes aggregates in discovery/leaderboard.", [squad, E("artifacts/api-server/src/routes/squad-visibility.ts", "isSquadVisibleToUser", "Explicit public-or-active-member policy.")]),
  A("squad_invites", "MISSING", "Schema has join-method/code fields, but only open public joining is implemented; no invite lifecycle or acceptance route found.", [R("squads", 'squad.joinMethod !== "open"', "Join handler rejects non-open groups."), S("squads", "joinCode", "A field is not an invitation flow.")], deepMissing),
  A("squad_roles", "PARTIAL", "Owner/admin/member schema vocabulary exists; ordinary joins set member role. No owner/admin management authorization UI/API lifecycle found.", [S("user-squad", 'default("member")', "Stored membership role."), R("squads", 'role: "member"', "Joining does not implement administrative operations.")], deepMissing),
  A("squad_challenges", "MISSING", "Generic challenges are not linked to squads; no squad-specific challenge lifecycle found.", [S("challenges", "challengesTable", "No squad linkage in challenge schema."), squad], deepMissing),
  A("squads", "PARTIAL", "Real activity, open-group joining, authentication and private visibility exist; invites, role administration and squad-specific challenges are incomplete.", [squad, W("squad", "useGetMySquad", "Web consumer."), M("squad", "useGetMySquad", "Mobile consumer.")], deepMissing),
  A("ai_coach", "IMPLEMENTED", "Authenticated LLM chat and a deterministic brief endpoint exist with web/mobile consumers.", [coach, R("coach", '"/coach/brief"', "Deterministic short brief, not proactive ambient intelligence."), W("coach", "sendMessage", "Web Coach UI."), M("(tabs)/coach", "coach/message", "Native Coach sends authenticated messages.")]),
  A("ai_coach_context", "PARTIAL", "Connected: profile/onboarding, XP/level/rank/streak, recent missions, Directive and Alignment snapshot. Missing: detailed workout, nutrition, recovery histories and PRs; not fully fitness-context-aware.", [coach]),
  A("analytics", "PARTIAL", "First-party collection, anonymous/authenticated/session identity, allowlisted scalar props, DB dedupe, product events, summary and restricted export exist. Rate limiting is process-local; no shared limiter, full cohort engine or automated retention purge found.", [analytics, R("analytics", "reserveAnalyticsRateLimit", "In-memory buckets are not cross-instance rate limiting."), E("lib/api-client-react/src/analytics.ts", "ANALYTICS_EVENT_NAMES", "Shared web/native event identity and collection."), E("artifacts/vital-sync/src/App.tsx", '"landing_viewed"', "Actual acquisition and route-level Alignment/product event emission, not only an event vocabulary."), S("analytics-events", "analyticsEventsTable", "Stored event identity, version and properties.")], deepMissing),
  A("monetization", "PARTIAL", "Stripe products/subscription lookup, checkout and portal plus webhook handling exist. Production billing, signature configuration and customer conversion are not verified; missing-secret webhook fallback needs explicit caution.", [R("stripe", "stripe.checkout.sessions.create", "Subscription checkout is implemented."), E("artifacts/api-server/src/webhookHandlers.ts", "processWebhook", "Signature verification is conditional on configured signing secret; fallback parses JSON.")]),
  A("web_push", "IMPLEMENTED", "Authenticated scoped subscription/rotation/unsubscribe and server reminders exist; real browser delivery is not verified by source or mocked tests.", [R("push", '"/push/subscribe"', "Persists user-owned subscription."), E("artifacts/vital-sync/src/hooks/use-push-notifications.tsx", "usePushNotifications", "Browser subscription/permission lifecycle."), E("artifacts/api-server/src/lib/reminderScheduler.ts", "checkAndSendReminder", "Server reminder scheduler.")]),
  A("mobile_push", "IMPLEMENTED", "Expo remote token ownership and authenticated opt-in/out plus native local scheduled reminders are connected. Device delivery is not production-verified.", [R("push", '"/push/expo-token"', "Authenticated native token endpoints."), E("artifacts/vital-sync-mobile/hooks/useStreakNotifications.ts", "registerExpoPushToken", "Device permission, token and local reminder lifecycle.")]),
  A("mobile", "IMPLEMENTED", "Existing Expo app includes auth, onboarding, five tabs and recovery/challenge/squad/profile/reward surfaces. Source coverage is not App Store or physical-device verification.", [M("_layout", "setAuthTokenGetter", "Shared API client receives Clerk bearer tokens."), M("(tabs)/_layout", "Tabs", "Mobile navigation."), M("(tabs)/index", "useCompleteMission", "Core daily completion consumer.")]),
  A("apple_health", "MISSING", "No HealthKit native bridge, health entitlement, permission flow or ingestion pipeline found in the audited product.", [E("artifacts/vital-sync-mobile/package.json", "expo", "Native dependency boundary."), E("artifacts/vital-sync-mobile/app.json", "expo", "Native app configuration.")], deepMissing),
  A("wearables", "MISSING", "No meaningful Health Connect, Garmin, Fitbit, Oura or wearable metric ingestion/adapters found.", [E("artifacts/vital-sync-mobile/package.json", "devDependencies", "Native dependency inventory."), E("lib/db/src/schema/index.ts", "export", "Product persistence inventory.")], deepMissing),
  A("performance_context", "MISSING", "No substantive strength/endurance/PR/load performance-context model found beyond session summaries.", [trainingModel, coach], deepMissing),
  A("adaptive_intelligence", "PARTIAL", "Bounded daily Directive and mission-category selection adapt to available Alignment evidence. No closed-loop program/load progression based on performance feedback found.", [alignment, directive, mission, trainingModel], deepMissing),
  A("ambient_ai_brief", "PARTIAL", "Coach brief endpoint exists; proactive ambient sensing, scheduled AI brief generation and delivery are not established.", [R("coach", '"/coach/brief"', "Request-driven brief only."), E("artifacts/api-server/src/lib/reminderScheduler.ts", "setInterval", "Reminder scheduling is not ambient AI.")], deepMissing),
  A("keep_the_promise", "PARTIAL", "Streak maintenance, Shield recovery, return cues and recovery-sensitive Directive exist. A distinct fatigue-aware training-consistency engine is not implemented.", [R("missions", "streakRecovered", "One missed-day recovery."), directive, trainingModel], deepMissing),
];

const C = (from, to, status, summary, evidence) => ({ id: `${from}__${to}`, from, to, status, summary, evidence });
export const connections = [
  C("training", "alignment", "CONNECTED", "Workout count/session evidence feeds the training pillar, not detailed training load.", [alignment, workout]),
  C("nutrition", "alignment", "CONNECTED", "Meal macros/check-ins, hydration and goals feed nutrition scoring.", [alignment, nutrition]),
  C("recovery", "alignment", "CONNECTED", "Manual recovery observations feed the recovery pillar.", [alignment, recovery]),
  C("training", "recovery", "PARTIAL", "Combined downstream by Alignment/Directive; no direct session-load-to-recovery calculation found.", [alignment, recovery, trainingModel]),
  C("nutrition", "recovery", "PARTIAL", "Hydration is exposed with recovery; no measured macro-to-recovery readiness model.", [recovery, nutrition]),
  C("sleep", "recovery", "CONNECTED", "Manually logged sleep contributes to recovery scoring.", [recovery, alignment]),
  C("sleep", "performance", "MISSING", "No performance outcome model consuming sleep found.", [trainingModel, recovery]),
  C("alignment", "directive", "CONNECTED", "Current per-user Alignment evidence selects a bounded daily decision.", [alignment, directive]),
  C("directive", "mission", "CONNECTED", "Primary mission selection and association use the persisted Directive.", [directive, mission]),
  C("mission", "xp", "CONNECTED", "Conditional completion and locked profile update award XP transactionally.", [R("missions", 'for("update")', "Mission reward transaction.")]),
  C("mission", "streak", "CONNECTED", "Successful scoped completion updates UTC-day streak and Shield state.", [R("missions", "newStreak", "Streak update in mission transaction.")]),
  C("directive", "analytics", "CONNECTED", "Lifecycle event persistence and web/native viewing events exist.", [directive, E("lib/api-client-react/src/analytics.ts", "directive_viewed", "Shared client event.")]),
  C("directive", "ai_coach", "CONNECTED", "Prompt receives current persisted Directive and reason.", [coach]),
  C("training", "ai_coach", "PARTIAL", "Onboarding training preferences and aggregate Alignment snapshot are not detailed training session history.", [coach, trainingModel]),
  C("nutrition", "ai_coach", "PARTIAL", "Onboarding nutrition goal and aggregate Alignment snapshot, not meal/macro history.", [coach]),
  C("recovery", "ai_coach", "PARTIAL", "Onboarding recovery priority and snapshot, not current sleep/readiness history.", [coach]),
  C("alignment", "ai_coach", "CONNECTED", "Prompt receives the Directive's saved Alignment score and confidence, not a full live pillar/history feed.", [coach]),
  C("squad_activity", "real_user_actions", "CONNECTED", "Active members' actual completed missions and logged workouts drive activity.", [squad, R("squads", "getMemberIds", "Member-scoped source actions.")]),
  C("progress", "program_adjustment", "MISSING", "No measured progression-to-program-adjustment flow found.", [trainingModel, workout]),
  C("recovery", "workout_recommendation", "PARTIAL", "Recovery can change Directive and mission category, not prescribe measured workout details.", [alignment, directive, mission]),
  C("training_load", "fatigue_recovery", "MISSING", "No load/fatigue model or corresponding recovery consumer found.", [trainingModel, recovery]),
];

export const historicalFindings = [
  { finding: "Squad routes unauthenticated", area: "squad_authorization", classification: "RESOLVED" },
  { finding: "Private Squad privacy broken", area: "squad_privacy", classification: "RESOLVED" },
  { finding: "Database integrity entirely broken", area: "database_integrity", classification: "SUPERSEDED" },
  { finding: "Directive Engine missing", area: "directive_engine", classification: "RESOLVED" },
  { finding: "Directive to Mission missing", area: "directive_mission_connection", classification: "RESOLVED" },
  { finding: "Analytics missing", area: "analytics", classification: "SUPERSEDED" },
  { finding: "Per-user scoping missing", area: "user_scoping", classification: "RESOLVED" },
];

export const roadmap = [
  ["analytics_hardening", "analytics", "IN_PROGRESS"],
  ["stage_3_25_alignment_directive_mission", "directive_mission_connection", "IMPLEMENTED"],
  ["stage_3_5_squads", "squads", "IN_PROGRESS"],
  ["stage_4_apple_health", "apple_health", "NOT_STARTED"],
  ["stage_5_training_depth", "training_depth", "NOT_STARTED"],
  ["stage_6_performance_context", "performance_context", "NOT_STARTED"],
  ["stage_7_adaptive_intelligence", "adaptive_intelligence", "IN_PROGRESS"],
  ["stage_8_keep_the_promise", "keep_the_promise", "IN_PROGRESS"],
];

export const claimSafety = [
  ["Gamified consistency", "safe", ["missions", "xp", "streaks"], "Source supports the loop; no retention efficacy claim."],
  ["Track training, nutrition and recovery", "safe", ["training", "nutrition", "recovery"], "Session/manual tracking, not deep performance or wearable data."],
  ["See how training, nutrition and recovery line up", "safe", ["alignment"], "V2 supports pillar scoring with data-sufficiency qualifications."],
  ["Get a daily Directive based on Alignment", "qualifier_required", ["directive_engine", "directive_mission_connection"], "Implemented in source/development; production schema prerequisites are missing."],
  ["AI Coach knows your fitness context", "qualifier_required", ["ai_coach_context"], "Limited onboarding/profile/mission and Directive snapshot context, not full logs."],
  ["Adaptive workout programming", "unsafe", ["progressive_overload", "adaptive_intelligence"], "Bounded daily priorities are not structured adaptive programming."],
  ["Real Squad accountability", "qualifier_required", ["squads", "squad_real_activity"], "Real group activity exists; invite/role-management/challenge depth is incomplete."],
  ["Wearable-based readiness", "unsafe", ["apple_health", "wearables"], "Manual check-ins are not wearable readings."],
];

// Fine-grained boundaries inherit the parent area's source references. Absence/
// partial conclusions additionally require the entire reviewed inventory to match.
export const breakdowns = {
  nutrition: [
    ["meal_logging", "IMPLEMENTED", "User-scoped create/list/delete; recent list limited to 50, not a longitudinal intelligence engine."],
    ["calories", "IMPLEMENTED", "Persisted meal field."],
    ["protein", "IMPLEMENTED", "Persisted meal field."],
    ["carbs", "IMPLEMENTED", "Persisted meal field."],
    ["fat", "IMPLEMENTED", "Persisted meal field."],
    ["hydration", "IMPLEMENTED", "Scoped water logs and daily goal consumption."],
    ["targets", "IMPLEMENTED", "Per-user goals route."],
    ["goal_adherence", "IMPLEMENTED", "Meal check-ins and goal evidence feed scoring."],
    ["alignment_integration", "IMPLEMENTED", "Nutrition evidence feeds weighted pillar."],
    ["ai_coach_integration", "PARTIAL", "Onboarding preferences and saved Alignment snapshot, not meal history."],
    ["trend_history_intelligence", "PARTIAL", "Recent logs exist; no adaptive longitudinal prescription engine found."],
  ],
  recovery: [
    ["calculation", "IMPLEMENTED", "Bounded V2 score from manual inputs."],
    ["checkins", "IMPLEMENTED", "Current-day get/create/update."],
    ["sleep", "IMPLEMENTED", "Manual hours/morning-feel, not wearable sleep staging."],
    ["readiness_presentation", "IMPLEMENTED", "Web/native recovery score presentation."],
    ["history_trends", "PARTIAL", "Dated rows persist; inspected recovery routes expose current-day state, not a trend-analysis API."],
    ["alignment_integration", "IMPLEMENTED", "Recovery pillar is weighted by Alignment."],
    ["mission_integration", "PARTIAL", "Indirect via Alignment and Directive category, not exercise/load prescription."],
    ["directive_integration", "IMPLEMENTED", "Readiness evidence can select bounded recovery priority."],
    ["workout_adaptation", "MISSING", "No measured load or detailed workout adjustment model."],
    ["ai_coach_context", "PARTIAL", "Recovery priority and Directive snapshot, not current detailed readiness/history."],
  ],
  alignment: [
    ["v2_calculation", "IMPLEMENTED", "Training/nutrition/recovery weighted 0.30/0.35/0.35."],
    ["missing_data", "IMPLEMENTED", "Available-pillar redistribution and confidence/sufficiency; missing evidence is not measured zero."],
    ["persistence", "PARTIAL", "Daily Directive stores an Alignment snapshot; no complete independent Alignment time series model."],
    ["web_mobile", "IMPLEMENTED", "Both clients consume score/pillars."],
    ["analytics", "IMPLEMENTED", "Allowlisted alignment_viewed event and client consumers."],
    ["downstream", "IMPLEMENTED", "Directive consumes evidence; Coach receives saved Directive snapshot."],
  ],
  analytics: [
    ["schema_validation_allowlists", "IMPLEMENTED", "Event schema plus bounded scalar per-event property allowlists."],
    ["anonymous_identity", "IMPLEMENTED", "Anonymous identifier persisted by platform storage adapter."],
    ["authenticated_identity", "IMPLEMENTED", "Server-derived identity, not client-supplied ownership."],
    ["session_identity", "IMPLEMENTED", "Session ID stored with events."],
    ["dedupe", "IMPLEMENTED", "Batch and DB event-ID dedupe."],
    ["product_events", "IMPLEMENTED", "Mission/training/nutrition/recovery and other named core-loop events."],
    ["acquisition_events", "IMPLEMENTED", "Landing/signup/activation instrumentation; not attribution analysis."],
    ["alignment_events", "IMPLEMENTED", "alignment_viewed allowlist/client event."],
    ["directive_events", "IMPLEMENTED", "Server lifecycle events plus client viewing event."],
    ["mission_events", "IMPLEMENTED", "View/start/completion instrumentation."],
    ["squad_events", "IMPLEMENTED", "View/join instrumentation."],
    ["coach_events", "IMPLEMENTED", "View/message instrumentation."],
    ["export", "IMPLEMENTED", "Authenticated restricted export route."],
    ["aggregation", "IMPLEMENTED", "Summary endpoint; not a cohort-analysis engine."],
    ["retention_cohort_logic", "MISSING", "No full retention/cohort computation engine found; belongs to separate Workflow 03 analysis."],
    ["privacy_retention_policy", "PARTIAL", "Property minimization/validation and request event-age bound exist; no stored-event purge or full retention enforcement found."],
    ["shared_rate_limiting", "MISSING", "In-memory buckets are process-local, not cross-instance shared limits."],
  ],
  ai_coach_context: [
    ["profile_onboarding", "IMPLEMENTED", "Goals, preferences, equipment, recovery priority and injuries."],
    ["missions_progress", "IMPLEMENTED", "Recent missions, XP, level, rank and streak."],
    ["directive_alignment_snapshot", "IMPLEMENTED", "Current persisted Directive plus saved score/confidence."],
    ["training_history", "MISSING", "No detailed workout/sets/loads/PR context feed."],
    ["nutrition_history", "MISSING", "No detailed meals/macros history feed."],
    ["recovery_history", "MISSING", "No detailed sleep/readiness history feed."],
    ["adaptive_coaching", "PARTIAL", "Contextual chat/brief is not a closed-loop training prescription engine."],
  ],
};
