import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { areas, connections } from "./catalog.mjs";
import { inventory, evaluateClaim, classifyDelta, scanForSensitiveOutput, semanticDigest, buildExport, validateExport, sha, ROOT } from "./export.mjs";
import { validateSchema } from "./schema-validator.mjs";

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "vital-product-state-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const relative = "artifacts/api-server/src/example.ts";
  fs.mkdirSync(path.dirname(path.join(root, relative)), { recursive: true });
  fs.writeFileSync(path.join(root, relative), "// reviewed implementation\nexport const feature = true;\n");
  const current = inventory(root);
  const seal = { files: current.files, inventory_sha256: current.digest };
  const claim = { id: "example", status: "IMPLEMENTED", summary: "Reviewed capability", evidence: [{ path: relative, anchor: "export const feature", reason: "Functional implementation audited." }] };
  return { root, relative, current, seal, claim };
}

test("reviewed evidence verifies actual bytes and line references", t => {
  const f = fixture(t);
  const actual = evaluateClaim(f.claim, f.seal, f.current, f.root);
  assert.equal(actual.source_status, "IMPLEMENTED");
  assert.equal(actual.evidence[0].line, 2);
  assert.equal(actual.requires_reaudit, false);
});

test("a retained feature name cannot preserve status after implementation changes", t => {
  const f = fixture(t);
  fs.writeFileSync(path.join(f.root, f.relative), "export const feature = false;");
  const actual = evaluateClaim(f.claim, f.seal, inventory(f.root), f.root);
  assert.equal(actual.source_status, "UNKNOWN");
  assert.equal(actual.confidence, "LOW");
});

test("deleted evidence downgrades without crashing", t => {
  const f = fixture(t);
  fs.unlinkSync(path.join(f.root, f.relative));
  const actual = evaluateClaim(f.claim, f.seal, inventory(f.root), f.root);
  assert.equal(actual.source_status, "UNKNOWN");
  assert.equal(actual.evidence[0].line, null);
});

test("missing anchor downgrades even if the file fingerprint is reviewed", t => {
  const f = fixture(t);
  f.claim.evidence[0].anchor = "nonexistentSymbol";
  assert.equal(evaluateClaim(f.claim, f.seal, f.current, f.root).source_status, "UNKNOWN");
});

for (const status of ["MISSING", "PARTIAL"]) {
  test(`${status} findings require whole-inventory stability`, t => {
    const f = fixture(t);
    f.claim.status = status;
    assert.equal(evaluateClaim(f.claim, f.seal, f.current, f.root).source_status, status);
    fs.writeFileSync(path.join(f.root, "artifacts/api-server/src/new-feature.ts"), "export const newFeature = true;");
    assert.equal(evaluateClaim(f.claim, f.seal, inventory(f.root), f.root).source_status, "UNKNOWN");
  });
}

test("changed catalog invalidation empties the trusted fingerprint set", t => {
  const f = fixture(t);
  assert.equal(evaluateClaim(f.claim, { ...f.seal, files: {} }, f.current, f.root).source_status, "UNKNOWN");
});

test("inventory ignores build caches and symlinks but includes new product source", t => {
  const f = fixture(t);
  fs.mkdirSync(path.join(f.root, "artifacts/api-server/dist"));
  fs.writeFileSync(path.join(f.root, "artifacts/api-server/dist/generated.js"), "generated");
  fs.symlinkSync(f.root, path.join(f.root, "artifacts/api-server/cycle"));
  assert.equal(inventory(f.root).digest, f.current.digest);
});

test("connection evidence is subject to the same downgrade policy", t => {
  const f = fixture(t);
  const actual = evaluateClaim({ ...f.claim, from: "a", to: "b", status: "CONNECTED" }, { ...f.seal, files: {} }, f.current, f.root);
  assert.equal(actual.status, "UNKNOWN");
});

test("delta does not equate a source implementation with a live deployment", () => {
  assert.equal(classifyDelta("BROKEN", "IMPLEMENTED"), "RESOLVED");
  assert.equal(classifyDelta("MISSING", "PARTIAL"), "IMPROVED");
  assert.equal(classifyDelta("IMPLEMENTED", "UNKNOWN"), "UNKNOWN");
  assert.equal(classifyDelta("IMPLEMENTED", "MISSING"), "REGRESSED");
});

test("semantic digest excludes clock-only changes, includes capability and observation changes", () => {
  const value = { generated_at: "a", freshness: { verified_at: "a" }, production: { source_age_hours: 0, migration_0002: "NOT_APPLIED" }, state_delta: {}, evidence_summary: { tests: {} }, product: { x: "IMPLEMENTED" } };
  const copy = structuredClone(value);
  copy.generated_at = "b";
  copy.freshness.verified_at = "b";
  copy.production.source_age_hours = 1;
  assert.equal(semanticDigest(value), semanticDigest(copy));
  copy.product.x = "UNKNOWN";
  assert.notEqual(semanticDigest(value), semanticDigest(copy));
  copy.product.x = "IMPLEMENTED";
  copy.production.migration_0002 = "UNKNOWN";
  assert.notEqual(semanticDigest(value), semanticDigest(copy));
});

test("sensitive output scanner catches synthetic credentials without exposing them", () => {
  for (const sample of [
    ["sk", "live", "A".repeat(30)].join("_"),
    "postgresql:" + "//name:example@db.invalid/db",
    JSON.stringify({ access_token: "synthetic-sensitive-value" }),
    "Bearer " + "x".repeat(30),
    "-----BEGIN PRIVATE KEY-----",
    "synthetic" + "@example.invalid",
  ]) assert.ok(scanForSensitiveOutput(sample).length > 0);
  assert.deepEqual(scanForSensitiveOutput('{"status":"IMPLEMENTED","value":null}'), []);
});

test("schema rejects incorrect types, statuses, timestamps and unsupported rules", () => {
  assert.throws(() => validateSchema("bad", { type: "object" }), /type mismatch/);
  assert.throws(() => validateSchema("LIVE", { enum: ["IMPLEMENTED"] }), /enum mismatch/);
  assert.throws(() => validateSchema("not-a-date", { type: "string", format: "date-time" }), /timestamp/);
  assert.throws(() => validateSchema({}, { type: "object", required: ["source"] }), /required/);
  assert.throws(() => validateSchema({}, { unsupportedKeyword: true }), /Unsupported/);
});

test("capability catalog has unique identities and currently real source anchors", () => {
  assert.equal(new Set(areas.map(a => a.id)).size, areas.length);
  assert.equal(new Set(connections.map(a => a.id)).size, connections.length);
  for (const entry of [...areas, ...connections]) {
    for (const evidence of entry.evidence) {
      assert.ok(fs.readFileSync(path.join(ROOT, evidence.path), "utf8").includes(evidence.anchor), `Missing evidence anchor in ${evidence.path}`);
    }
  }
});

function completeFixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "vital-export-integration-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const names = new Set([
    ...[...areas, ...connections].flatMap(item => item.evidence.map(e => e.path)),
    "artifacts/vital-sync/package.json", "scripts/product-state/catalog.mjs",
    "scripts/product-state/observations.json", "scripts/product-state/historical-baseline.json",
  ]);
  for (const name of names) {
    fs.mkdirSync(path.dirname(path.join(root, name)), { recursive: true });
    fs.copyFileSync(path.join(ROOT, name), path.join(root, name));
  }
  const current = inventory(root);
  fs.writeFileSync(path.join(root, "scripts/product-state/reviewed-evidence.json"), JSON.stringify({
    reviewed_at: "2026-10-20T00:00:00.000Z", files: current.files,
    inventory_sha256: current.digest,
    catalog_sha256: sha(fs.readFileSync(path.join(root, "scripts/product-state/catalog.mjs"))),
  }));
  return root;
}

// No application imports or live services involved in these integration fixtures.
test("export separates current source from observed missing production schema", t => {
  const root = completeFixture(t);
  const observed = JSON.parse(fs.readFileSync(path.join(root, "scripts/product-state/observations.json")));
  const value = buildExport(root, new Date(observed.observed_at));
  assert.equal(value.freshness.status, "CURRENT_VERIFIED");
  assert.equal(value.product.directive_engine.source_status, "IMPLEMENTED");
  assert.equal(value.product.directive_engine.production_status, "BLOCKED");
  assert.equal(value.production.feature_runtime_verification, "NOT_VERIFIED");
  assert.equal(value.production.deployment_matches_current_source, "UNKNOWN");
  assert.equal(validateExport(value), true);
});

test("stale production observations cannot establish a current schema blocker", t => {
  const root = completeFixture(t);
  const observed = JSON.parse(fs.readFileSync(path.join(root, "scripts/product-state/observations.json")));
  const value = buildExport(root, new Date(Date.parse(observed.observed_at) + 25 * 3_600_000));
  assert.equal(value.production.observations_status, "STALE");
  assert.equal(value.production.migration_0002, "UNKNOWN");
  assert.equal(value.product.directive_engine.production_status, "NOT_VERIFIED");
  assert.equal(value.blockers[0].active, "UNKNOWN");
});

test("catalog tampering invalidates claims and moves formerly safe claims behind qualifications", t => {
  const root = completeFixture(t);
  fs.appendFileSync(path.join(root, "scripts/product-state/catalog.mjs"), "\n// changed after audit\n");
  const value = buildExport(root);
  assert.equal(value.freshness.status, "LIKELY_CURRENT");
  assert.equal(value.product.missions.source_status, "UNKNOWN");
  assert.equal(value.claim_safety.safe.length, 0);
  assert.ok(value.claim_safety.qualifier_required.some(item => item.claim === "Gamified consistency"));
});
