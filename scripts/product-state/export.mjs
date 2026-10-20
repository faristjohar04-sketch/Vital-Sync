#!/usr/bin/env node
// Offline, read-only with respect to the product, databases and connected services.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { areas, connections, historicalFindings, roadmap, claimSafety, breakdowns } from "./catalog.mjs";
import { validateSchema } from "./schema-validator.mjs";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const OUTPUT = "vital_sync_current_product_state.json";
const DIR = "scripts/product-state";
const REPORT = "reports/vital_sync/Vital_Sync_Current_Product_State.md";
export const STATUS = ["IMPLEMENTED", "PARTIAL", "MISSING", "BROKEN", "PROTOTYPE", "BLOCKED", "UNKNOWN", "IMPLEMENTED_NOT_PRODUCTION_VERIFIED"];
export const CONNECTION_STATUS = ["CONNECTED", "PARTIAL", "MISSING", "BROKEN", "UNKNOWN"];
export const sha = value => crypto.createHash("sha256").update(value).digest("hex");
const stable = value => JSON.stringify(value, (_key, item) =>
  item && typeof item === "object" && !Array.isArray(item)
    ? Object.fromEntries(Object.entries(item).sort(([a], [b]) => a.localeCompare(b))) : item);
const load = (root, name) => JSON.parse(fs.readFileSync(path.join(root, name), "utf8"));
const save = (root, name, data) => {
  const target = path.join(root, name);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  const temporary = `${target}.tmp`;
  fs.writeFileSync(temporary, typeof data === "string" ? data : `${JSON.stringify(data, null, 2)}\n`);
  fs.renameSync(temporary, target);
};

export function inventory(root = ROOT) {
  const files = {};
  const walk = directory => {
    if (!fs.existsSync(path.join(root, directory))) return;
    for (const item of fs.readdirSync(path.join(root, directory), { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (["node_modules", "dist", "build", ".expo", ".vite", "coverage", ".git"].includes(item.name) || item.isSymbolicLink()) continue;
      const name = `${directory}/${item.name}`;
      if (item.isDirectory()) walk(name);
      else if (/\.(?:[cm]?js|jsx|ts|tsx|sql|json|swift|kt|java|toml|py|rb|go|rs|sh|html|css|scss|ya?ml|plist|entitlements|xml|gradle|pbxproj|prisma|graphql|gql)$/.test(name) || /\/(?:Podfile|Gemfile)$/.test(name)) {
        files[name] = sha(fs.readFileSync(path.join(root, name)));
      }
    }
  };
  for (const directory of ["artifacts/api-server", "artifacts/vital-sync", "artifacts/vital-sync-mobile", "lib"]) walk(directory);
  for (const name of ["package.json", "pnpm-workspace.yaml", "pnpm-lock.yaml", "tsconfig.json", "tsconfig.base.json", ".replit"]) {
    if (fs.existsSync(path.join(root, name))) files[name] = sha(fs.readFileSync(path.join(root, name)));
  }
  return { files, digest: sha(stable(files)), count: Object.keys(files).length };
}

export function scanForSensitiveOutput(text) {
  const rules = {
    private_key: /-----BEGIN (?:[A-Z ]+ )?PRIVATE KEY-----/,
    provider_credential: /\b(?:sk_(?:live|test)_[A-Za-z0-9]{12,}|whsec_[A-Za-z0-9]{12,}|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|xox[baprs]-[A-Za-z0-9-]{16,}|AIza[A-Za-z0-9_-]{25,}|AKIA[A-Z0-9]{16}|sk-ant-[A-Za-z0-9_-]{20,})\b/,
    database_connection: /(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?):\/\/[^\s"<>]+/i,
    bearer_or_jwt: /\bBearer\s+[A-Za-z0-9._-]{20,}|\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/i,
    credential_value: /"(?:password|private_key|client_secret|api_key|access_token|refresh_token|session_cookie|database_url|vapid_private_key|clerk_secret_key)"\s*:\s*"[^"]{6,}"/i,
    private_contact: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i,
  };
  return Object.entries(rules).filter(([, pattern]) => pattern.test(text)).map(([name]) => name);
}

export function evidenceState(evidence, seal, current, root = ROOT) {
  const expected = seal.files[evidence.path];
  const actual = current.files[evidence.path];
  const text = actual ? fs.readFileSync(path.join(root, evidence.path), "utf8") : "";
  const at = text.indexOf(evidence.anchor);
  return {
    type: "source_file",
    path: evidence.path,
    symbol: evidence.anchor,
    reason: evidence.reason,
    line: at < 0 ? null : text.slice(0, at).split("\n").length,
    sha256: actual ?? null,
    reviewed_sha256: expected ?? null,
    verified: !!expected && actual === expected && at >= 0,
  };
}

export function evaluateClaim(claim, seal, current, root = ROOT) {
  const evidence = claim.evidence.map(item => evidenceState(item, seal, current, root));
  const absenceDependent = claim.absence || ["MISSING", "PARTIAL"].includes(claim.status);
  const verified = evidence.length > 0 && evidence.every(item => item.verified)
    && (!absenceDependent || current.digest === seal.inventory_sha256);
  return {
    id: claim.id,
    ...(claim.from ? { from: claim.from, to: claim.to } : {}),
    ...(claim.from ? { status: verified ? claim.status : "UNKNOWN" } : { source_status: verified ? claim.status : "UNKNOWN" }),
    audited_status: claim.status,
    summary: verified ? claim.summary : `UNVERIFIED LAST-AUDITED FINDING — ${claim.summary}`,
    confidence: verified ? "HIGH" : "LOW",
    verification_method: "direct_source_audit_with_fingerprint_revalidation",
    requires_reaudit: !verified,
    evidence,
  };
}

export function classifyDelta(previous, current) {
  if (current === "UNKNOWN") return "UNKNOWN";
  if (!previous) return "NEW";
  if (previous === current) return "UNCHANGED_VERIFIED";
  if (previous === "BROKEN" && current === "IMPLEMENTED") return "RESOLVED";
  const rank = { MISSING: 0, BROKEN: 0, UNKNOWN: 0, PROTOTYPE: 1, BLOCKED: 1, PARTIAL: 2, IMPLEMENTED_NOT_PRODUCTION_VERIFIED: 3, IMPLEMENTED: 4, COMPLETE: 4 };
  return (rank[current] ?? 0) > (rank[previous] ?? 0) ? "IMPROVED"
    : (rank[current] ?? 0) < (rank[previous] ?? 0) ? "REGRESSED" : "UNKNOWN";
}

export function buildExport(root = ROOT, now = new Date()) {
  const seal = load(root, `${DIR}/reviewed-evidence.json`);
  const observations = load(root, `${DIR}/observations.json`);
  const baseline = load(root, `${DIR}/historical-baseline.json`);
  const current = inventory(root);
  const catalogMatches = sha(fs.readFileSync(path.join(root, `${DIR}/catalog.mjs`))) === seal.catalog_sha256;
  // Changing a human-reviewed conclusion also invalidates its audit, even if
  // product source files themselves have not changed.
  const effectiveSeal = catalogMatches ? seal : { ...seal, files: {} };
  const ageHours = Math.max(0, (now.getTime() - Date.parse(observations.observed_at)) / 3_600_000);
  const observationsCurrent = Number.isFinite(ageHours) && ageHours <= 24
    && Date.parse(observations.observed_at) <= now.getTime() + 60_000;
  const productionSchema = observations.schemas.find(item => item.environment === "production");
  const developmentSchema = observations.schemas.find(item => item.environment === "development");
  const schemaVerified = observationsCurrent && productionSchema?.status === "VERIFIED_SCHEMA_ONLY";
  const missingDirectiveSchema = schemaVerified && !productionSchema.tables.includes("directives");
  const securityConstraintsAbsent = schemaVerified && !(productionSchema.constraints?.length > 0);
  const evaluated = areas.map(claim => {
    const item = evaluateClaim(claim, effectiveSeal, current, root);
    return {
      ...item,
      ...(breakdowns[claim.id] ? {
        details: breakdowns[claim.id].map(([id, status, summary]) => {
          const verified = !item.requires_reaudit && current.digest === seal.inventory_sha256;
          const related = {
            nutrition: ["nutrition_intelligence", "alignment", "ai_coach_context"],
            recovery: ["recovery_adaptation", "directive_engine", "directive_mission_connection", "training_depth", "ai_coach_context"],
            alignment: ["analytics", "directive_engine", "ai_coach_context"],
            analytics: ["directive_engine", "missions", "squads", "ai_coach"],
          };
          return { id, source_status: verified ? status : "UNKNOWN", summary: verified ? summary : `UNVERIFIED LAST-AUDITED FINDING — ${summary}`, evidence_areas: [claim.id, ...(related[claim.id] ?? [])], requires_reaudit: !verified };
        }),
      } : {}),
      production_status: claim.requiresDirectiveSchema && missingDirectiveSchema ? "BLOCKED" : "NOT_VERIFIED",
      production_evidence: claim.requiresDirectiveSchema && missingDirectiveSchema
        ? [{ type: "schema_observation", path: `${DIR}/observations.json`, environment: "production", verified_at: observations.observed_at, reason: "Directive table absent in read-only production catalog observation." }]
        : [],
    };
  });
  const product = Object.fromEntries(evaluated.map(item => [item.id, item]));
  const links = connections.map(claim => evaluateClaim(claim, effectiveSeal, current, root));
  const fullyVerified = catalogMatches && current.digest === seal.inventory_sha256 && evaluated.every(item => !item.requires_reaudit) && links.every(item => !item.requires_reaudit);
  const git = args => {
      try { return execFileSync("git", args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trimEnd() || null; }
    catch { return null; }
  };
  const production = {
    observations_status: observationsCurrent ? "CURRENT_VERIFIED_SCHEMA_ONLY" : "STALE",
    observed_at: observations.observed_at,
    source_age_hours: Math.round(ageHours * 100) / 100,
    deployment: observations.deployment,
    deployment_matches_current_source: "UNKNOWN",
    feature_runtime_verification: "NOT_VERIFIED",
    migration_0002: schemaVerified ? (missingDirectiveSchema ? "NOT_APPLIED" : "UNKNOWN") : "UNKNOWN",
    migration_0003: schemaVerified ? (securityConstraintsAbsent ? "NOT_APPLIED" : "UNKNOWN") : "UNKNOWN",
    schema_verification_scope: "Catalog objects only, not application records, migration ledger, or feature behavior.",
    schema_observations: observations.schemas,
    historical_malformed_publish_sql_blocker: {
      blocker_active: "UNKNOWN",
      reason: "Migration source contains legacy-safe NOT VALID checks, but this audit did not invoke Publish or reproduce its schema diff. Deployment build success does not establish schema parity.",
    },
  };
  const testsCurrent = observations.tests?.source_inventory_sha256 === current.digest;
  const output = {
    schema_version: "1.0.0",
    exporter_version: "1.0.0",
    generated_at: now.toISOString(),
    source: {
      type: "replit_current_source", environment: "development", git_commit: git(["rev-parse", "HEAD"]),
      git_branch: git(["branch", "--show-current"]), deployment_identifier: null,
      application_version: load(root, "artifacts/vital-sync/package.json").version,
      version_note: "Package manifest version only; not a verified release identifier.",
      product_inventory_sha256: current.digest, inspected_file_count: current.count,
      dirty_product_paths: (git(["status", "--porcelain", "--untracked-files=all"]) ?? "").split("\n")
        .filter(line => line && /^(artifacts\/(?:api-server|vital-sync(?:-mobile)?)\/|lib\/)/.test(line.slice(3))).map(line => line.slice(3)),
      verification_method: "direct_source_audit_with_fingerprint_revalidation",
      audit_seal: `${DIR}/reviewed-evidence.json`,
      runtime_configuration: "No environment variables, secret values, or application records read by the exporter.",
    },
    freshness: {
      status: fullyVerified ? "CURRENT_VERIFIED" : "LIKELY_CURRENT",
      scope: "SOURCE STATE ONLY", verified_at: now.toISOString(), source_age_hours: 0,
      human_audit_at: seal.reviewed_at, confidence: fullyVerified ? "HIGH" : "LOW",
      rule: "Changed evidence/conclusions downgrade to UNKNOWN. Missing/partial findings also require the whole audited source inventory to match.",
    },
    product,
    connections: links,
    security: {
      scope: "Inspected source controls and read-only schema metadata; not a penetration test or blanket security guarantee.",
      authentication: product.authentication.source_status,
      route_ownership: product.user_scoping.source_status,
      cross_user_isolation: { source_status: product.user_scoping.source_status, coverage: "Inspected routes and mocked authorization tests only; not an exhaustive live isolation proof." },
      squad_authentication: product.squad_authorization.source_status,
      squad_privacy: product.squad_privacy.source_status,
      database_ownership: product.database_integrity.source_status,
      legacy_ownership: "Nullable legacy columns retained; NOT VALID checks protect new writes without proving historical row cleanliness.",
      production_constraint_state: schemaVerified ? (securityConstraintsAbsent ? "INSPECTED_CONSTRAINTS_ABSENT" : "INSPECTED_CONSTRAINTS_PRESENT") : "UNKNOWN",
      secret_exposure: "OUTPUT_PATTERN_SCAN_ONLY; application secret exposure not comprehensively verified.",
      known_limitations: [
        "Analytics rate limiting is in-memory, not shared across deployment instances.",
        "Webhook signature handling has a missing-signing-secret JSON parse fallback; production configuration was not inspected.",
        "Remaining local-midnight streak countdowns can disagree with the UTC product day.",
      ],
    },
    production,
    development: {
      schema_status: observationsCurrent && developmentSchema?.status === "VERIFIED_SCHEMA_ONLY" ? "VERIFIED_SCHEMA_ONLY" : "UNKNOWN",
      observed_at: observations.observed_at,
      migration_0002: observationsCurrent && developmentSchema?.tables.includes("directives") ? "EXPECTED_OBJECTS_PRESENT" : "UNKNOWN",
      migration_0003: observationsCurrent && developmentSchema?.constraints?.length ? "EXPECTED_INSPECTED_OBJECTS_PRESENT_WITH_LEGACY_NOT_VALID_CHECKS" : "UNKNOWN",
      validation_note: "Object inspection is not migration-ledger validation and did not inspect legacy data.",
    },
    roadmap: Object.fromEntries(roadmap.map(([id, area, status]) => [id, {
      status: product[area].requires_reaudit ? "UNKNOWN" : status,
      evidence_area: area, production_status: product[area].production_status,
      note: "Evidence-derived capability grouping, not authorization to implement a roadmap stage or a claim that every stage criterion is complete.",
    }])),
    claim_safety: Object.fromEntries(["safe", "qualifier_required", "unsafe"].map(bucket => [bucket,
      claimSafety.filter(([, category, refs]) =>
        (refs.some(id => product[id].requires_reaudit) && category === "safe" ? "qualifier_required" : category) === bucket
      ).map(([claim, , refs, qualification]) => ({
        claim, evidence_areas: refs,
        qualification: refs.every(id => !product[id].requires_reaudit) ? qualification : `Reaudit required before use. Previous qualification: ${qualification}`,
        current_evidence_verified: refs.every(id => !product[id].requires_reaudit),
        scope: "Source capability classification, not verified production availability or efficacy.",
      })),
    ])),
    blockers: [
      { id: "production_directive_schema_gap", active: schemaVerified ? missingDirectiveSchema : "UNKNOWN", evidence: `${DIR}/observations.json`, summary: "Production lacks the inspected Directive schema prerequisites; source presence must not be marketed as verified live availability." },
      { id: "production_security_schema_gap", active: schemaVerified ? securityConstraintsAbsent : "UNKNOWN", evidence: `${DIR}/observations.json`, summary: "Production lacks the security-foundation constraints/index inspected in development; no migration was applied." },
      { id: "historical_publish_sql_failure", active: "UNKNOWN", evidence: "lib/db/migrations/0003_security_foundation.sql", summary: "Historical malformed schema-diff SQL was not reproduced. Do not infer that a prior blocker is still active or resolved." },
    ],
    historical_findings: historicalFindings.map(item => ({
      ...item, classification: product[item.area].requires_reaudit ? "UNKNOWN" : item.classification,
      source_status: product[item.area].source_status,
      production_status: product[item.area].production_status,
      qualification: "Correction is source-scoped; consult separate production/schema evidence.",
    })),
    state_delta: {
      compared_to: { generated_at: baseline.generated_at, file_sha256: baseline.file_sha256, document_count: baseline.document_count, note: "Pinned historical baseline; not input to current status classification." },
      areas: evaluated.map(item => ({
        area: item.id, previous_status: baseline.areas[item.id] ?? null,
        current_status: item.source_status, change: classifyDelta(baseline.areas[item.id], item.source_status),
      })),
    },
    evidence_summary: {
      areas_audited: evaluated.length, connections_audited: links.length,
      unique_evidence_files: Object.keys(seal.files).length,
      source_status_counts: Object.fromEntries(STATUS.map(status => [status, evaluated.filter(item => item.source_status === status).length])),
      tests: observations.tests ? { ...observations.tests, source_still_matches: testsCurrent, scope: "Mocked development unit tests; not live delivery, physical-device or production verification." } : { status: "NOT_RUN" },
      output_secret_scan: "PASSED_SCOPED_PATTERNS",
      no_product_code_modified: true, no_database_modified: true,
      inspection_boundary: "First-party product code/config/schema under the three Vital Sync artifacts and lib, plus root workspace configuration. Excludes node_modules, build caches, generated runtime outputs, marketing reports and external workflow code. Mockup sandbox is not product implementation.",
    },
    handoff: {
      authority: "A CURRENT_VERIFIED source export outranks an older stale GitHub/Workflow snapshot, but does not prove deployed production behavior.",
      consumer_rule: "Recompute age from generated_at and compare source identity/fingerprints. Never treat UNKNOWN, stale observations, or not-production-verified states as live. Reaudit changed source before renewing the seal.",
      chain: ["Replit product-state export", "Workflow 01 reconciliation", "Workflow 02 marketing intelligence"],
      workflow_03: "Separate analytics analysis; this export does not compute funnels, retention or cohorts.",
      stop_condition: "No product fixes, migrations, publication, external workflow changes or automatic synchronization.",
    },
  };
  output.semantic_sha256 = semanticDigest(output);
  validateExport(output);
  return output;
}

export function semanticDigest(output) {
  const { generated_at, freshness, production, state_delta, evidence_summary, semantic_sha256, ...rest } = output;
  const { source_age_hours, ...stableProduction } = production;
  return sha(stable({ ...rest, production: stableProduction, evidence_summary: { ...evidence_summary, tests: evidence_summary.tests } }));
}

export function validateExport(output) {
  validateSchema(output, load(ROOT, `${DIR}/product-state.schema.json`));
  if (output.schema_version !== "1.0.0" || !Number.isFinite(Date.parse(output.generated_at))) throw new Error("Invalid export identity/timestamp");
  for (const key of ["source", "freshness", "product", "connections", "security", "production", "roadmap", "claim_safety", "blockers", "evidence_summary"]) {
    if (!output[key]) throw new Error(`Missing required section: ${key}`);
  }
  for (const claim of [...Object.values(output.product), ...output.connections]) {
    const status = claim.source_status ?? claim.status;
    if (!(claim.from ? CONNECTION_STATUS : STATUS).includes(status)) throw new Error(`Invalid status: ${claim.id}`);
    if (!["HIGH", "MEDIUM", "LOW"].includes(claim.confidence) || !claim.evidence.length) throw new Error(`Missing claim evidence/confidence: ${claim.id}`);
    for (const item of claim.evidence) {
      if (!item.path || !item.symbol || !item.reason) throw new Error(`Incomplete evidence: ${claim.id}`);
      if (status !== "UNKNOWN" && (!item.verified || !item.line || !/^[a-f0-9]{64}$/.test(item.sha256))) throw new Error(`Unverified evidence: ${claim.id}`);
    }
    for (const detail of claim.details ?? []) {
      if (!STATUS.includes(detail.source_status) || !detail.evidence_areas.every(id => output.product[id])) throw new Error(`Invalid sub-capability evidence/status: ${claim.id}`);
    }
  }
  if (output.semantic_sha256 !== semanticDigest(output)) throw new Error("Semantic digest mismatch");
  const serialized = JSON.stringify(output);
  const sensitive = scanForSensitiveOutput(serialized);
  if (sensitive.length) throw new Error(`Sensitive-output scan failed (${sensitive.join(", ")}); values withheld`);
  return true;
}

export function renderReport(output) {
  const groups = status => Object.values(output.product).filter(area => area.source_status === status).map(area => area.id).join(", ") || "None established";
  const rows = Object.values(output.product).map(area => `| ${area.id} | ${area.source_status} | ${area.production_status} | ${area.confidence} | ${area.summary} |`).join("\n");
  const evidence = Object.values(output.product).map(area => `### ${area.id}\n${area.evidence.map(e => `- \`${e.path}:${e.line ?? "?"}\` — \`${e.symbol}\`: ${e.reason} [fingerprint ${e.verified ? "verified" : "changed/missing"}]`).join("\n")}${area.details ? `\n\nSub-capabilities (see referenced areas' source evidence):\n${area.details.map(detail => `- ${detail.id}: **${detail.source_status}** — ${detail.summary} Evidence areas: ${detail.evidence_areas.join(", ")}.`).join("\n")}` : ""}`).join("\n\n");
  return `# VITAL SYNC — AUTHORITATIVE PRODUCT STATE EXPORT REPORT

## 1–6. Export identity and freshness
- Exporter: \`${DIR}/export.mjs\` (Node built-ins; no credentials/network/database client).
- Canonical machine handoff: \`${OUTPUT}\`. Existing root location retained; no competing product-state JSON.
- Human report: \`${REPORT}\`.
- Generated: ${output.generated_at}. Source freshness: **${output.freshness.status}**, scope **${output.freshness.scope}**.
- Source commit: \`${output.source.git_commit}\`; branch: \`${output.source.git_branch}\`.
- Inventory: ${output.source.inspected_file_count} files; digest \`${output.source.product_inventory_sha256}\`.
- Source method: ${output.source.verification_method}; human audit: ${output.freshness.human_audit_at}.
- Package version: ${output.source.application_version} (not a release/build identifier).
- Deployment identifier/source commit: unavailable. A successful deployment build is not proof it matches this source.

## 7–13. Audited product areas
- Areas: ${output.evidence_summary.areas_audited}. Connections: ${output.evidence_summary.connections_audited}.
- IMPLEMENTED: ${groups("IMPLEMENTED")}
- PARTIAL: ${groups("PARTIAL")}
- MISSING: ${groups("MISSING")}
- BROKEN: ${groups("BROKEN")} (not used as a synonym for incomplete).
- BLOCKED source areas: ${groups("BLOCKED")}. Production blockers are separate below.

| Area | Source status | Production status | Confidence | Scope / limitation |
|---|---|---|---|---|
${rows}

## 14–15. Development/production and security
- Observation timestamp: ${output.production.observed_at}; freshness: ${output.production.observations_status}.
- Development Directive schema: ${output.development.migration_0002}.
- Development security objects: ${output.development.migration_0003}.
- Production Directive migration-equivalent objects: **${output.production.migration_0002}**.
- Production security migration-equivalent objects: **${output.production.migration_0003}**.
- Catalog-only read-only inspection; no personal/application rows queried and no database writes.
- Legacy NOT VALID ownership checks protect new/updated writes without proving historical ownership cleanliness. Development still retains nullable legacy columns.
- Auth/route scoping and private-squad filters exist; no blanket security or live cross-user-isolation guarantee.
- Analytics limiter is process-local. Webhook handling has a missing-signing-secret fallback; deployed configuration was not inspected.

## 16–21. Critical systems and depth
${["directive_engine", "directive_mission_connection", "squads", "analytics", "ai_coach_context", "training_depth", "apple_health", "wearables"].map(id => `- ${id}: **${output.product[id].source_status}** — ${output.product[id].summary}`).join("\n")}

## 8. Cross-system connections
| From | To | Status | Actual flow / boundary |
|---|---|---|---|
${output.connections.map(c => `| ${c.from} | ${c.to} | ${c.status} | ${c.summary} |`).join("\n")}

## 22. Evidence-derived roadmap
${Object.entries(output.roadmap).map(([name, value]) => `- ${name}: **${value.status}**; production: ${value.production_status}; evidence area: ${value.evidence_area}.`).join("\n")}
These are capability groupings, not completion of every roadmap criterion and not authorization to start further stages.

## 23. Reverified historical findings
${output.historical_findings.map(f => `- ${f.finding}: **${f.classification}** in source; source ${f.source_status}, production ${f.production_status}.`).join("\n")}

## 24. State delta
Historical baseline: ${output.state_delta.compared_to.generated_at}, ${output.state_delta.compared_to.document_count} concatenated legacy documents. Baseline statuses are not current evidence. It is pinned so repeat runs do not shift the comparison window.
${output.state_delta.areas.map(d => `- ${d.area}: ${d.previous_status ?? "no prior area"} → ${d.current_status} (${d.change}).`).join("\n")}

## 25. Claim safety
${Object.entries(output.claim_safety).map(([bucket, entries]) => `### ${bucket}\n${entries.map(entry => `- ${entry.claim}: ${entry.qualification}`).join("\n")}`).join("\n")}
All safety classifications concern source-supported capability, not verified production availability or demonstrated health/retention effects. Workflow 02 still owns marketing.

## 26. Production blockers
${output.blockers.map(b => `- ${b.id}: active=${b.active}. ${b.summary}`).join("\n")}
The historical malformed Publish schema-diff SQL blocker is **UNKNOWN**, not assumed active and not declared resolved. Publish was not invoked.

## 27–29. Validation
- JSON structure/status/evidence/timestamp validation: passed before writing.
- Scoped output secret/contact/connection-string pattern scan: passed before writing. This is not an exhaustive application credential audit.
- Development mocked unit tests: ${output.evidence_summary.tests.passed ?? 0} passed, ${output.evidence_summary.tests.failed ?? 0} failed; current source matches run: ${output.evidence_summary.tests.source_still_matches}.
- Semantic digest: \`${output.semantic_sha256}\`. Repeat-run result is recorded in \`reports/vital_sync/export_validation.json\` by the verification command; do not infer it merely from this report.

## 30–33. Files and non-mutation boundary
- Exporter/audit/validation files: \`${DIR}/\`; generated handoff: \`${OUTPUT}\`; report/validation evidence: \`reports/vital_sync/\`.
- Product runtime code modified by this task: **NO**.
- Database/schema/production data modified: **NO**.
- External Workflow 01/02/03, marketing, synchronization and production publishing modified: **NO**.
- Created: \`scripts/product-state/{catalog.mjs,export.mjs,schema-validator.mjs,product-state.schema.json,export.test.mjs,verify.mjs,README.md,observations.json,reviewed-evidence.json,historical-baseline.json}\`, this report, and \`reports/vital_sync/export_validation.json\`.
- Changed: existing root \`${OUTPUT}\`, replacing malformed concatenated legacy exports with one validated document.

## A–L. Explicit handoff answers
A. Current Replit source rather than old Workflow/GitHub state: **YES**; see inventory, commit and fingerprints.
B. Exact verification time: **YES**, generated_at and freshness.verified_at; original human review and schema observation times are distinct.
C. Source vs production distinguishable: **YES**, separate statuses and schema evidence.
D. Important statuses backed by evidence: **${Object.values(output.product).every(item => !item.requires_reaudit) ? "YES" : "PARTIALLY; changed claims require reaudit"}**, paths/symbols/lines/hashes; changed evidence becomes UNKNOWN.
E. Old Squad authentication/privacy findings reverified: **${!output.product.squad_authorization.requires_reaudit && !output.product.squad_privacy.requires_reaudit ? "YES" : "NO; reaudit required"}**, current middleware/filter flows and mocked tests.
F. Directive Engine reverified: **${!output.product.directive_engine.requires_reaudit ? "YES" : "NO; reaudit required"}**, not inferred from an old report.
G. Directive-to-Mission reverified: **${!output.product.directive_mission_connection.requires_reaudit ? "YES" : "NO; reaudit required"}**, current selection and persistence flow.
H. Database security separated by environment: **YES**, read-only catalogs and source migrations.
I. Can an older stale mirror override CURRENT_VERIFIED source truth: **NO**.
J. Product features changed to improve the report: **NO**.
K. Database/production data modified: **NO**.
L. Safe Workflow 01 handoff: **${output.freshness.status === "CURRENT_VERIFIED" ? "YES within the documented scope" : "ONLY as a qualified export with unknown claims; reaudit needed for authoritative current conclusions"}** after the validation command passes; not a production-readiness certification.

## Evidence references
${evidence}
`;
}

function captureBaseline(root) {
  const baselinePath = `${DIR}/historical-baseline.json`;
  if (fs.existsSync(path.join(root, baselinePath))) throw new Error("Historical baseline already exists; refusing to move comparison history");
  const bytes = fs.readFileSync(path.join(root, OUTPUT));
  const input = bytes.toString("utf8");
  let start = 0, depth = 0, quoted = false, escaped = false, last, count = 0;
  for (let i = 0; i < input.length; i++) {
    const char = input[i];
    if (quoted) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"') quoted = false;
    } else if (char === '"') quoted = true;
    else if (char === "{") { if (depth === 0) start = i; depth++; }
    else if (char === "}") {
      depth--;
      if (depth === 0) { last = JSON.parse(input.slice(start, i + 1)); count++; }
    }
  }
  if (!last || depth !== 0) throw new Error("Unable to read historical baseline safely");
  save(root, baselinePath, {
    generated_at: last.generated_at, file_sha256: sha(bytes), document_count: count,
    areas: Object.fromEntries(Object.entries(last.areas ?? {}).map(([id, item]) => [id, item.status])),
    note: "Historical comparison only; current source conclusions never read these statuses.",
  });
}

function sealReviewedAudit(root) {
  const current = inventory(root);
  const evidence = [...areas, ...connections].flatMap(item => item.evidence);
  const files = {};
  for (const item of evidence) {
    if (!current.files[item.path] || !fs.readFileSync(path.join(root, item.path), "utf8").includes(item.anchor)) {
      throw new Error(`Reviewed evidence does not exist: ${item.path} :: ${item.anchor}`);
    }
    files[item.path] = current.files[item.path];
  }
  save(root, `${DIR}/reviewed-evidence.json`, {
    reviewed_at: new Date().toISOString(), method: "Human direct-source audit; file fingerprints are revalidation, not semantic inference.",
    inventory_sha256: current.digest, catalog_sha256: sha(fs.readFileSync(path.join(root, `${DIR}/catalog.mjs`))),
    files,
  });
}

function recordTests(root, file) {
  const report = JSON.parse(fs.readFileSync(file, "utf8"));
  const observations = load(root, `${DIR}/observations.json`);
  observations.tests = {
    verified_at: new Date(report.startTime).toISOString(),
    passed: report.numPassedTests, failed: report.numFailedTests,
    source_inventory_sha256: inventory(root).digest,
    suites: report.testResults.map(suite => ({
      path: path.relative(root, suite.name), status: suite.status,
      tests: suite.assertionResults.length,
    })),
  };
  save(root, `${DIR}/observations.json`, observations);
}

export function writeExport(root = ROOT, now = new Date()) {
  const output = buildExport(root, now);
  const report = renderReport(output);
  const reportSensitive = scanForSensitiveOutput(report);
  if (reportSensitive.length) throw new Error(`Readable-report sensitive scan failed (${reportSensitive.join(", ")}); values withheld`);
  save(root, OUTPUT, output);
  save(root, REPORT, report);
  return output;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    if (process.argv.includes("--capture-historical-baseline")) captureBaseline(ROOT);
    else if (process.argv.includes("--seal-reviewed-audit")) sealReviewedAudit(ROOT);
    else if (process.argv.includes("--record-test-report")) recordTests(ROOT, process.argv[process.argv.indexOf("--record-test-report") + 1]);
    else {
      const output = writeExport();
      console.log(JSON.stringify({ output: OUTPUT, freshness: output.freshness.status, areas: output.evidence_summary.areas_audited, connections: output.evidence_summary.connections_audited, semantic_sha256: output.semantic_sha256 }));
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
