---
name: Expo browser Clerk limitation
description: Why browser previews may not initialize Clerk development auth
---

Clerk development instances relying on legacy third-party cookies can reject initialization in the Expo web preview even though the native app and the separate web app have valid authentication wiring. A pending auth-ready gate then looks like a blank app.

The same initialization rejection can also affect the separate web app in the screenshot browser; it is not limited to Expo.

**Why:** The preview is hosted on an Expo development origin outside the Clerk development origin; a browser that blocks the cookie flow may receive a development-browser rejection. No amount of waiting for the auth-ready component makes that session usable.

**How to apply:** Do not bypass Clerk or invent a signed-in user to make the preview render. Show an honest signed-out recovery state with a retry or alternate entry point, and preserve normal native and successful-browser auth paths. Do not change managed Clerk keys or introduce a development proxy merely to hide this browser limitation.