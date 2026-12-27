#!/bin/sh
# v0.10: data for the "Borders in history" map and the climate zones overlay. Both load only when used.
# Needs: npx mapshaper, python3 with rasterio.
# 1) Borders (no longer used since v0.14.5, see build_borders.py): github.com/aourednik/historical-basemaps (GPL-3.0), one file per year, dissolved by name.
#    r = the power a territory belonged to (from SUBJECTO), only where it differs from the name.
#    1945 is left out: that file already shows the post-1947 world (India and Pakistan, Indonesia).
#    curl -O https://raw.githubusercontent.com/aourednik/historical-basemaps/master/geojson/world_1800.geojson (etc.)
# 2) Climate: Köppen-Geiger main climate groups (Beck et al. 2018, CC BY 4.0), the 5-class 0.01° raster
#    KG_simplified_uint8.tif from github.com/JPL-Evapotranspiration-Algorithms/koppengeiger.
set -e
SRC=${1:-../hist}
D=$(dirname "$0")/../data
mkdir -p "$D/history"
for y in 1700 1715 1783 1800 1815 1880 1900 1914 1920 1930 1938 1960 1994; do
  npx mapshaper "$SRC/world_$y.geojson" -clean -filter-islands min-area=150km2 remove-empty \
    -each 'n=NAME||""; var s=SUBJECTO||""; if(s=="UK"||s=="Great Britain"||s=="United Kingdom of Great Britain and Ireland")s="United Kingdom"; r=(s&&s!=n&&n.indexOf("(")<0&&s.indexOf("(")<0&&s!=PARTOF)?s:""' \
    -filter-fields n,r -dissolve2 n copy-fields=r -simplify 8% keep-shapes -filter-slivers \
    -rename-layers b -o format=topojson quantization=8000 "$D/history/h$y.json"
done
python3 "$(dirname "$0")/climate_polygons.py" "$SRC/KG_simplified_uint8.tif" 12 /tmp/kg.geojson
npx mapshaper /tmp/kg.geojson -filter-islands min-area=400km2 remove-empty -dissolve2 z \
  -simplify 6% keep-shapes -filter-slivers -rename-layers z -o format=topojson quantization=5000 "$D/climate.topo.json"
