---
name: Web push notifications (retention feature)
description: How the Vital Sync web app sends "streak reminder" push notifications, and why it exists
---

Vital Sync uses separate web and mobile notification channels. Preserve these boundaries:

- Treat a VAPID pair as a credential pair. Store both keys in Replit Secrets; never put the private key in tracked configuration. The public key may be returned to authenticated browser code where PushManager requires it.
- Browser subscriptions are user-owned. Subscription and unsubscription operations must remain scoped to the authenticated owner; never reassign an existing endpoint across accounts.
- A VAPID public-key rotation invalidates existing browser subscriptions. Replace them gradually when browsers return, and retain the previous server row until the new subscription is registered successfully.
- Expo/native mobile tokens do not depend on VAPID and must not be changed during a web-push rotation.

**Why:** A private VAPID key was previously stored in tracked configuration. Rotation also showed that PushManager subscriptions are bound to the application server public key, so changing only the server key silently breaks delivery.

**How to apply:** Any VAPID rotation must update both Secrets, restart the API, verify the public-key endpoint exposes no private material, and confirm returning browsers replace stale subscriptions without duplicating endpoints.
**Why:** `lib/db` uses TypeScript project references with `emitDeclarationOnly` — after adding/changing schema files, `npx tsc -b` must be run in `lib/db` (not just the api-server rebuild) or api-server typecheck fails with "no exported member", since api-server resolves cross-package types from `lib/db/dist/*.d.ts`, not live from `src`.

**How to apply:** Any time a new table/export is added to `@workspace/db`, run `cd lib/db && npx tsc -b` before/alongside restarting api-server, in addition to the existing rule of restarting api-server itself to rebuild its own dist.
