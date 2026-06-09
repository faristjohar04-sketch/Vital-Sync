---
name: Orval codegen workflow
description: How to add new API endpoints to the generated React hooks
---

## Process
1. Edit `lib/api-spec/openapi.yaml` — add paths + schemas
2. Run `pnpm --filter @workspace/api-spec run codegen`
3. This regenerates `lib/api-client-react/src/generated/api.ts` and `api.schemas.ts`
4. Hooks follow Orval naming: `getGoals` → `useGetGoals` (query) / `updateGoals` → `useUpdateGoals` (mutation)
5. Query key helpers: `getGet<OperationId>QueryKey`

## After codegen
- Restart the API server workflow so the compiled dist picks up new route files
- The vital-sync frontend picks up via HMR automatically

**Why:** The project uses Orval to generate typesafe hooks from OpenAPI spec. Direct edits to generated files will be overwritten.
