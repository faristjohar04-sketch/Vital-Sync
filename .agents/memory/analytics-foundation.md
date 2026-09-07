---
name: First-party product analytics
description: Privacy and ownership rules for product telemetry across web, mobile, and API.
---

Product analytics is first-party: events are collected by the API, owned by the
server-authenticated user where available, and stored for internal summaries and
controlled exports. Client telemetry is deliberately non-blocking.

**Why:** This enables retention and funnel learning without introducing a third-party
vendor, trusting client-supplied user identities, or recording sensitive health and
conversation content.

**How to apply:** Add new event names through the versioned API contract and the
server's event/property policy together. Keep acquisition events anonymous only when
necessary, retain strict bounded metadata, and never add health values, free-text
notes, Coach content, payment identifiers, or user IDs to client payloads.