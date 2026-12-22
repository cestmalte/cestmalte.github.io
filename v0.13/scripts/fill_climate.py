#!/usr/bin/env python3
"""Fills the gaps in the climate data (v0.13). The Wikipedia tables lack rain for 49 cities and everything for 42 countries;
this takes monthly rain and temperature at that spot from NASA POWER (MERRA-2 averages 2001-2020, 0.5 x 0.625 degrees, open data),
read straight from its public bucket. Existing values are never changed. Added fields: climate.rain and, where the whole
table was missing, climate.temp and climate.city; climate.grid marks what came from NASA ("rain" or "all").
Usage: pip install numcodecs numpy; python3 scripts/fill_climate.py            (writes data/core/countries.json)
       python3 scripts/fill_climate.py --check                                  (compares with the known cities, writes nothing)"""
import json, math, os, statistics, sys, urllib.request
import numpy as np
from numcodecs import Blosc

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
BASE = "https://nasa-power.s3.us-west-2.amazonaws.com/merra2/temporal/power_merra2_climatology_temporal_lst.zarr"
META = json.load(urllib.request.urlopen(BASE + "/.zmetadata"))["metadata"]
DAYS = [31, 28.25, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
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

def rain(lon, lat): return [round(v * d, 1) for v, d in zip(point("PRECTOTCORR", lon, lat), DAYS)]
def temp(lon, lat): return [round(v, 1) for v in point("T2M", lon, lat)]

path = os.path.join(ROOT, "data/core/countries.json")
data = json.load(open(path, encoding="utf-8"))
C = data["countries"]
places = json.load(open(os.path.join(ROOT, "data/places.json"), encoding="utf-8"))["cities"]
where = {}
for name, cid, lon, lat, kind, *_ in places:
    where.setdefault((cid, name.split(",")[0]), (lon, lat))
    if kind == 0: where[(cid, None)] = (lon, lat)
FIX = {("MWI", "Karonga"): (33.93, -9.93), ("PSE", "Jerusalem"): (35.22, 31.78)}
spot = lambda cid, city: FIX.get((cid, city)) or where.get((cid, city)) or where[(cid, None)]

if "--check" in sys.argv:
    dt, dr = [], []
    for cid, c in C.items():
        k = c.get("climate") or {}
        if not k.get("temp") or not k.get("rain") or k.get("grid"): continue
        p = spot(cid, k["city"]); t, r = temp(*p), rain(*p)
        dt += [(a - b, cid) for a, b in zip(t, k["temp"])]
        dr.append((sum(r) / max(1, sum(k["rain"])), cid, round(np.corrcoef(r, k["rain"])[0, 1], 2)))
    print("temperature: mean diff %.2f, median abs %.2f" % (statistics.mean(x[0] for x in dt), statistics.median(abs(x[0]) for x in dt)))
    dr.sort(); print("yearly rain, NASA / station: median %.2f" % statistics.median(x[0] for x in dr), "lowest", dr[:6], "highest", dr[-6:])
    print("month-to-month correlation, median %.2f" % statistics.median(x[2] for x in dr))
else:
    n = [0, 0]
    for cid, c in C.items():
        k = c.get("climate") or {}
        if k.get("temp") and k.get("rain"): continue
        if k.get("temp"):
            k["rain"] = rain(*spot(cid, k["city"])); k["grid"] = "rain"; n[0] += 1
        else:
            city = (c.get("capital") or c.get("name")).split(",")[0]
            p = spot(cid, None)
            c["climate"] = {"city": city, "temp": temp(*p), "rain": rain(*p), "grid": "all"}; n[1] += 1
    src = data["meta"]["sources"]
    line = {"asOf": "2026-12-22", "source": "NASA POWER (MERRA-2 monthly averages 2001-2020, open data): rain where the climate tables had none, and the climate of 42 countries without a table", "topic": "climate-grid"}
    data["meta"]["sources"] = [s for s in src if s["topic"] != "climate-grid"] + [line]
    json.dump(data, open(path, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"), sort_keys=False)
    print("rain added:", n[0], "whole climate added:", n[1])
