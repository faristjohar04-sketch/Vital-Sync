# Web push verification — 2026-10-07

## Result: blocked, not a delivery pass

The user subsequently requested that this verification be skipped for now.
Remaining browser checks are deferred, not passed. No further browser setup
or notification testing should proceed without a new request.

The controlled browser authenticated through the real Clerk development flow
and reached the dashboard reminder opt-in. No application authentication bypass,
fake subscription, synthetic push, or synthetic notification click was used.

Chrome rejected genuine `PushManager.subscribe` with:

> AbortError: Registration failed - permission denied
>
> Chrome currently does not support the Push API in incognito mode.

Granting notification permission through the browser context did not remove
this restriction. The available browser tooling only creates isolated contexts;
it exposes no persistent-profile or normal Chrome launcher.

## Acceptance evidence

| Requirement | Status | Evidence |
| --- | --- | --- |
| Authenticated controlled browser | Passed | Real Clerk sign-in; dashboard reminder opt-in visible. |
| Notification permission granted | Setup only | Context permission granted after the opt-in attempt returned denied; genuine push still rejected. |
| Current-key subscription | Blocked | Service worker registered; ServiceWorker and PushManager supported; public-key fetch succeeded; subscribe rejected by Chrome. |
| Exactly one user-owned endpoint | Not verified | Read-only aggregate for the test user returned zero rows and zero distinct endpoints. |
| Real test notification delivery | Not verified | No browser endpoint could be registered. No notification sent. |
| Native notification click opens Vital Sync | Not verified | No delivered notification existed to click. |
| Reload/resubscribe without duplicates | Not verified | No initial subscription existed. |
| No private-key exposure | Partial checks only | See below; not a complete runtime leak audit. |

## Configuration and exposure checks

- API startup reported web push enabled.
- Secret-existence checks confirmed both VAPID secrets were configured, without
  retrieving their values.
- `GET /api/push/vapid-public-key` returned only a `publicKey` field, with the
  expected 87-character public-key encoding. No private field was present.
- A fresh browser production bundle built successfully with
  `pnpm --filter @workspace/vital-sync exec vite build --config vite.config.ts`.
  Existing source-map and chunk-size warnings did not fail the build.
- Source searches found the private-key environment reference only in
  server-side push configuration, not in browser source or the shared API client.
- Searches of the generated browser output and captured development logs found
  no `VAPID_PRIVATE_KEY`, PEM private-key marker, or quoted `privateKey` field.
  These are marker checks, not comparison against any actual secret value.
- The inspected push handlers return success/error flags or the public key;
  request logging serializes method/path/status, not request bodies. Analytics
  properties are explicitly allowlisted; the inspected allowlist has no push
  credential field. Stored analytics were not audited for actual secret bytes.

## Cleanup and next prerequisite

The test session was signed out. No push row was created or removed. The
development test account remains; no unrelated account or data was deleted.
Application code was not changed.

To finish, use a controlled **non-incognito browser with a persistent profile**
and real Push API access. Repeat authenticated opt-in with the current key,
verify one owner-scoped row, send only to that test user, observe the delivered
notification, click it natively, and reload/resubscribe to verify the endpoint
does not duplicate. Do not treat mocks or synthetic events as delivery evidence.
