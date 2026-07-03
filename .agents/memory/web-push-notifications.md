---
name: Web push notifications (retention feature)
description: How the Vital Sync web app sends "streak reminder" push notifications, and why it exists
---

Vital Sync's web app previously had zero external re-engagement mechanism for the "Return Tomorrow" loop step (only the mobile app had a 9PM local push). Added a full Web Push implementation to close that gap:

- VAPID keys stored as shared env vars (`VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`) — generated once via `web-push generate-vapid-keys`, not user-provided secrets, so they were set directly via `setEnvVars` rather than `requestEnvVar`.
- `push_subscriptions` table (`lib/db/src/schema/push-subscriptions.ts`) stores browser subscriptions (single-tenant app, no userId needed).
- Server-side reminder scheduler (`artifacts/api-server/src/lib/reminderScheduler.ts`) is a simple in-process `setInterval` (checks every 60s for a fixed hour, e.g. 20:00 server time) — deliberately avoided adding a cron dependency since api-server is a long-running process already.
- Opt-in UI lives on the dashboard, dismissible via localStorage (`vs_reminderBannerDismissed`), only shown when `Notification.permission === "default"`.

**Why:** `lib/db` uses TypeScript project references with `emitDeclarationOnly` — after adding/changing schema files, `npx tsc -b` must be run in `lib/db` (not just the api-server rebuild) or api-server typecheck fails with "no exported member", since api-server resolves cross-package types from `lib/db/dist/*.d.ts`, not live from `src`.

**How to apply:** Any time a new table/export is added to `@workspace/db`, run `cd lib/db && npx tsc -b` before/alongside restarting api-server, in addition to the existing rule of restarting api-server itself to rebuild its own dist.

**Mobile equivalent (intentionally different architecture):** Vital Sync Mobile does NOT use server-driven push/VAPID/Expo push tokens — it keeps its pre-existing local `expo-notifications` daily 9PM schedule (`hooks/useStreakNotifications.ts`), cancelled/rescheduled on mission completion. Only change made was gating the permission request behind an explicit opt-in banner on the home screen (matching web's consent UX) instead of silently requesting on app launch — first launch no longer auto-prompts; permission is requested only when the user taps "Enable Reminders", tracked via `reminder_banner_dismissed` in AsyncStorage. Do not migrate mobile onto the web's server push infra unless asked — local notifications are simpler and already solve the same job for a single-device app.
