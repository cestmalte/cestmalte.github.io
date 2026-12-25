#!/bin/sh
# v0.14: older years for "Borders in history" (3000 BC to 1650), same source and steps as build_history_climate.sh:
# github.com/aourednik/historical-basemaps (GPL-3.0). BC years are named hm<year>.json. Usage: build_history14.sh <folder with world_*.geojson>
set -e
SRC=$1; D=$(dirname "$0")/../data/history
one() { npx -y mapshaper "$SRC/world_$1.geojson" -filter '!!NAME' -clean -filter-islands min-area=400km2 remove-empty \
  -each 'n=NAME.trim(); var s=SUBJECTO||""; r=(s&&s!=n&&n.indexOf("(")<0&&s!=PARTOF)?s:""' \
  -filter-fields n,r -dissolve2 n copy-fields=r -simplify "$3" keep-shapes -filter-slivers \
  -rename-layers b -o format=topojson quantization=8000 "$D/$2.json" 2>/dev/null; }
for y in 3000 2000 1500 1000 700 500 400 323 200 100 1; do one bc$y hm$y 12% & done; wait
for y in 100 200 300 400 500 600 700 800 900; do one $y h$y 12% & done; wait
for y in 1000 1100 1200 1279 1400 1530 1600 1650; do one $y h$y 10% & done; one 1492 h1492 6% & wait
