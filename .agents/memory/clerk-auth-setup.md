---
name: Clerk Auth Setup
description: Replit-managed Clerk auth wired into Vital Sync — key decisions and pitfalls.
---

# Clerk Auth — Vital Sync

## Status
Provisioned and working. `checkClerkManagementStatus()` → `managed`.

## Route paths used
`/login/*?` and `/signup/*?` (instead of the template's `/sign-in` and `/sign-up`). This preserves all existing internal links. The `<SignIn path>` and `<SignUp path>` props must match these paths.

## Tailwind v4 requirements
- `@layer theme, base, clerk, components, utilities;` must appear BEFORE `@import "tailwindcss"` in index.css.
- `tailwindcss({ optimize: false })` in vite.config.ts — without this, Clerk UI looks fine in dev but breaks in prod.

## Key files
- `artifacts/vital-sync/src/App.tsx` — ClerkProvider, auth guards (ProtectedPage), ClerkQueryClientCacheInvalidator
- `artifacts/api-server/src/app.ts` — clerkProxyMiddleware + clerkMiddleware wired before body parsers
- `artifacts/api-server/src/middlewares/clerkProxyMiddleware.ts` — copied from skill template
- `artifacts/vital-sync/public/logo.svg` — VS shield logo used in Clerk card header
- `artifacts/vital-sync/src/lib/queryClient.ts` — extracted QueryClient singleton (needed for import in App.tsx)

**Why:** Clerk needs shared queryClient reference for ClerkQueryClientCacheInvalidator which calls useQueryClient().

## Appearance theme
- colorPrimary: #00e640 (neon green)
- colorBackground: #0a0a12 (deep dark)
- cardBox: dark card with green border glow, rounded-3xl
- fontFamily: Outfit
- Localization: "Access Terminal" / "Initialization" to match military theme

## Social providers active
Google (enabled by default in dev). Apple/GitHub can be added via the Auth pane in the Replit workspace toolbar.
