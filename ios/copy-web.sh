#!/bin/sh
# Build step "Copy the map": packs the newest version, which lives in explore/, into the app.
set -e
SITE="$SRCROOT/.."
OUT="$TARGET_BUILD_DIR/$UNLOCALIZED_RESOURCES_FOLDER_PATH"
MAP="$SITE/explore"
VERSION=$(sed -n 's/.*Travel Atlas \(v[0-9.]*\) .*/\1/p' "$MAP/js/settings.js" | head -1)
[ -f "$MAP/data/core/countries.json" ] || { echo "error: no map found in explore/"; exit 1; }
if [ "$1" = widget ]; then
  mkdir -p "$OUT"
  cp "$MAP/data/core/entities.json" "$MAP/data/core/countries.json" "$OUT/"
  exit 0
fi
mkdir -p "$OUT/web"
rsync -a --delete --exclude scripts --exclude data/input --exclude sw.js --exclude og.png --exclude .DS_Store "$MAP/" "$OUT/web/"
echo "$VERSION" > "$OUT/web/version.txt"
cp "$SRCROOT/web/ios-app.css" "$OUT/web/"
cp "$SRCROOT/web/bridge.js" "$OUT/bridge.js"
echo "Packed $VERSION"
