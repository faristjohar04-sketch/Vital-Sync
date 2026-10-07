---
name: Daily Directive policy
description: Durable product rules for selecting, persisting, and presenting the Stage 3.25 daily Directive.
---

Use one deterministic, server-owned Directive per authenticated user and UTC product day. Alignment V2 supplies the evidence; the bounded outcomes are TRAIN, RECOVER, FUEL, MAINTAIN, RESET, and CHECK_IN. Persist the first valid result of the day as canonical so page refreshes and client differences cannot make the recommendation flicker.

**Why:** Existing mission and client rollover behavior already shared UTC day identity. Keeping Alignment, Directive, mission assignment, and completion on that same contract avoids web/mobile disagreement and preserves auditable daily outcomes.

**How to apply:** Clients may display and refresh the persisted result but must not reproduce decision logic. Mission assignment must remain user-scoped and Directive-compatible. The AI Coach may explain the persisted reason and context, but it must not select or silently override the Directive. Controlled same-day recalculation requires a separately defined safe policy.

Future-mission previews may show the known UTC unlock boundary in the user's local time, but must not invent a title, category, or XP amount before server assignment.

**Why:** A locally selected teaser can promise a different mission or reward from what the user receives on return, weakening trust in daily progression.