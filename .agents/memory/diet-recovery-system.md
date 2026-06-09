---
name: Diet & Recovery System
description: New DB tables, API routes, and frontend pages added for diet/recovery tracking
---

## Tables added
- `user_goals` — proteinTarget (g), waterTarget (oz), single row per deployment
- `water_logs` — amount (oz), loggedAt
- `meal_checkins` — mealId, aligned (bool), loggedAt
- `recovery_logs` — date (YYYY-MM-DD), sleepHours, morningFeel, mobilityCompleted, mobilityXpAwarded

## API routes added
- `GET/PATCH /api/goals` — user targets (protein g, water oz)
- `GET/POST /api/water` — today's water status + log entry (+25 XP on goal hit)
- `GET/POST /api/recovery` + `POST /api/recovery/mobility` — recovery log + morning check-in + mobility (+30 XP)
- `GET /api/alignment` — computes nutritionScore, recoveryScore, futureAlignmentScore (0–100 each)
- `POST /api/meals/:mealId/checkin` — meal alignment check-in (aligned: bool)

## Score formulas
- Nutrition: protein 40% + hydration 35% + meal consistency 25%
- Recovery: sleep 40pts (8h=max) + hydration 30pts + mobility 30pts
- Future Alignment = avg(nutrition, recovery)

## Frontend pages
- `/recovery` — morning feel (4 options), sleep (quick select + custom), mobility mission, score rings
- `/meals` updated — protein progress bar, water quick-log (+8/12/16/20oz), meal check-in inline, "Will Future You thank you?" prompt after logging
- `/dashboard` updated — alignment scores section with Future Alignment big number + Nutrition/Recovery sub-cards linking to respective pages
- `/recovery` added to bottom nav (Heart icon), App.tsx route registered

**Why:** These features complete the core retention loop — diet and recovery tracking drive daily return without barcode scanning or complex charts.
