"""v0.14: gives overseas parts that were drawn as one shape with their country (Reunion with France, the Canary Islands
with Spain ...) a shape of their own, so they get their own small card. Changes data/world.topo.json in place (run once)."""
import json, os
P = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data", "world.topo.json")
# country: [(code, name, lon from, lon to, lat from, lat to)]
CUT = {"FRA": [("GUF", "French Guiana", -56, -50, 1, 7), ("REU", "Réunion", 54, 57, -23, -19), ("MTQ", "Martinique", -61.4, -60.5, 14, 15.2), ("GLP", "Guadeloupe", -62.2, -60.9, 15.6, 16.8)],
       "ESP": [("ICA", "Canary Islands", -19, -13, 27, 30)], "PRT": [("MAD", "Madeira", -18, -16, 32, 34), ("AZO", "Azores", -32, -24, 36, 40)],
       "ECU": [("GAL", "Galápagos Islands", -93, -88, -2, 2)], "NOR": [("SJM", "Svalbard", 8, 40, 74, 82)]}
t = json.load(open(P, encoding="utf-8")); s, o = t["transform"]["scale"], t["transform"]["translate"]
def arc(i):
    x = y = 0; out = []
    for d in t["arcs"][i if i >= 0 else ~i]: x += d[0]; y += d[1]; out.append((x * s[0] + o[0], y * s[1] + o[1]))
    return out
geoms = t["objects"][next(iter(t["objects"]))]["geometries"]; new = []
for g in geoms:
    cuts = CUT.get(g["properties"]["part"])
    if not cuts or g["type"] != "MultiPolygon": continue
    keep, parts = [], {}
    for poly in g["arcs"]:
        pts = [p for i in poly[0] for p in arc(i)]; x = sum(p[0] for p in pts) / len(pts); y = sum(p[1] for p in pts) / len(pts)
        c = next((c for c in cuts if c[2] < x < c[3] and c[4] < y < c[5]), None)
        (parts.setdefault(c[:2], []) if c else keep).append(poly)
    for (code, name), polys in parts.items():
        new.append({"type": "MultiPolygon", "arcs": polys, "properties": {"id": g["properties"]["id"], "part": code, "partName": name}})
        print(code, len(polys))
    g["arcs"] = keep
geoms.extend(new)
json.dump(t, open(P, "w", encoding="utf-8"), separators=(",", ":"), ensure_ascii=False)
