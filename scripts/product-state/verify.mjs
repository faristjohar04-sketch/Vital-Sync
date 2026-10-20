#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { ROOT, OUTPUT, writeExport, validateExport, scanForSensitiveOutput, sha } from "./export.mjs";

export function verifyExport() {
  const tests = execFileSync(process.execPath, ["--test", "--test-reporter=tap", "scripts/product-state/export.test.mjs"], {
    cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"],
  });
  const passed = Number(tests.match(/# pass (\d+)/)?.[1] ?? 0);
  const failed = Number(tests.match(/# fail (\d+)/)?.[1] ?? 0);
  if (!passed || failed) throw new Error("Exporter unit tests did not pass");
  const first = writeExport();
  const second = writeExport();
  const parsed = JSON.parse(fs.readFileSync(path.join(ROOT, OUTPUT), "utf8"));
  validateExport(parsed);
  const statuses = value => JSON.stringify({
    product: Object.fromEntries(Object.entries(value.product).map(([id, area]) => [id, [area.source_status, area.production_status]])),
    connections: value.connections.map(item => [item.id, item.status]),
    roadmap: value.roadmap,
    claim_safety: value.claim_safety,
  });
  if (first.semantic_sha256 !== second.semantic_sha256 || statuses(first) !== statuses(second)) {
    throw new Error("Repeat-run semantic/status determinism failed");
  }
  const files = [
    OUTPUT, "reports/vital_sync/Vital_Sync_Current_Product_State.md",
    "scripts/product-state/observations.json", "scripts/product-state/reviewed-evidence.json",
    "scripts/product-state/historical-baseline.json",
  ];
  for (const file of files) {
    const matches = scanForSensitiveOutput(fs.readFileSync(path.join(ROOT, file), "utf8"));
    if (matches.length) throw new Error(`Output scan failed: ${file}; rules=${matches.join(",")}; values withheld`);
  }
  const result = {
    verified_at: new Date().toISOString(),
    status: "PASSED",
    schema_validation: "PASSED",
    evidence_validation: "PASSED",
    output_secret_scan: { status: "PASSED_SCOPED_PATTERNS", inspected_files: files, limitation: "Output-only pattern scan; not proof of application-wide absence of credentials." },
    repeat_runs: 2,
    identical_semantic_digest: true,
    identical_product_connection_roadmap_claim_statuses: true,
    byte_identical_expected: false,
    timestamp_note: "Clock fields change; semantic digest excludes clock-only fields and the pinned historical delta.",
    semantic_sha256: second.semantic_sha256,
    source_inventory_sha256: second.source.product_inventory_sha256,
    exporter_unit_tests: { passed, failed },
    product_unit_tests: second.evidence_summary.tests,
    files: Object.fromEntries(files.map(file => [file, { sha256: sha(fs.readFileSync(path.join(ROOT, file))), bytes: fs.statSync(path.join(ROOT, file)).size }])),
    product_runtime_modified_by_exporter: false,
    database_access_by_exporter: false,
  };
  const serialized = `${JSON.stringify(result, null, 2)}\n`;
  if (scanForSensitiveOutput(serialized).length) throw new Error("Validation manifest output scan failed; values withheld");
  fs.writeFileSync(path.join(ROOT, "reports/vital_sync/export_validation.json"), serialized);
  console.log(JSON.stringify({ status: result.status, exporter_tests: passed, repeat_runs: 2, semantic_sha256: result.semantic_sha256 }));
  return result;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { verifyExport(); }
  catch (error) {
    // Test output can contain source excerpts; do not dump it automatically.
    console.error(error instanceof Error && error.message.startsWith("Command failed") ? "Exporter unit tests failed; run node --test scripts/product-state/export.test.mjs for local diagnostics." : error.message);
    process.exitCode = 1;
  }
}
