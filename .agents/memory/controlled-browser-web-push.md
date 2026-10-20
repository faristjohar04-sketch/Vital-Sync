---
name: Controlled browser web-push limitation
description: Real web push requires a non-incognito browser; isolated browser test contexts cannot prove delivery.
---

Real web-push delivery verification requires a non-incognito browser profile
with working Push API access. A granted Notification permission and visible
PushManager support do not establish that subscriptions are available.

**Why:** During authenticated browser verification on 2026-10-07, Chrome rejected
a genuine subscription after permission was granted, explicitly reporting that
the Push API was unsupported in incognito mode. The available controlled-browser
helper exposed only isolated contexts, not a persistent-profile launcher.

**How to apply:** Check the browser profile's real subscription capability before
attempting delivery tests. If this restriction remains, report delivery, native
click, and database deduplication as unverified. Never substitute synthetic push
events, fake endpoints, or an authentication bypass for a real delivery pass.
Recheck launcher availability in future sessions; the tooling may change.
