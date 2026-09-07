---
name: Daily state freshness
description: Required refresh behavior for time-bound mission, streak, and reward state
---

Daily mission, streak, and reward surfaces must refresh their server state at the local date boundary and when a user returns to an app or tab after time away.

**Why:** A countdown alone can reach a new day while cached completion state still describes yesterday, blocking the next mission and breaking the daily return loop.

**How to apply:** Any new time-bound client surface should pair date/countdown UI with an explicit local-midnight refresh and a foreground/visibility refresh of the authoritative daily queries. Reset only local state tied to the prior day.