#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
TEST_ROOT="$(mktemp -d "${TMPDIR:-/tmp}/react-xray-release-test.XXXXXX")"
trap 'rm -rf "$TEST_ROOT"' EXIT

mkdir -p "$TEST_ROOT/demo" "$TEST_ROOT/scripts"
cp "$ROOT/package.json" "$ROOT/package-lock.json" "$ROOT/README.md" "$ROOT/CHANGELOG.md" "$TEST_ROOT/"
cp "$ROOT/demo/bookmarklet.js" "$ROOT/demo/userscript.js" "$TEST_ROOT/demo/"
cp "$ROOT/scripts/check-release-metadata.mjs" "$ROOT/scripts/prepare-release.mjs" "$TEST_ROOT/scripts/"

(
  cd "$TEST_ROOT"
  node scripts/check-release-metadata.mjs
  node scripts/prepare-release.mjs 0.1.1
  node scripts/check-release-metadata.mjs

  if node scripts/prepare-release.mjs 0.1.1 >/dev/null 2>&1; then
    echo "FAIL: release preparation accepted the current version" >&2
    exit 1
  fi
  if node scripts/prepare-release.mjs 0.0.9 >/dev/null 2>&1; then
    echo "FAIL: release preparation accepted a version downgrade" >&2
    exit 1
  fi
  if GITHUB_REF_NAME=v9.9.9 node scripts/check-release-metadata.mjs >/dev/null 2>&1; then
    echo "FAIL: release metadata accepted a mismatched tag" >&2
    exit 1
  fi
)

echo "PASS: release preparation and metadata guards"
