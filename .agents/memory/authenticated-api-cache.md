---
name: Authenticated API cache ownership
description: Browser HTTP revalidation and React Query must not compete for mutation-sensitive personalized API state.
---

For authenticated API GETs whose values can change immediately after a mutation, disable browser HTTP caching and let React Query be the sole client freshness layer. Keep any short-lived completion marker scoped to both the authenticated user and the relevant record.

**Why:** A conditional browser request can return HTTP 304 without a response body. The API client treats that as an error, so React Query retains its old cached value after a successful mutation—producing contradictory “completed” and “pending” UI. A browser-local marker without account scope can also leak a completion appearance when users switch accounts in one browser session.

**How to apply:** Default personalized API GETs to `cache: "no-store"` unless a caller explicitly needs another mode. Use confirmed server responses to update React Query, preserve background refetching, and bind any temporary browser storage to the current user plus the affected resource.