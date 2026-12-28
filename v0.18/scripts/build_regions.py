"""Build data/regions.topo.json (shapes of the areas in scripts/regions_data.py) and data/regions.json (text).
Needs Natural Earth 10m admin-1 GeoJSON (public domain) as argv[1] and npx mapshaper."""
import json, sys, subprocess, pathlib, tempfile
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from regions_data import R
ROOT = pathlib.Path(__file__).resolve().parents[1]
d = json.load(open(sys.argv[1]))
by = {}
for f in d["features"]:
    p = f["properties"]; by.setdefault(p["adm0_a3"], {})[p["name"]] = f
feats, text = [], {}
for c, items in R.items():
    if not items: continue
    text[c] = [[lv, t] for lv, t, _ in items]
    for lv, t, names in items:
        for n in names:
            f = by[c][n]
            feats.append({"type": "Feature", "properties": {"c": c, "lv": lv, "n": n}, "geometry": f["geometry"]})
tmp = pathlib.Path(tempfile.mkdtemp()) / "regions.geojson"
tmp.write_text(json.dumps({"type": "FeatureCollection", "features": feats}))
subprocess.run(["npx", "-y", "mapshaper@0.6", str(tmp), "-simplify", "5%", "keep-shapes", "-o", "format=topojson", "quantization=1e5",
                str(ROOT / "data" / "regions.topo.json")], check=True)
(ROOT / "data" / "regions.json").write_text(json.dumps({"meta": {"source": "UK Foreign, Commonwealth & Development Office travel advice (OGL v3.0), summarised", "asOf": "2026-12-14"}, "regions": text}, ensure_ascii=False) + "\n")
print(len(feats), "shapes,", len(text), "countries")
