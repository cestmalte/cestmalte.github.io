"""Restless Earth (map "quakes"): earthquakes, plate edges and volcanoes in small files for js/quakes.js.

    python3 scripts/build_quakes.py <earthquake-catalogs> <tectonicplates> <volcanoes-near-cities>     (needs numpy, scipy, shapely)

Sources, all free for commercial use with a credit:
- github.com/liveatlasearth/earthquake-catalogs: every earthquake of magnitude 6 or more since 1900 from the catalogue of the
  US Geological Survey (public domain), frozen on 29 October 2026. CC BY 4.0, credit Live Atlas.
- github.com/fraxen/tectonicplates: Peter Bird, "An updated digital model of plate boundaries" (2003). ODC-By, credit Bird, Ahlenius, Nordpil.
- github.com/liveatlasearth/volcanoes-near-cities: the volcanoes of the Smithsonian's Global Volcanism Program (CC0). CC BY 4.0, credit Live Atlas.

Writes data/quakes/:
  quakes.bin  one after another for all earthquakes, oldest first: lon, lat (int16, 180 degrees = 32767), day since 1900-01-01 (uint16),
              magnitude x 20 (uint8), depth / 3 km (uint8, 255 = unknown)
  plates.bin  per step of a plate edge: lon1, lat1, lon2, lat2 (int16), way from Iceland to its start and end in km / 2 (uint16),
              speed in mm a year (uint8), kind (uint8: 0 apart, 1 past each other, 2 together, 3 one dives under the other), pair (uint8), diving side (uint8: 0 none, 1 first, 2 second)
  info.json   names of the earthquakes from magnitude 7, the plate pairs, the volcanoes, famous eruptions, numbers per country"""
import csv, heapq, json, math, pathlib, re, sys
from datetime import datetime
import numpy as np
from scipy.spatial import cKDTree
from shapely import STRtree
from shapely.geometry import Point, Polygon

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "data/quakes"; OUT.mkdir(exist_ok=True)
catalogue, plates_dir, volc_dir = map(pathlib.Path, sys.argv[1:4])
R = 6371
i16 = lambda a: np.round(np.asarray(a, float) / 180 * 32767).astype("<i2")
def xyz(lon, lat):
    lon, lat = np.radians(lon), np.radians(lat)
    return np.stack([np.cos(lat) * np.cos(lon), np.cos(lat) * np.sin(lon), np.sin(lat)], -1)
chord = lambda km: 2 * math.sin(km / R / 2)

# ---- earthquakes ----------------------------------------------------------------------------------------------------------
# letters the catalogue lost ("Shing?")
LOST = {"?iso": "Ōiso", "Shing?": "Shingū", "Salm?s": "Salmās", "Tenn?": "Tennō", "Comand?u": "Comandău", "Ayvac?k": "Ayvacık", "B?my?n": "Bamyan",
        "T?kest?n": "Takestan", "Do?ubayaz?t": "Doğubayazıt", "Q?’en": "Qaen", "Kh?sh": "Khash", "Ca?oca": "Cașoca", "Nistore?ti": "Nistorești",
        "P?deg?n-e Manj?l": "Manjil", "Bhach?u": "Bhachau", "?funato": "Ōfunato", "Shizunai-furukawach?": "Shizunai", "Muzaffar?b?d": "Muzaffarabad",
        "?yama": "Ōyama", "?arai": "Ōarai", "?alabja": "Halabja"}
# short names for the moments when the years run (day -> name)
NAMED = {"1906-01-31": "Ecuador and Colombia", "1906-04-18": "San Francisco", "1908-12-28": "Messina", "1920-12-16": "Haiyuan, China", "1922-11-11": "Atacama, Chile",
         "1923-09-01": "Kantō, Japan", "1933-03-02": "Sanriku, Japan", "1934-01-15": "Bihar and Nepal", "1938-02-01": "Banda Sea", "1939-12-26": "Erzincan, Turkey", "1946-04-01": "Unimak, Alaska",
         "1950-08-15": "Assam and Tibet", "1952-11-04": "Kamchatka", "1957-03-09": "Andreanof Islands", "1960-05-22": "Valdivia, Chile", "1964-03-28": "Alaska", "1965-02-04": "Rat Islands",
         "1970-05-31": "Ancash, Peru", "1976-07-27": "Tangshan, China", "1985-09-19": "Mexico City", "1995-01-16": "Kobe", "1999-08-17": "İzmit, Turkey",
         "2001-01-26": "Gujarat, India", "2004-12-26": "Sumatra", "2005-10-08": "Kashmir", "2008-05-12": "Sichuan, China", "2010-01-12": "Haiti", "2010-02-27": "Maule, Chile",
         "2011-03-11": "Tōhoku, Japan", "2012-04-11": "Indian Ocean", "2015-04-25": "Nepal", "2023-02-06": "Turkey and Syria", "2025-03-28": "Myanmar", "2025-07-29": "Kamchatka"}
def place(p):
    for a, b in LOST.items():
        p = p.replace(a, b)
    p = re.sub(r"^(\d+) km [NSEW]+ of ", lambda m: ("Near " if int(m[1]) <= 60 else f"{m[1]} km from "), p)
    p = re.sub(r"^The (?=\d{4})", "", p)
    p = re.sub(r"^\d{4} ", "", p)
    p = re.sub(r"(?: Earthquake(?:, (?=[A-Z])| and Tsunami| Sequence|(?= \())?| earthquake)(?=$|,| \(|[A-Z])", lambda m: ", " if m[0].endswith(", ") else "", p)
    p = p.replace(" (Valdivia Earthquake)", "").replace("Great Chilean", "Valdivia, Chile").replace(", Kahramanmaras earthquake sequence", ", Turkey").replace("Pazarcik", "Pazarcık").replace("Great Tohoku", "Tōhoku")
    return p[0].upper() + p[1:]
rows = [r for r in csv.DictReader(open(catalogue / "data/world_m6_plus_since_1900.csv", encoding="utf-8")) if float(r["magnitude"]) >= 6]
rows.sort(key=lambda r: r["time"])
q_lon, q_lat, q_mag = (np.array([float(r[k]) for r in rows]) for k in ("longitude", "latitude", "magnitude"))
day = [(datetime.fromisoformat(r["time"][:10]) - datetime(1900, 1, 1)).days for r in rows]
depth = [255 if r["depth_km"] == "" else min(254, max(0, round(float(r["depth_km"]) / 3))) for r in rows]
(OUT / "quakes.bin").write_bytes(b"".join([i16(q_lon).tobytes(), i16(q_lat).tobytes(), np.array(day, "<u2").tobytes(), np.round(q_mag * 20).astype("u1").tobytes(), np.array(depth, "u1").tobytes()]))
names = {i: place(r["place"]) for i, r in enumerate(rows) if float(r["magnitude"]) >= 7}
assert not [n for n in names.values() if "?" in n], [n for n in names.values() if "?" in n]
named = {}
for d, n in NAMED.items():
    same = [i for i, r in enumerate(rows) if r["time"][:10] == d]
    named[max(same, key=lambda i: q_mag[i])] = n

# ---- plate edges -------------------------------------------------------------------------------------------------------------
steps = [f["properties"] for f in json.load(open(plates_dir / "GeoJSON/PB2002_steps.json"))["features"]]
PLATE = {f["properties"]["Code"]: f["properties"]["PlateName"] for f in json.load(open(plates_dir / "GeoJSON/PB2002_plates.json"))["features"]}
KIND = {"OSR": 0, "CRB": 0, "OTF": 1, "CTF": 1, "CCB": 2, "OCB": 2, "SUB": 3}
wrap = lambda x: (x + 180) % 360 - 180
ends = np.array([[wrap(s["STARTLONG"]), s["STARTLAT"], wrap(s["FINALLONG"]), s["FINALLAT"]] for s in steps])
# the way along the edges from Iceland to every point, so that the crack can run around the world; short jumps join loose ends
pts, ix = np.unique(np.round(np.vstack([ends[:, :2], ends[:, 2:]]), 2), axis=0, return_inverse=True); ix = ix.ravel()
P = xyz(pts[:, 0], pts[:, 1]); tree = cKDTree(P); links = [[] for _ in pts]
n = len(steps)
for i, s in enumerate(steps):
    a, b = ix[i], ix[i + n]; links[a].append((b, s["STEPLENGTH"])); links[b].append((a, s["STEPLENGTH"]))
for a, b in tree.query_pairs(chord(120)):
    km = 3 * R * float(np.linalg.norm(P[a] - P[b])); links[a].append((b, km)); links[b].append((a, km))
way = np.full(len(pts), np.inf); todo = [(0., int(tree.query(xyz(-22.5, 63.7))[1]))]; way[todo[0][1]] = 0
while todo:
    d, a = heapq.heappop(todo)
    if d > way[a]: continue
    for b, km in links[a]:
        if d + km < way[b]: way[b] = d + km; heapq.heappush(todo, (way[b], b))
loose = ~np.isfinite(way)
if loose.any():
    ok = np.where(~loose)[0]; dist, near = cKDTree(P[ok]).query(P[loose]); way[loose] = way[ok[near]] + dist * R
print("edges", n, "longest way", round(way.max()), "km, loose points", loose.sum())
pairs, rec = [], []
for i, s in enumerate(steps):
    pb = s["PLATEBOUND"]; key = [PLATE[pb[:2]], PLATE[pb[3:]]]
    if key not in pairs: pairs.append(key)
    k = KIND[s["STEPCLASS"]]
    rec.append((*i16(ends[i]), round(way[ix[i]] / 2), round(way[ix[i + n]] / 2), min(255, round(s["VELOCITYLE"])), k, pairs.index(key), {"\\": 1, "/": 2}.get(pb[2], 0) if k == 3 else 0))
np.array(rec, dtype="<i2,<i2,<i2,<i2,<u2,<u2,u1,u1,u1,u1").tofile(OUT / "plates.bin")
assert len(pairs) < 256

# ---- volcanoes ------------------------------------------------------------------------------------------------------------------
def turned(name):   # "Azul, Cerro" -> "Cerro Azul"
    a, _, b = re.sub(r" \[.*\]", "", name).partition(", ")
    return f"{b} {a}" if b else a
SPELL = {"St. Helens": "Mount St. Helens", "Eyjafjallajokull": "Eyjafjallajökull", "Pelee": "Mount Pelée", "Santa Maria": "Santa María", "Chichon, El": "El Chichón", "Popocatepetl": "Popocatépetl",
         "Puyehue-Cordon Caulle": "Puyehue-Cordón Caulle", "Chaiten": "Chaitén", "Soufriere Hills": "Soufrière Hills", "Kilauea": "Kīlauea", "Fujisan": "Mount Fuji", "Fournaise, Piton de la": "Piton de la Fournaise",
         "Vestmannaeyjar": "Surtsey (Vestmannaeyjar)", "Michoacan-Guanajuato": "Parícutin (Michoacán-Guanajuato)", "Grimsvotn": "Grímsvötn", "Bardarbunga": "Bárðarbunga"}
volc = [r for r in csv.DictReader(open(volc_dir / "data/volcanoes_near_cities.csv", encoding="utf-8"))]
volc.sort(key=lambda r: int(r["gvp_volcano_number"]))
whole = lambda s: int(float(s)) if s else None
V = [[SPELL.get(r["volcano"], turned(r["volcano"])), r["country"], round(float(r["longitude"]), 2), round(float(r["latitude"]), 2), whole(r["elevation_m"]), whole(r["last_eruption_year"]), whole(r["eruptions_since_1900"]) or 0] for r in volc]
number = {r["gvp_volcano_number"]: i for i, r in enumerate(volc)}
# eruptions that flare up while the years run: volcano number, day, short name, strength of the flare
BLASTS = [("360120", "1902-05-08", "Mount Pelée", 4), ("342030", "1902-10-24", "Santa María", 6), ("312180", "1912-06-06", "Novarupta, Alaska", 6), ("357060", "1932-04-10", "Quizapu, Chile", 5), ("341060", "1943-02-20", "Parícutin is born", 4),
          ("300250", "1956-03-30", "Bezymianny", 5), ("264020", "1963-03-17", "Agung, Bali", 5), ("372010", "1963-11-14", "Surtsey rises from the sea", 3), ("321050", "1980-05-18", "Mount St. Helens", 5), ("341120", "1982-04-04", "El Chichón", 5),
          ("351020", "1985-11-13", "Nevado del Ruiz", 3), ("273083", "1991-06-15", "Pinatubo", 6), ("358057", "1991-08-12", "Cerro Hudson", 5), ("372020", "2010-04-14", "Eyjafjallajökull", 4),
          ("357150", "2011-06-04", "Puyehue", 5), ("383010", "2021-09-19", "La Palma", 3), ("243040", "2022-01-15", "Hunga Tonga", 6)]
blasts = [[number[a], (datetime.fromisoformat(d) - datetime(1900, 1, 1)).days, nm, s] for a, d, nm, s in BLASTS]

# ---- per country: earthquakes on its land or within 100 km of it, and its volcanoes ----------------------------------------------
topo = json.load(open(ROOT / "data/world.topo.json")); sx, sy = topo["transform"]["scale"]; tx, ty = topo["transform"]["translate"]
arcs = [np.cumsum(np.array(a), 0) * [sx, sy] + [tx, ty] for a in topo["arcs"]]
def ring(ids):
    out = []
    for a in ids:
        pts_ = arcs[a] if a >= 0 else arcs[~a][::-1]; out.extend(pts_ if not out else pts_[1:])
    return np.array(out)
shapes, owner, shore, shore_of = [], [], [], []
for g in list(topo["objects"].values())[0]["geometries"]:
    cid = g["properties"].get("id")
    if not cid or not g.get("arcs"): continue
    for poly in ([g["arcs"]] if g["type"] == "Polygon" else g["arcs"]):
        o = ring(poly[0])
        if len(o) < 4: continue
        shapes.append(Polygon(o, [h for h in map(ring, poly[1:]) if len(h) > 3]).buffer(0)); owner.append(cid)
        for a, b in zip(o, o[1:]):   # a point at least every 25 km
            m = max(1, int(np.hypot(*(b - a)) * 111 / 25)); t = np.linspace(0, 1, m, endpoint=False)[:, None]; shore.append(a + (b - a) * t); shore_of += [cid] * m
shore = np.vstack(shore); shore_of = np.array(shore_of); land = STRtree(shapes); coast = cKDTree(xyz(shore[:, 0], shore[:, 1]))
def countries(lon, lat, km):
    near = {shore_of[j] for j in coast.query_ball_point(xyz(lon, lat), chord(km))}
    return near | {owner[j] for j in land.query(Point(lon, lat), predicate="intersects")}
stat = {}
for i in range(len(rows)):
    for c in countries(q_lon[i], q_lat[i], 100):
        s = stat.setdefault(c, [0, -1, 0, 0]); s[0] += 1
        if s[1] < 0 or q_mag[i] > q_mag[s[1]]: s[1] = i
for i, v in enumerate(V):
    here = {owner[j] for j in land.query(Point(v[2], v[3]), predicate="intersects")}
    if not here:   # small islands that the map leaves out: the nearest coast within 60 km
        d, j = coast.query(xyz(v[2], v[3]))
        here = {shore_of[j]} if d < chord(60) else set()
    for c in here:
        s = stat.setdefault(c, [0, -1, 0, 0]); s[2] += 1; s[3] += v[6] > 0
for s in stat.values():   # the strongest one: magnitude and year instead of its number
    s[1] = [round(float(q_mag[s[1]]), 1), int(rows[s[1]]["time"][:4])] if s[1] >= 0 else None
json.dump({"until": max(r["time"][:10] for r in rows), "names": names, "named": named, "pairs": pairs, "volcanoes": V, "blasts": blasts, "countries": stat}, open(OUT / "info.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print(len(rows), "earthquakes,", len(V), "volcanoes,", len(stat), "countries;", {f.name: f.stat().st_size for f in OUT.iterdir()})
for c in ("JPN", "IDN", "DEU", "CHL", "ISL", "USA", "ITA", "THA"): print(c, stat.get(c))
