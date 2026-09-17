---
name: Daily state freshness
description: Required refresh behavior for time-bound mission, streak, and reward state
---

Mission, streak, and Directive surfaces must use the API's UTC product-day
boundary, including local completion keys and deadline UI. User-local calendar
features may keep local dates when they are not part of that core loop.

**Why:** Mixing local dates with the server's UTC mission identity can show a
false pending-mission nudge or suppress a real one around midnight, undermining
streak trust and the daily return loop.

**How to apply:** Derive mission persistence keys from the UTC product day and
re-evaluate them on focus/foreground. Any countdown or reset tied to missions
must reach zero at that same boundary. Refresh authoritative daily queries after
rollover and reset only client state tied to the prior product day.