---
name: Authenticated mobile push lifecycle
description: Non-obvious requirements for keeping remote Expo token state aligned with the user's notification preference
---

Remote Expo push-token registration and deletion must use a Clerk bearer token and must be serialized against notification preference changes. Opt-out also needs to recover the device's current Expo token when an older install has no locally cached token.

**Why:** Push routes are protected by the global authentication middleware, and startup registration can otherwise finish after an opt-out and restore a token the user intended to remove. Installations registered before local token persistence was introduced also cannot rely on a cached identifier.

**How to apply:** Run remote token synchronization only where Clerk session access is available. Re-check the saved alert preference around registration, compensate with deletion if preference changes while a POST is in flight, and keep failed deletions retryable.

Server-driven personalized reminders must enumerate existing user-owned profiles, scope mission and token lookups to the same Clerk user ID, and claim each send with an atomic database update before dispatch. Never call a request-context profile helper from a background scheduler or broadcast one user's personalized payload to every token.

**Why:** Background jobs have no authenticated request user, and process-local locks do not prevent duplicate sends across multiple API instances.

**How to apply:** Store the Clerk user ID on every remote token, ignore unowned historical tokens until they re-register, target one user's destinations at a time, and use a conditional database write as the cross-instance send guard.