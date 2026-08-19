---
name: Real Squad truth policy
description: Rules for deriving Squad metrics exclusively from real memberships and verified activity
---

Production Squad views must derive member counts, completion rates, streaks, and leaderboard XP from active `user_squad` memberships plus recorded mission/workout activity. System-created public Squad definitions are allowed, but their empty states must remain visibly empty; they must never receive generated members, XP, or progress.

**Why:** Fabricated social proof undermines trust. A smaller but truthful team creates a reliable accountability loop that can grow as real users join.

**How to apply:** For new Squad metrics or feeds, derive values from server-verified activity rows and membership records. Never accept client-submitted XP totals or reuse pseudo-random/seeded values in production responses.