#!/usr/bin/env python3
"""Second place for "Best months" in countries whose weather differs a lot from the main city (writes data/climate2.json).
Monthly temperature and rain from NASA POWER (MERRA-2 averages 2001-2020, open data), the same method as build_region_data.py;
temperature is corrected from the height of the 50 km grid cell to the height of the town.
Usage: pip install numpy numcodecs; python3 scripts/build_climate2.py"""
import json, os, urllib.request
import numpy as np
from numcodecs import Blosc

HERE = os.path.dirname(os.path.abspath(__file__))
BASE = "https://nasa-power.s3.us-west-2.amazonaws.com/merra2/temporal/power_merra2_climatology_temporal_lst.zarr"
META = json.load(urllib.request.urlopen(BASE + "/.zmetadata"))["metadata"]
DAYS = [31, 28.25, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
# country: place, longitude, latitude, height in metres. One well-known destination in a different climate than the main city.
PLACES = {
    "PER": ("Cusco", -71.97, -13.53, 3400), "BOL": ("Santa Cruz", -63.18, -17.78, 416), "ECU": ("Galápagos", -90.31, -0.74, 10),
    "COL": ("Cartagena", -75.51, 10.39, 2), "BRA": ("Rio de Janeiro", -43.2, -22.91, 10), "ARG": ("Bariloche", -71.3, -41.13, 890),
    "CHL": ("Puerto Natales", -72.5, -51.73, 10), "MEX": ("Cancún", -86.85, 21.16, 5), "USA": ("Miami", -80.19, 25.76, 2),
    "CAN": ("Vancouver", -123.12, 49.28, 20), "AUS": ("Cairns", 145.77, -16.92, 5), "NZL": ("Queenstown", 168.66, -45.03, 330),
    "JPN": ("Sapporo", 141.35, 43.06, 20), "CHN": ("Guangzhou", 113.26, 23.13, 20), "IND": ("Kochi", 76.27, 9.93, 2),
    "LKA": ("Trincomalee", 81.23, 8.57, 5), "THA": ("Phuket", 98.39, 7.88, 10), "VNM": ("Ho Chi Minh City", 106.7, 10.78, 10),
    "IDN": ("Bali", 115.22, -8.65, 10), "MYS": ("Kuala Terengganu", 103.14, 5.33, 5), "PHL": ("Cebu", 123.89, 10.32, 10),
    "RUS": ("Irkutsk", 104.28, 52.29, 440), "ZAF": ("Cape Town", 18.42, -33.92, 20), "TZA": ("Zanzibar", 39.2, -6.16, 10),
    "KEN": ("Mombasa", 39.67, -4.04, 20), "EGY": ("Luxor", 32.64, 25.69, 76), "MAR": ("Marrakesh", -7.99, 31.63, 466),
    "OMN": ("Salalah", 54.09, 17.02, 20), "SAU": ("Jeddah", 39.19, 21.49, 12), "TUR": ("Antalya", 30.71, 36.9, 30),
    "ESP": ("Canary Islands", -15.43, 28.12, 10), "PRT": ("Madeira", -16.92, 32.65, 20), "FRA": ("Nice", 7.27, 43.7, 10),
    "ITA": ("Palermo", 13.36, 38.12, 14), "HRV": ("Split", 16.44, 43.51, 5), "NOR": ("Tromsø", 18.96, 69.65, 10),
    "SWE": ("Kiruna", 20.23, 67.86, 530), "FIN": ("Rovaniemi", 25.73, 66.5, 80), "GBR": ("Edinburgh", -3.19, 55.95, 50),
}
chunks = {}

def point(var, lon, lat):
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

out = {}
for cid, (city, x, y, h) in PLACES.items():
    cell = 44330 * (1 - (sum(point("PS", x, y)) / 12 / 1013.25) ** 0.1903)
    shift = 6 * (cell - h) / 1000
    out[cid] = {"city": city, "temp": [round(v + shift, 1) for v in point("T2M", x, y)], "rain": [round(v * d) for v, d in zip(point("PRECTOTCORR", x, y), DAYS)]}
    print(cid, city, "cell", round(cell), "m", out[cid]["temp"], out[cid]["rain"])
json.dump({"meta": {"asOf": "2026-12-26", "source": "NASA POWER, MERRA-2 averages 2001-2020"}, "places": out}, open(os.path.join(HERE, "../data/climate2.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
