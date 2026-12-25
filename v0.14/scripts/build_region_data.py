#!/usr/bin/env python3
"""Values per state / province / region for the maps in js/regions.js (writes data/regions-data.json).
Climate: monthly temperature and rain at the region's largest city, NASA POWER (MERRA-2 averages 2001-2020, open data);
         temperature corrected for the height of cities near mountains.
Air: PM2.5 in the region's towns and cities, weighted by their size, SatPM V6.02.02 yearly mean 2022 (CC BY 4.0, 0.1 degree grid).
Usage: pip install numpy numcodecs h5py shapely
       python3 scripts/build_region_data.py regions.geojson ne_10m_populated_places.geojson pm25.nc
regions.geojson = data/regions-visited.topo.json turned into GeoJSON (topojson-client's topo2geo),
the places come from Natural Earth (public domain), pm25.nc from
https://s3.us-west-2.amazonaws.com/v6.pm25.global/V6.02.02/GL/CoarseResolution/Annual/V6GL02.02.0p10.CNNPM25.GL.202201-202212.nc"""
import json, os, sys, urllib.request
import h5py, numpy as np
from numcodecs import Blosc
from shapely.geometry import Point, shape

HERE = os.path.dirname(os.path.abspath(__file__))
BASE = "https://nasa-power.s3.us-west-2.amazonaws.com/merra2/temporal/power_merra2_climatology_temporal_lst.zarr"
META = json.load(urllib.request.urlopen(BASE + "/.zmetadata"))["metadata"]
DAYS = [31, 28.25, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
# regions whose main town is missing from Natural Earth, or whose largest dot isn't the main town
CITY = {"IND-PY": ("Puducherry", 79.83, 11.93), "IND-LD": ("Kavaratti", 72.64, 10.57), "FRA-MAY": ("Mamoudzou", 45.23, -12.78), "FRA-COR": ("Ajaccio", 8.74, 41.92),
        "CHN-HK": ("Hong Kong", 114.17, 22.30), "CHN-GX": ("Nanning", 108.37, 22.82), "CHN-FJ": ("Fuzhou", 119.30, 26.08), "CHN-LN": ("Shenyang", 123.43, 41.80), "CHN-SN": ("Xi'an", 108.94, 34.34),
        "CHN-SD": ("Jinan", 117.00, 36.65), "CHN-NM": ("Hohhot", 111.75, 40.84), "DEU-NI": ("Hanover", 9.73, 52.37), "DEU-RP": ("Mainz", 8.27, 50.00), "DEU-NW": ("Cologne", 6.96, 50.94), "IND-HP": ("Shimla", 77.17, 31.10), "IND-UT": ("Dehradun", 78.03, 30.32),
        "IND-CT": ("Raipur", 81.63, 21.25), "USA-NJ": ("Newark", -74.17, 40.73), "USA-KS": ("Wichita", -97.34, 37.69), "USA-DC": ("Washington, D.C.", -77.04, 38.90), "FRA-LRE": ("Saint-Denis", 55.45, -20.88)}
# height in metres of main cities in or near mountains: a grid cell is about 50 km wide and can lie far higher or lower than the town
HEIGHT = {"IND-HP": 2200, "IND-JK": 1585, "IND-LA": 3500, "IND-SK": 1650, "CHN-XZ": 3650, "IND-UT": 640, "IND-ML": 1525, "IND-NL": 1444, "IND-MN": 786, "IND-MZ": 1132,
          "IND-AR": 320, "IND-CH": 320, "CHN-YN": 1890, "CHN-QH": 2275, "CHN-SC": 500, "CHN-GZ": 1100, "CHN-GS": 1520, "CHN-XJ": 800, "CHN-SX": 790, "CHN-NM": 1050, "USA-CO": 1600,
          "USA-UT": 1290, "USA-NM": 1620, "USA-NV": 610, "USA-ID": 824, "USA-WY": 1850, "USA-MT": 950, "USA-AZ": 330, "USA-CA": 90, "USA-WA": 50, "USA-OR": 15, "USA-AK": 30, "USA-HI": 10,
          "FRA-ARA": 170, "FRA-COR": 20, "FRA-PAC": 20, "FRA-LRE": 20, "DEU-BY": 520}
chunks = {}

def point(var, lon, lat):
    """12 monthly values at the nearest grid point"""
    za = META[var + "/.zarray"]
    n, cy, cx = za["chunks"]
    iy, ix = round((lat + 90) / 0.5), round((lon + 180) / 0.625) % 576
    key = (var, iy // cy, ix // cx)
    if key not in chunks:
        raw = urllib.request.urlopen(f"{BASE}/{var}/0.{key[1]}.{key[2]}").read()
        a = np.frombuffer(Blosc().decode(raw), dtype=za["dtype"]).reshape(n, cy, cx).astype("f8")
        for f in reversed(za["filters"] or []):
            if f["id"] == "fixedscaleoffset": a = a / f["scale"] + f["offset"]
        chunks[key] = a
    return [float(v) for v in chunks[key][:12, iy % cy, ix % cx]]

regions, places, nc = sys.argv[1:4]
pm = h5py.File(nc)
grid, lat, lon = pm["PM25"][:], pm["lat"][:], pm["lon"][:]

def air(x, y):
    """the grid cell of a town; on a coast the nearest cell with a value"""
    iy, ix = int(abs(lat - y).argmin()), int(abs(lon - x).argmin())
    for r in range(4):
        z = grid[max(0, iy - r):iy + r + 1, max(0, ix - r):ix + r + 1]
        z = z[np.isfinite(z) & (z > 0)]
        if len(z): return float(z.mean())

towns = [(p["geometry"]["coordinates"], p["properties"]) for p in json.load(open(places, encoding="utf-8"))["features"]]
out = {}
for f in json.load(open(regions, encoding="utf-8"))["features"]:
    rid, cid, g = f["properties"]["rid"], f["properties"]["cid"], shape(f["geometry"]).buffer(0)
    b = g.bounds
    here = [(max(q["POP_MAX"] or 0, 1), q["NAME"], xy) for xy, q in towns
            if b[0] - .1 <= xy[0] <= b[2] + .1 and b[1] - .1 <= xy[1] <= b[3] + .1 and g.distance(Point(xy)) < .03   # a harbour can lie just off the simplified coast
            and q["ADM0_A3"] in ({"CHN", "HKG", "MAC"} if cid == "CHN" else {cid})]
    here = [t for t in here if g.contains(Point(t[2]))] or here
    if rid in CITY: name, x, y = CITY[rid]; here = here or [(1, name, (x, y))]
    else: _, name, (x, y) = max(here)
    a = [(w, air(*xy)) for w, _, xy in here]
    a = [(w, v) for w, v in a if v]
    t = point("T2M", x, y)
    if rid in HEIGHT:   # cell height from its air pressure, then 6 degrees per 1000 m
        cell = 44330 * (1 - (sum(point("PS", x, y)) / 12 / 1013.25) ** 0.1903)
        shift = 6 * (cell - HEIGHT[rid]) / 1000
        print(rid, name, "cell", round(cell), "m, shift", round(shift, 1))
        t = [v + shift for v in t]
    out[rid] = {"city": name, "temp": [round(v, 1) for v in t],
                "rain": [round(v * d) for v, d in zip(point("PRECTOTCORR", x, y), DAYS)]}
    if a: out[rid]["pm25"] = round(sum(w * v for w, v in a) / sum(w for w, _ in a), 1)
meta = {"asOf": "2026-12-25", "climate": "NASA POWER, MERRA-2 averages 2001-2020", "air": "SatPM V6.02.02, 2022 (CC BY 4.0)"}
json.dump({"meta": meta, "regions": dict(sorted(out.items()))}, open(os.path.join(HERE, "../data/regions-data.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print(len(out), "regions; without air:", [k for k, v in out.items() if "pm25" not in v])
