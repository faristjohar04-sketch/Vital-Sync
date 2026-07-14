---
name: Clerk Expo mobile auth
description: Clerk auth wired into vital-sync-mobile (SDK 54); key decisions and pitfalls for future changes
---

## What was done
- Installed `@clerk/expo`, `expo-auth-session@~7.0.10`, `expo-secure-store@~15.0.8`, `expo-crypto@~15.0.8` (expo-web-browser was already present)
- Added `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY=$CLERK_PUBLISHABLE_KEY` to dev script in package.json
- Added Clerk env var forwarding in `scripts/build.js` `startMetro()` env block
- Wrapped root `_layout.tsx` with `ClerkProvider` + `ClerkLoaded` using `tokenCache` from `@clerk/expo/token-cache`
- Added auth gate + `setAuthTokenGetter` to `app/(tabs)/_layout.tsx` — redirects to `/(auth)/sign-in` when not signed in
- Created `app/(auth)/_layout.tsx`, `app/(auth)/sign-in.tsx`, `app/(auth)/sign-up.tsx` (custom screens, military/neon-green theme)
- Exposed `(auth)` group in root Stack in `RootLayoutNav`
- Fixed pre-existing `expo-notifications` version (was 57.x → ~0.32.17 for SDK 54)

## Metro crash fix
Metro crashed with `ENOENT: watch ... @solana/wallet-adapter-react_tmp_NNNN/lib`. Fixed by adding `blockList: [/node_modules\/.*_tmp_\d+\/.*/]` to `metro.config.js`.

**Why:** pnpm sometimes leaves stale `_tmp_NNNN` ghost dirs in node_modules that Metro tries to watch but don't exist.

**How to apply:** If Metro crashes with an ENOENT watch error on any `_tmp_NNNN` path, the same blockList pattern resolves it.

## Auth screen patterns (Clerk Core v3)
- `useSignIn()` → `signIn.password()` → `signIn.finalize({ navigate })` 
- `useSignUp()` → `signUp.password()` → `signUp.verifications.sendEmailCode()` → `signUp.verifications.verifyEmailCode()` → `signUp.finalize()`
- `useSSO()` → `startSSOFlow({ strategy: 'oauth_google', redirectUrl: AuthSession.makeRedirectUri() })`
- `WebBrowser.maybeCompleteAuthSession()` must be called at module top level in any screen using SSO
- MFA/client-trust uses `signIn.mfa.verifyEmailCode()` + `signIn.mfa.sendEmailCode()`

## Token forwarding
`setAuthTokenGetter(() => getToken())` in `(tabs)/_layout.tsx` causes `@workspace/api-client-react` to attach `Authorization: Bearer <token>` on every API request. The API server's `requireAuth` middleware already handles bearer tokens.
