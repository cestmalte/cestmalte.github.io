#!/bin/sh
# v0.10: "Physical" start map layer from Natural Earth (public domain): big rivers, lakes,
# mountain ranges, deserts and high plateaus, plus a few famous peaks.
# Needs: npx mapshaper, and Natural Earth geojson files in $1 (from github.com/nvkelso/natural-earth-vector/geojson).
set -e
NE=${1:-../ne}
OUT=$(dirname "$0")/../data/physical.topo.json
npx mapshaper -i combine-files \
  "$NE/ne_50m_rivers_lake_centerlines.geojson" \
  "$NE/ne_110m_lakes.geojson" \
  "$NE/ne_50m_geography_regions_polys.geojson" \
  "$NE/ne_110m_geography_regions_elevation_points.geojson" \
  -rename-layers rivers,lakes,regions,peaks \
  -filter target=rivers 'scalerank <= 4' \
  -each target=rivers 'n = name' -filter-fields target=rivers n,scalerank \
  -filter target=lakes 'scalerank <= 1' -each target=lakes 'n = name' -filter-fields target=lakes n \
  -filter target=regions '(FEATURECLA == "Range/mtn" && SCALERANK <= 2) || (FEATURECLA == "Desert" && SCALERANK <= 3) || (FEATURECLA == "Plateau" && SCALERANK <= 1 && REGION != "Antarctica")' \
  -each target=regions 'n = NAME.toLowerCase().replace(/(^|[\s-])\S/g, s => s.toUpperCase()).replace(/ Mts\.$/, " Mountains"), k = FEATURECLA == "Range/mtn" ? "m" : FEATURECLA == "Desert" ? "d" : "p", r = SCALERANK' \
  -filter-fields target=regions n,k,r \
  -filter target=peaks '!!name && ["Mount Everest","Mount Kilimanjaro","Cerro Aconcagua","Denali","Gora Elbrus","Mount Kosciuszko","K2"].indexOf(name) >= 0' \
  -each target=peaks 'n = name.replace("Gora ", "Mount ").replace("Cerro ", ""), e = elevation' -filter-fields target=peaks n,e \
  -simplify 12% keep-shapes target=rivers,lakes,regions \
  -o format=topojson quantization=20000 "$OUT" target=rivers,lakes,regions,peaks
# tidy a few names and drop regions that aren't really deserts/ranges on a world map
python3 - "$OUT" <<'PY'
import json, sys
p = sys.argv[1]; t = json.load(open(p))
FIX = {"Desierto De Atacama": "Atacama Desert", "Karakoram Ra.": "Karakoram", "Plateau Of Tibet": "Tibetan Plateau",
       "Rub’ Al Khali": "Rub’ al Khali", "Chaîne Annamitique": "Annamite Range", "Queen Maude Mountains": "Queen Maud Mountains"}
DROP = {"Punjab", "Península Ibérica", "Western Plateau", "Caatingas", "Siwalik Hills"}
g = t["objects"]["regions"]["geometries"]
t["objects"]["regions"]["geometries"] = [x for x in g if x["properties"]["n"] not in DROP]
for x in t["objects"]["regions"]["geometries"]:
    x["properties"]["n"] = FIX.get(x["properties"]["n"], x["properties"]["n"])
json.dump(t, open(p, "w"), separators=(",", ":"))
PY
