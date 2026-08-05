#!/usr/bin/env bash
# Run Playwright E2E tests, auto-discovering libgbm.so.1 in the Nix store.
#
# Context: On Replit (NixOS-based), Playwright's Chromium needs libgbm.so.1
# which lives in a mesa-libgbm Nix store package.  Rather than a hard-coded
# hash, this script scans only the top-level /nix/store listing (fast: < 1 s)
# to find the correct lib directory dynamically.
#
# On standard Ubuntu run `npx playwright install-deps chromium` first;
# that populates /usr/lib and no LD_LIBRARY_PATH override is needed.
set -euo pipefail

EXTRA_LIB=""

if [[ -d /nix/store ]]; then
  # Top-level /nix/store listing is fast (just dir entries, no recursion).
  # Pick the newest mesa-libgbm version (sort -V picks highest semver).
  MESA_PKG=$(ls /nix/store 2>/dev/null \
    | grep "^[a-z0-9]*-mesa-libgbm-" \
    | sort -V | tail -1 || true)

  if [[ -n "$MESA_PKG" ]]; then
    LIB_DIR="/nix/store/$MESA_PKG/lib"
    if [[ -f "$LIB_DIR/libgbm.so.1" ]]; then
      EXTRA_LIB="$LIB_DIR"
      echo "[e2e] libgbm.so.1 found in $LIB_DIR"
    fi
  fi
fi

if [[ -n "$EXTRA_LIB" ]]; then
  export LD_LIBRARY_PATH="${EXTRA_LIB}${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
fi

exec npx playwright test --config playwright.config.ts "$@"
