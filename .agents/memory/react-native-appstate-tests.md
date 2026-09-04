---
name: React Native AppState tests
description: How to exercise AppState-driven component behavior in the Expo Jest environment
---

The Expo Jest setup replaces React Native AppState with a listener-only stub that has no event emitter. Integration tests for foreground behavior need an event-backed AppState test double and must render the production component before emitting transitions.

**Why:** Calling storage/date helpers directly can pass while the component's AppState listener is missing or incorrectly wired. Also, spreading the React Native module eagerly evaluates lazy native getters and can crash on unavailable native modules.

**How to apply:** Preserve React Native with its property descriptors, override only AppState, and emit the actual `change` states through captured listeners. Mock focus hooks as no-ops when the test must isolate foreground behavior.