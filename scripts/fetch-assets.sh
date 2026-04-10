#!/usr/bin/env bash
#
# fetch-assets.sh — download and extract the binary asset bundle for The Expo.
#
# The project's heavy assets (3D car models, sprite sheets, tile packs) are not
# stored in git. Instead they're published as a GitHub Release artifact and
# extracted into client/public/models/ by this script.
#
# Bump ASSETS_VERSION when a new bundle is published; the tag must exist on
# https://github.com/nullEFFORT/the-expo/releases
#
# Requires: curl, unzip, and (for private repos) a GitHub token with `repo` scope
#   in $GITHUB_TOKEN or the `gh` CLI authenticated with read access.
#
set -euo pipefail

REPO="nullEFFORT/the-expo"
ASSETS_VERSION="v1.0.0"
ASSETS_FILE="expo-assets-${ASSETS_VERSION}.zip"

# Resolve repo root relative to this script
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DEST="$ROOT/client/public"
MODELS_DIR="$DEST/models"

# ── Token discovery ──────────────────────────────────────────────────────────
TOKEN=""
if [ -n "${GITHUB_TOKEN:-}" ]; then
  TOKEN="$GITHUB_TOKEN"
elif command -v gh >/dev/null 2>&1; then
  TOKEN="$(gh auth token 2>/dev/null || true)"
fi

if [ -z "$TOKEN" ]; then
  # For private repos the remote URL often has a short-lived App token in it.
  TOKEN="$(cd "$ROOT" && git remote get-url origin 2>/dev/null | sed -n 's|https://[^:]*:\([^@]*\)@.*|\1|p')"
fi

if [ -z "$TOKEN" ]; then
  echo "⚠ No GitHub token found. Set GITHUB_TOKEN, run 'gh auth login',"
  echo "  or clone this repo over HTTPS with a credential helper."
  exit 1
fi

# ── Skip if already present ──────────────────────────────────────────────────
if [ -d "$MODELS_DIR" ] && [ "$(find "$MODELS_DIR" -type f 2>/dev/null | wc -l)" -gt 100 ]; then
  echo "✓ Assets already present at $MODELS_DIR (skipping download)."
  echo "  Delete that directory to force a fresh download."
  exit 0
fi

echo "→ Fetching asset release metadata for $REPO @ $ASSETS_VERSION..."
RELEASE_JSON="$(curl -sSL \
  -H "Authorization: token $TOKEN" \
  -H "Accept: application/vnd.github+json" \
  "https://api.github.com/repos/$REPO/releases/tags/$ASSETS_VERSION")"

ASSET_ID="$(printf '%s' "$RELEASE_JSON" \
  | python3 -c "import sys,json; data=json.load(sys.stdin); print(next((a['id'] for a in data.get('assets', []) if a['name']==\"$ASSETS_FILE\"), ''))")"

if [ -z "$ASSET_ID" ]; then
  echo "✘ Release $ASSETS_VERSION does not have an asset named $ASSETS_FILE"
  echo "  Available assets:"
  printf '%s' "$RELEASE_JSON" | python3 -c "import sys,json; [print('    - '+a['name']) for a in json.load(sys.stdin).get('assets', [])]" || true
  exit 1
fi

TMP_ZIP="$(mktemp -t expo-assets.XXXXXX.zip)"
trap 'rm -f "$TMP_ZIP"' EXIT

echo "→ Downloading $ASSETS_FILE..."
curl -L --fail \
  -H "Authorization: token $TOKEN" \
  -H "Accept: application/octet-stream" \
  -o "$TMP_ZIP" \
  "https://api.github.com/repos/$REPO/releases/assets/$ASSET_ID"

SIZE="$(du -h "$TMP_ZIP" | cut -f1)"
echo "→ Downloaded $SIZE to $TMP_ZIP"

mkdir -p "$DEST"
echo "→ Extracting into $DEST..."
unzip -qo "$TMP_ZIP" -d "$DEST"

COUNT="$(find "$MODELS_DIR" -type f 2>/dev/null | wc -l)"
echo "✓ Assets ready: $COUNT files in $MODELS_DIR"
