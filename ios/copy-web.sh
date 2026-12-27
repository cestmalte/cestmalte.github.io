#!/bin/sh
# Build step "Copy the map": packs the version that cestmalte.eu/explore points to into the app.
set -e
SITE="$SRCROOT/.."
OUT="$TARGET_BUILD_DIR/$UNLOCALIZED_RESOURCES_FOLDER_PATH"
VERSION=$(sed -n 's#.*http-equiv="refresh".*url=/\(v[0-9.]*\)/".*#\1#p' "$SITE/explore/index.html")
[ -f "$SITE/$VERSION/index.html" ] || { echo "error: no website version found in explore/index.html"; exit 1; }
if [ "$1" = widget ]; then
  mkdir -p "$OUT"
  cp "$SITE/$VERSION/data/core/entities.json" "$SITE/$VERSION/data/core/countries.json" "$OUT/"
  exit 0
fi
mkdir -p "$OUT/web"
rsync -a --delete --exclude scripts --exclude data/input --exclude sw.js --exclude og.png --exclude .DS_Store "$SITE/$VERSION/" "$OUT/web/"
echo "$VERSION" > "$OUT/web/version.txt"
cp "$SRCROOT/web/ios-app.css" "$OUT/web/"
cp "$SRCROOT/web/bridge.js" "$OUT/bridge.js"
echo "Packed $VERSION"
