"""How far every clock runs from the sun, for js/sunclock.js (v0.18.4).

For every country, and every time zone inside it: where on average its people live (longitude, weighted by the size of
the towns). The sun is highest at 12:00 by the clock when the UTC offset is longitude / 15.

Input (both on PyPI, unpacked): geonamescache (towns over 5,000 people from GeoNames, CC BY 4.0) and tzdata (IANA)
Output: data/sunclock.json  {country: [[standard offset, summer offset, average longitude, share of the people in %], ...]}
Usage: python3 scripts/build_sunclock.py geonamescache/data/cities5000.json tzdata/zoneinfo"""
import collections, datetime, json, sys, zoneinfo

cities, tzdir = sys.argv[1:3]
zoneinfo.reset_tzpath([tzdir])
YEAR = 2027
a3 = {e["iso2"]: e["id"] for e in json.load(open("data/core/entities.json"))}
OFFICIAL = {"Asia/Urumqi": "Asia/Shanghai"}   # Xinjiang time is not official
off = lambda tz, m: zoneinfo.ZoneInfo(tz).utcoffset(datetime.datetime(YEAR, m, 15, 12)).total_seconds() / 3600
rows = json.load(open(cities))
people = collections.defaultdict(lambda: collections.defaultdict(lambda: [0, 0]))
for c in rows.values() if isinstance(rows, dict) else rows:
    cid, pop = a3.get(c["countrycode"]), c["population"]
    if not cid or not pop: continue
    # the breakaway parts keep Moscow's time, the country doesn't
    if cid in ("GEO", "UKR") and c["timezone"] in ("Europe/Moscow", "Europe/Simferopol"): continue
    tz = OFFICIAL.get(c["timezone"], c["timezone"])
    o = sorted((off(tz, 1), off(tz, 7)))
    lon = c["longitude"]
    if o[0] - lon / 15 > 12: lon += 360     # Samoa and Tonga: on the other side of the date line
    if o[0] - lon / 15 < -12: lon -= 360
    p = people[cid][tuple(o)]
    p[0] += pop; p[1] += lon * pop
out = {}
for cid, zones in sorted(people.items()):
    total = sum(p for p, _ in zones.values())
    out[cid] = [[*(int(x) if x == int(x) else x for x in o), round(s / p, 1), round(100 * p / total, 1)] for o, (p, s) in sorted(zones.items()) if p / total > .001]   # the rest are towns filed under a neighbour's zone
out["CYN"] = [[2, 3, 33.4, 100]]   # listed under Cyprus in GeoNames: Nicosia, Famagusta, Kyrenia
json.dump(out, open("data/sunclock.json", "w"), separators=(",", ":"))
missing = set(a3.values()) - set(out)
print(len(out), "countries;", "missing:", sorted(missing))
