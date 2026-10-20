# Vital Sync → Workflow 01 product-state handoff

## Canonical output and normal operation

- **One canonical JSON:** `vital_sync_current_product_state.json` at the existing root location.
- Readable report: `reports/vital_sync/Vital_Sync_Current_Product_State.md`.
- Validation manifest: `reports/vital_sync/export_validation.json`.
- Contract: `scripts/product-state/product-state.schema.json`.

Run from the repository root with Node (no packages, credentials or server required):

```sh
node scripts/product-state/verify.mjs
```

This runs exporter unit tests, generates the canonical JSON/report **twice**, validates
structure/evidence/statuses, compares semantic digests and product/connection/roadmap/
claim classifications, and scans the output/audit metadata for sensitive patterns.
Only timestamps may change between otherwise equivalent runs. A single export can
also be generated with `node scripts/product-state/export.mjs`.

The exporter writes only its JSON/report/validation and explicit audit-metadata
files. It never imports the application, connects to a database, reads environment
variables, starts workflows, publishes, or calls external services.

## Evidence is reviewed, not guessed from feature names

`catalog.mjs` contains conclusions from direct inspection of functional data/control
flow, consumers, schemas and tests. `reviewed-evidence.json` seals their reviewed
file hashes, catalog hash and whole-product inventory digest.

On every run the exporter reads current product source and:

1. Recomputes file hashes and exact evidence anchor/line references.
2. Downgrades affected claims/connections to `UNKNOWN` when their evidence changes,
   disappears or no longer contains its reviewed anchor.
3. Also requires whole-inventory stability for `MISSING`/`PARTIAL` findings: new
   source might contain a previously absent implementation.
4. Invalidates every conclusion if the capability catalog itself changes.
5. Marks the whole source export `CURRENT_VERIFIED` only when the entire audited
   inventory and all reviewed evidence still match; otherwise `LIKELY_CURRENT`
   with affected claims explicitly unknown and low-confidence.

This is a deterministic **audit revalidator**, not an AI or regular-expression
engine that can infer arbitrary new feature semantics. A changed source tree
requires a new human/agent source audit. Never blindly reseal to get a green status.
Hashes prove unchanged bytes, not correctness, efficacy or production availability.

### Controlled audit updates

After inspecting every changed flow and updating conclusions/evidence as necessary:

```sh
node scripts/product-state/export.mjs --seal-reviewed-audit
node scripts/product-state/verify.mjs
```

The seal command checks evidence exists, but cannot do the semantic review for you.
Changing the schema/exporter algorithm also requires reviewing the contract/tests.
Use versioned changes to the exporter and bump its version for contract changes.

`historical-baseline.json` is pinned comparison metadata only, never current truth.
The original root artifact held 256 concatenated legacy documents, not valid
single-document JSON. Its timestamp, file digest and last area statuses were
captured once with `--capture-historical-baseline` before normalization. That
command refuses to overwrite the baseline. Do not re-run it during normal exports.
`COMPLETE` is a legacy comparison value, not a new current status.

## Status meaning

- `IMPLEMENTED`: inspected source has connected working implementation/consumers
  within the stated boundary. **Not a live-production claim.**
- `PARTIAL`: meaningful implementation exists but the specified scope is incomplete.
- `MISSING`: no meaningful implementation found across the audited inventory.
- `BROKEN`: affirmative evidence an existing implementation fails; not merely incomplete.
- `PROTOTYPE`: non-production stub/demo implementation.
- `BLOCKED`: prerequisite prevents operation; production schema blockers are separate
  from source capability status.
- `UNKNOWN`: insufficient, changed or unverified evidence.
- `IMPLEMENTED_NOT_PRODUCTION_VERIFIED`: available vocabulary for mixed-scope
  consumers; this export normally uses separate `source_status` / `production_status`.

Connections have their own `CONNECTED/PARTIAL/MISSING/BROKEN/UNKNOWN` vocabulary.
Confidence is confidence **in the scoped finding**, including a missing finding,
not a feature quality score. `audited_status` retains the last reviewed conclusion
when current `source_status` becomes unknown; it must not override current status.
`NOT_STARTED` roadmap stages may have generic prerequisites, e.g. basic workouts
do not mean structured Training Depth has begun. Roadmap groupings do not certify
completion of every independently defined stage requirement.

## Source vs deployment vs schema vs tests

`observations.json` holds sanitized, timestamped **read-only** deployment/catalog
observations gathered through Replit's supported tools. Only schema names,
column nullability, constraint/index definitions and public deployment metadata
are retained. No user rows, health logs, contacts, session data or secret values.
Updating these observations requires separate explicitly read-only inspection;
the offline exporter never refreshes them or changes the database.

- Observation TTL: **24 hours**. Stale observations remain labeled historical and
  must not establish a current production blocker or migration outcome.
- `NOT_APPLIED` here means required migration-equivalent catalog objects are absent,
  **not** that the migration ledger was inspected. Presence alone yields `UNKNOWN`
  for exact production migration application.
- Development expected objects can be present while legacy nullable ownership and
  unvalidated historical checks remain. Do not infer legacy data cleanliness.
- Deployment exists/successful build does **not** identify its source commit.
- Product production behavior is `NOT_VERIFIED`; Directive-dependent areas are
  `BLOCKED` while current production catalog evidence shows prerequisites absent.
- Historical malformed Publish SQL is `UNKNOWN` unless independently reproduced;
  do not invoke Publish or apply migrations to improve this export.
- Product tests are mocked development tests, not live DB, delivery or device tests.

To attach a freshly run API Vitest JSON report without copying test fixtures:

```sh
pnpm --filter @workspace/api-server exec vitest run --config vitest.config.ts --reporter=json --outputFile=/tmp/vital-product-state-api-tests.json
node scripts/product-state/export.mjs --record-test-report /tmp/vital-product-state-api-tests.json
node scripts/product-state/verify.mjs
```

Only test counts, suite paths, timestamps and source fingerprints are stored.
The reader can see when source has changed since those tests.

## Workflow 01 ingestion

1. Parse exactly one JSON document and validate against the schema (standard JSON
   Schema tooling can use the published contract; local verifier supports exactly
   the schema keywords used and fails closed on unsupported validation keywords).
2. Recompute age using `generated_at` / `freshness.verified_at`; these are a point
   in time, not a perpetual freshness guarantee. Apply your own age threshold.
3. Preserve commit, branch, inventory hash, verification times, confidence and
   evidence paths/hashes. A newer timestamp alone is not a different release.
4. Prefer **CURRENT_VERIFIED source-scoped findings** over older stale mirror
   findings for the same source scope; never erase newer independent production
   observations or turn source status into live status.
5. Treat `UNKNOWN`, `requires_reaudit`, stale observations and missing deployment
   source identity explicitly. Never reuse `audited_status` as verified current state.
6. Keep claim qualifications: even `safe` claims here are source-capability
   classifications, not proof of production availability or health/retention effects.
7. Compare `state_delta` to the pinned historical baseline, not to an imagined
   production release; `RESOLVED` historical findings are source-scoped.

Workflow 01 reconciles product/competition intelligence; Workflow 02 owns marketing;
Workflow 03 separately owns funnels, retention, cohorts and campaign analytics.
No external workflow code, campaigns, webhooks, synchronization, storage pipelines,
scheduled automation, migrations, product fixes or publication are part of this task.

## Sensitive-output boundary

The scoped scanner covers recognizable private keys, selected provider credentials,
database connection strings, bearer/JWT tokens, credential-valued JSON keys and
email contacts. It scans output/audit artifacts, not secret stores, environment
values or the whole application. It returns rule names only, never matched values.
It is defense in depth, **not** a guarantee that every possible secret format or
personal identifier has been detected. Source excerpts and application records
are deliberately excluded from the export.
