---
name: React Native AppState tests
description: How to exercise AppState-driven component behavior in the Expo Jest environment
---

The Expo Jest setup replaces React Native AppState with a listener-only stub that has no event emitter. Integration tests for foreground behavior need an event-backed AppState test double and must render the production component before emitting transitions.

**Why:** Calling storage/date helpers directly can pass while the component's AppState listener is missing or incorrectly wired. Also, spreading the React Native module eagerly evaluates lazy native getters and can crash on unavailable native modules.

**How to apply:** Preserve React Native with its property descriptors, override only AppState, and emit the actual `change` states through captured listeners. Mock focus hooks as no-ops when the test must isolate foreground behavior.

Do not use the total fake-timer count to prove that a screen cancelled its animation timers.

**Why:** React Native animation cleanup and React's async rendering can enqueue unrelated work during an AppState transition, increasing the count even when the intended timers were cancelled correctly.

**How to apply:** Capture the specific scheduled timeout handles and assert they were cleared, then advance time across background/active transitions and check the rendered result.

Keep function-type parameter names inside hoisted Jest mock factories prefixed with `mock` when Babel treats them as out-of-scope references.

**Why:** The Expo Jest hoisting transform can inspect TypeScript function-type parameter identifiers before stripping types and reject an otherwise self-contained factory.

**How to apply:** If a mock fails at transform time on a parameter that exists only in a type annotation, use a mock-prefixed parameter name rather than weakening type checking or changing production code.