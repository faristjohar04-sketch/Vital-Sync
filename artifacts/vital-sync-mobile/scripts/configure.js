/**
 * configure.js — Fast production configure step
 *
 * Updates pre-built Expo bundles and manifests with the deployment domain.
 * No Metro involved — runs in <1 second.
 *
 * Requires: static-build/ to be pre-built and committed to the repo.
 * Run scripts/build.js locally whenever mobile app code changes, then commit
 * the updated static-build/ directory before deploying.
 */

"use strict";

const fs = require("fs");
const path = require("path");

const projectRoot = path.resolve(__dirname, "..");
const staticBuild = path.join(projectRoot, "static-build");

function getDeploymentDomain() {
  const candidates = [
    process.env.REPLIT_INTERNAL_APP_DOMAIN,
    process.env.REPLIT_DEV_DOMAIN,
    process.env.EXPO_PUBLIC_DOMAIN,
  ];
  for (const candidate of candidates) {
    if (candidate) {
      const normalized = /^https?:\/\//i.test(candidate)
        ? candidate
        : `https://${candidate}`;
      return new URL(normalized).host;
    }
  }
  throw new Error(
    "No deployment domain found. Set REPLIT_INTERNAL_APP_DOMAIN, REPLIT_DEV_DOMAIN, or EXPO_PUBLIC_DOMAIN.",
  );
}

function getOldDomain() {
  // Extract the domain that was used when bundles were pre-built.
  // It is embedded in the existing ios manifest launchAsset URL.
  const manifestPath = path.join(staticBuild, "ios", "manifest.json");
  if (!fs.existsSync(manifestPath)) return null;
  try {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf-8"));
    const url = manifest?.launchAsset?.url;
    if (url) return new URL(url).host;
  } catch {
    // ignore parse errors
  }
  return null;
}

function getTimestampDir() {
  if (!fs.existsSync(staticBuild)) {
    throw new Error(
      "static-build/ not found. Run scripts/build.js locally and commit the output before deploying.",
    );
  }
  const entries = fs
    .readdirSync(staticBuild)
    .filter((e) => /^\d+-\d+$/.test(e));
  if (entries.length === 0) {
    throw new Error("No timestamped bundle directory found in static-build/.");
  }
  // Use the most-recent directory if multiple exist.
  entries.sort((a, b) => Number(b.split("-")[0]) - Number(a.split("-")[0]));
  return entries[0];
}

function replaceAll(str, from, to) {
  return str.split(from).join(to);
}

async function main() {
  console.log("Configuring static Expo deployment...");

  const newDomain = getDeploymentDomain();
  const oldDomain = getOldDomain();
  const timestamp = getTimestampDir();

  console.log(`New domain : ${newDomain}`);
  console.log(`Old domain : ${oldDomain ?? "(none — first configure)"}`);
  console.log(`Timestamp  : ${timestamp}`);

  const newBaseUrl = `https://${newDomain}`;
  const oldBaseUrl = oldDomain ? `https://${oldDomain}` : null;

  if (oldDomain === newDomain) {
    console.log("Domain unchanged — skipping URL rewrites.");
  } else if (oldBaseUrl) {
    // Rewrite domain in bundle files.
    for (const platform of ["ios", "android"]) {
      const bundlePath = path.join(
        staticBuild,
        timestamp,
        "_expo",
        "static",
        "js",
        platform,
        "bundle.js",
      );
      if (!fs.existsSync(bundlePath)) {
        console.warn(`Warning: ${platform} bundle not found — skipping.`);
        continue;
      }
      let bundle = fs.readFileSync(bundlePath, "utf-8");
      bundle = replaceAll(bundle, oldBaseUrl, newBaseUrl);
      fs.writeFileSync(bundlePath, bundle);
      console.log(`Updated ${platform} bundle URLs.`);
    }
  }

  // Rewrite manifests unconditionally so the launchAsset URL is always current.
  for (const platform of ["ios", "android"]) {
    const manifestPath = path.join(staticBuild, platform, "manifest.json");
    if (!fs.existsSync(manifestPath)) {
      console.warn(`Warning: ${platform} manifest not found — skipping.`);
      continue;
    }
    let content = fs.readFileSync(manifestPath, "utf-8");
    if (oldBaseUrl && oldDomain !== newDomain) {
      content = replaceAll(content, oldBaseUrl, newBaseUrl);
      content = replaceAll(content, oldDomain, newDomain);
    }
    fs.writeFileSync(manifestPath, content);
    console.log(`Updated ${platform} manifest.`);
  }

  console.log("Configure complete!");
}

main().catch((err) => {
  console.error("Configure failed:", err.message);
  process.exit(1);
});
