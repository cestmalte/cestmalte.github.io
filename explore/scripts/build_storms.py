"""Storms map (js/storms.js): data/storms/storms.json, storms.bin and months.webp.

    python3 build_storms.py ibtracs.since1980.list.v04r01.csv

The file comes from NOAA's IBTrACS archive v04r01 (doi.org/10.25921/82ty-9e16):
https://www.ncei.noaa.gov/data/international-best-track-archive-for-climate-stewardship-ibtracs/v04r01/access/csv/
Only the positions and winds of the US agencies (National Hurricane Center, Joint Typhoon Warning Center) are used, the columns
USA_*: they are in the public domain, and they measure the wind the same way in every ocean (average over one minute).

storms.json  storms in order of their start: [name, ocean, start in hours since 1980-01-01, number of points, first lon and lat in 0.1 degrees]
             countries: part -> [12 numbers: in how many of the YEARS a storm came close that month, 12 more for hurricane strength]
storms.bin   three bytes per point, one point every six hours: change of lon and lat in 0.1 degrees, wind (5 knots a step, +64 once
             it is no longer a tropical storm but an ordinary low). A change that doesn't fit in a byte: -128, then the two changes as int16.
months.webp  twelve small world maps (4 across, 3 down; 60N to 60S, half a degree a point): brightness / 5 = in how many of the
             YEARS a tropical storm or stronger came within NEAR km that month."""
import csv, datetime as dt, json, math, pathlib, struct, sys
import numpy as np
from PIL import Image

HERE = pathlib.Path(__file__).resolve().parent.parent / "data"
OUT = HERE / "storms"
FIRST, LAST = 1980, 2025      # whole years, for the month figures
NEAR = 150                    # km
T0 = dt.datetime(1980, 1, 1)
STORM, HURRICANE = 34, 64     # knots

def read(path):
    storms = {}
    with open(path, newline="") as f:
        rows = csv.DictReader(f)
        next(rows)            # the units
        for r in rows:
            if r["TRACK_TYPE"].startswith(("spur", "PROVISIONAL_spur")) or not r["USA_LAT"].strip() or not r["USA_LON"].strip():
                continue
            t = dt.datetime.fromisoformat(r["ISO_TIME"])
            if t.hour % 6 or t.minute:
                continue
            w = r["USA_WIND"].strip()
            low = r["NATURE"].strip() == "ET" or r["USA_STATUS"].strip() in ("EX", "LO", "DB", "WV", "ET", "PT")
            storms.setdefault(r["SID"], {"name": r["NAME"].strip(), "p": []})["p"].append(
                ((t - T0).total_seconds() / 3600, float(r["USA_LON"]), float(r["USA_LAT"]), int(float(w)) if w else None, low, r["BASIN"].strip()))
    out = []
    for s in storms.values():
        p = sorted(s["p"])
        # winds that are missing between two known ones: in between
        known = [i for i, q in enumerate(p) if q[3] is not None]
        if not known:
            continue
        wind = np.interp(range(len(p)), known, [p[i][3] for i in known])
        if max((w for w, q in zip(wind, p) if not q[4]), default=0) < STORM or p[-1][0] < 0:
            continue
        # the track ends where the wind has gone down for good
        last = max(i for i, w in enumerate(wind) if w >= 25)
        full = [(q[0], q[1], q[2], w, q[4]) for q, w in zip(p, wind)][:last + 2]
        # an even step of six hours, also over gaps
        t = np.array([q[0] for q in full]); lon = np.unwrap([q[1] for q in full], period=360)
        n = np.arange(t[0], t[-1] + 1, 6)
        if len(n) < 2 or n[0] < 0:
            continue
        low = np.array([q[4] for q in full])[np.searchsorted(t, n, side="right") - 1]
        cols = [np.interp(n, t, c) for c in (lon, [q[2] for q in full], [q[3] for q in full])]
        basin = p[int(np.argmax(wind))][5]
        name = s["name"].replace("UNNAMED", "").replace("NOT_NAMED", "").split(":")[0].title()
        out.append({"name": name, "basin": basin, "t": n, "lon": cols[0], "lat": cols[1], "w": cols[2], "low": low})
    return sorted(out, key=lambda s: s["t"][0])

def pack(storms):
    head, body = [], bytearray()
    for s in storms:
        lon, lat = np.rint(s["lon"] * 10).astype(int), np.rint(s["lat"] * 10).astype(int)
        lon -= 3600 * round(lon[0] / 3600)
        px, py = int(lon[0]), int(lat[0])
        head.append([s["name"], s["basin"], int(s["t"][0]), len(lon), px, py])
        for x, y, w, low in zip(lon, lat, s["w"], s["low"]):
            dx, dy = int(x) - px, int(y) - py
            v = min(63, round(w / 5)) + (64 if low else 0)
            body += struct.pack("<bbB", dx, dy, v) if -127 <= dx <= 127 and -127 <= dy <= 127 else struct.pack("<bhhB", -128, dx, dy, v)
            px, py = int(x), int(y)
    return head, bytes(body)

STEP, TOP, W, H = .5, 60, 720, 240
LON = -180 + STEP * (np.arange(W) + .5)
LAT = TOP - STEP * (np.arange(H) + .5)

def months(storms):
    """[strength][month][year][row][column]: did a storm come close?"""
    seen = np.zeros((2, 12, LAST - FIRST + 1, H, W), bool)
    for s in storms:
        t = np.arange(s["t"][0], s["t"][-1] + .1, 1)
        x, y, w = (np.interp(t, s["t"], s[k]) for k in ("lon", "lat", "w"))
        low = s["low"][np.minimum(((t - t[0]) // 6).astype(int), len(s["low"]) - 1)]
        for h, lo, la, wi, l in zip(t, x, y, w, low):
            if wi < STORM or l:
                continue
            d = T0 + dt.timedelta(hours=float(h))
            if not FIRST <= d.year <= LAST:
                continue
            r = NEAR / 111.2
            j0, j1 = max(0, int((TOP - la - r) / STEP)), min(H, int((TOP - la + r) / STEP) + 1)
            if j0 >= j1:
                continue
            c = math.cos(math.radians(la)); n = int(r / c / STEP) + 1
            i = (int((lo + 180) // STEP) + np.arange(-n, n + 1)) % W
            dx = (LON[i] - lo + 180) % 360 - 180
            near = (dx[None, :] * c) ** 2 + (LAT[j0:j1, None] - la) ** 2 <= r * r
            for k in range(2 if wi >= HURRICANE else 1):
                seen[k, d.month - 1, d.year - FIRST, j0:j1][:, i] |= near
    return seen

def places():
    """part -> the points of the grid that belong to it"""
    topo = json.loads((HERE / "world.topo.json").read_text())
    (sx, sy), (tx, ty) = topo["transform"]["scale"], topo["transform"]["translate"]
    arcs = []
    for a in topo["arcs"]:
        q = np.cumsum(np.array(a), axis=0)
        arcs.append(q * [sx, sy] + [tx, ty])
    ring = lambda ids: np.concatenate([arcs[i] if i >= 0 else arcs[~i][::-1] for i in ids])
    out = {}
    for g in next(iter(topo["objects"].values()))["geometries"]:
        part = g["properties"].get("part") or g["properties"].get("id")
        if not part or part == "ATA" or not g.get("arcs"):
            continue
        cells = out.setdefault(part, set())
        for poly in (g["arcs"] if g["type"] == "MultiPolygon" else [g["arcs"]]):
            rings = [ring(r) for r in poly]
            for a in rings[:1]:
                for (x0, y0), (x1, y1) in zip(a, a[1:]):
                    n = int(max(abs(x1 - x0), abs(y1 - y0)) / .25) + 1
                    for f in range(n + 1):
                        cells.add((int((TOP - (y0 + (y1 - y0) * f / n)) // STEP), int((x0 + (x1 - x0) * f / n + 180) // STEP) % W))
            lo, hi = rings[0].min(0), rings[0].max(0)
            ii = np.where((LON > lo[0]) & (LON < hi[0]))[0]
            for j in np.where((LAT > lo[1]) & (LAT < hi[1]))[0]:
                inside = np.zeros(len(ii), bool)
                for a in rings:
                    x0, y0, x1, y1 = a[:-1, 0], a[:-1, 1], a[1:, 0], a[1:, 1]
                    k = (y0 > LAT[j]) != (y1 > LAT[j])
                    cross = x0[k] + (LAT[j] - y0[k]) / (y1[k] - y0[k]) * (x1[k] - x0[k])
                    inside ^= (np.sum(cross[None, :] > LON[ii][:, None], axis=1) % 2).astype(bool)
                cells.update((int(j), int(i)) for i in ii[inside])
    return {k: [c for c in v if 0 <= c[0] < H] for k, v in out.items()}

def main():
    storms = read(sys.argv[1])
    head, body = pack(storms)
    seen = months(storms)
    count = seen[0].sum(1)                       # month, row, column
    sheet = np.zeros((3 * H, 4 * W), np.uint8)
    for m in range(12):
        sheet[m // 4 * H:(m // 4 + 1) * H, m % 4 * W:(m % 4 + 1) * W] = np.minimum(count[m], 51) * 5
    Image.fromarray(sheet).save(OUT / "months.webp", lossless=True, quality=100, method=6)
    countries = {}
    for part, cells in places().items():
        if not cells:
            continue
        j, i = np.array(cells).T
        n = seen[:, :, :, j, i].any(-1).sum(-1)  # strength, month
        if n.any():
            countries[part] = [int(v) for v in n.reshape(-1)]
    end = T0 + dt.timedelta(hours=float(max(s["t"][-1] for s in storms)))
    (OUT / "storms.json").write_text(json.dumps({"from": FIRST, "to": LAST, "end": end.date().isoformat(), "near": NEAR, "storms": head, "countries": countries}, ensure_ascii=False, separators=(",", ":")))
    (OUT / "storms.bin").write_bytes(body)
    print(len(storms), "storms,", sum(h[3] for h in head), "points,", len(body), "bytes,", len(countries), "countries and territories, until", end.date())

if __name__ == "__main__":
    main()
