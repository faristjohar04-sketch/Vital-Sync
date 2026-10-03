---
name: React Native async press tests
description: Avoiding false overlapping-act warnings in React 19 mobile component tests with delayed state updates
---

Await React Native Testing Library press events when the handler schedules a later state update, then await that delayed update inside one `act`.

**Why:** With this project's React 19 renderer, unawaited press events can leave an internal async act scope open. Advancing fake timers or starting another render then produces overlapping-act warnings and can contaminate later tests even when production behavior is correct.

**How to apply:** In mobile component tests for debounced, delayed, or auto-advancing controls, await each `fireEvent.press(...)`. Prefer a real short delay inside awaited `act` when Jest fake timers conflict with React 19's async act scope.

The same async act boundary applies to rendering a hook: wait for the render operation to settle before asserting on its state or advancing timers.