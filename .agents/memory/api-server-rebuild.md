---
name: API Server rebuild required
description: The api-server runs compiled dist/ — code changes require a workflow restart to rebuild
---

## Behavior
- `artifacts/api-server` runs: `pnpm run build && pnpm run start`
- Build uses esbuild (`build.mjs`) and outputs to `dist/index.mjs`
- New route files or code changes are NOT picked up by HMR
- Must use `restart_workflow("artifacts/api-server: API Server")` after any backend code change

## Verification after restart
- `curl http://localhost:8080/api/<new-endpoint>` to confirm route is registered
- If still 404, check that the route is imported in `artifacts/api-server/src/routes/index.ts`

**Why:** Unlike the Vite frontend which has HMR, the API is a compiled Node.js bundle. Every backend change needs a full rebuild.
