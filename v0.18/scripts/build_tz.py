"""Time zones per country for /v0.7.

Input: timezone-boundary-builder "timezones-now" (ODbL, github.com/evansiroky/timezone-boundary-builder)
       and the map's own countries (world geojson with id/part).
Output: data/tz.json        {country: [[jan_offset_h, jul_offset_h, "Area/City", share_of_area], ...]}
        /tmp/tz/zones.geojson  land pieces of countries that span several offsets (then simplified to data/tz.topo.json)
Usage: python build_tz.py combined-now.json world.geojson"""
import json, sys, datetime, zoneinfo
from shapely.geometry import shape, mapping
from shapely.ops import unary_union

tzs, world = (json.load(open(a)) for a in sys.argv[1:3])
def off(tz, m):
    return zoneinfo.ZoneInfo(tz).utcoffset(datetime.datetime(2027, m, 15, 12)).total_seconds() / 3600
zones = []
for f in tzs["features"]:
    tz = f["properties"]["tzid"]
    try: zones.append((tz, off(tz, 1), off(tz, 7), shape(f["geometry"]).buffer(0)))
    except Exception as e: print("skip", tz, e)
by_c = {}
for f in world["features"]:
    by_c.setdefault(f["properties"]["id"], []).append(shape(f["geometry"]).buffer(0))
# border mismatches that survive the sliver test, and China's unofficial Xinjiang time (official: UTC+8 everywhere)
DROP = {("THA", 6.5), ("NPL", 8.0), ("CHN", 5.5), ("CHN", 6.0)}
out, pieces = {}, []
for cid, gs in by_c.items():
    g = unary_union(gs)
    if g.is_empty: continue
    hits = []
    for tz, j, jl, zg in zones:
        if not g.envelope.intersects(zg): continue
        x = g.intersection(zg)
        # drop border slivers (boundary files differ by a few km): a real zone survives shrinking by ~5 km
        if x.is_empty or x.buffer(-0.05).is_empty: continue
        if (cid, j) not in DROP: hits.append((tz, j, jl, x))
    if not hits: continue
    # merge zones with the same offsets; keep the biggest city name
    merged = {}
    for tz, j, jl, x in hits:
        k = (j, jl)
        if k not in merged or x.area > merged[k][1]: merged[k] = (tz, x.area, merged.get(k, (None, 0, []))[2] + [x])
        else: merged[k][2].append(x)
    tot = sum(sum(p.area for p in v[2]) for v in merged.values())
    out[cid] = sorted([[j, jl, v[0], round(sum(p.area for p in v[2]) / tot, 3)] for (j, jl), v in merged.items()], key=lambda r: r[0])
    if len({(r[0]) for r in out[cid]}) > 1:
        for (j, jl), v in merged.items():
            pieces.append({"type": "Feature", "properties": {"id": cid, "jan": j, "jul": jl}, "geometry": mapping(unary_union(v[2]))})
json.dump(out, open("data/tz.json", "w"), separators=(",", ":"))
json.dump({"type": "FeatureCollection", "features": pieces}, open("/tmp/tz/zones.geojson", "w"))
print(len(out), "countries,", len(pieces), "pieces")
