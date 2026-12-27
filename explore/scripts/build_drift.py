"""Drifting continents (js/drift.js): where every piece of today's land was during the last 300 million years.

  pip install pygplates numpy scipy pillow
  python3 build_drift.py MODEL BLUE_MARBLE DATA_DIR
      -> DATA_DIR/drift/earth.webp, earth-s.webp   the ground as seen from space (8192 and 4096 px wide), sea left out
         DATA_DIR/drift/ids.webp                   per pixel: red = piece of land it travels with, green = country (order of `parts`)
         DATA_DIR/drift/coast.webp                 distance to the coast, 128 = coast, brighter = land
         DATA_DIR/drift/drift.json, drift.bin      pieces, borders and how every piece turned

  MODEL        folder of Merdith_etal_2021_ESR_v1.2.4.zip, https://zenodo.org/records/13635864 (CC BY 4.0):
               Merdith et al. 2021, "Extending full-plate tectonic models into deep time", Earth-Science Reviews 214.
               Its reference frame is palaeomagnetic, so latitudes are those the land really had.
  BLUE_MARBLE  NASA Blue Marble Next Generation with relief, July, 21600 x 10800 (no restrictions, credit NASA):
               https://assets.science.nasa.gov/content/dam/science/esd/eo/images/bmng/bmng-topography/july/world.topo.200407.3x21600x10800.jpg
"""
import json
import os
import sys
import numpy as np
import pygplates as pg
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd
from scipy.spatial import cKDTree
from scipy.special import erfinv

Image.MAX_IMAGE_PIXELS = None
W, H = 4096, 2048
KM = 40030 / W                        # one pixel at the equator
OLDEST, STEP = 300, 5                 # million years
SHELF, SKIRT = 420, 150               # km of sea that travels with the land; how far a piece reaches under its neighbours
ROWS = 90                             # the pieces are drawn as cells of about 2 x 2 degrees
MODEL, MARBLE, DATA = sys.argv[1:4]
OUT = os.path.join(DATA, "drift")
os.makedirs(OUT, exist_ok=True)

lat = 90 - (np.arange(H) + .5) / H * 180
lon = (np.arange(W) + .5) / W * 360 - 180


def xyz(lo, la):
    lo, la = np.radians(lo), np.radians(la)
    return np.stack([np.cos(la) * np.cos(lo), np.cos(la) * np.sin(lo), np.sin(la)], -1)


# ---- today's countries ------------------------------------------------------------------------------------------------
topo = json.load(open(os.path.join(DATA, "world.topo.json")))
(sx, sy), (tx, ty) = topo["transform"]["scale"], topo["transform"]["translate"]
arcs = [np.cumsum(np.array(a)[:, :2], axis=0) * [sx, sy] + [tx, ty] for a in topo["arcs"]]
geoms = next(iter(topo["objects"].values()))["geometries"]
polys_of = lambda g: [g["arcs"]] if g["type"] == "Polygon" else g["arcs"] if g["type"] == "MultiPolygon" else []
ring = lambda r: np.concatenate([arcs[i] if i >= 0 else arcs[~i][::-1] for i in r])
assert len(geoms) < 255


def paint(size, value, mode):
    """draws every country with value(i); holes are countries of their own or lakes, both drawn by later shapes or left as land"""
    w, h = size
    im = Image.new(mode, size, 0)
    d = ImageDraw.Draw(im)
    todo = [(i, r[0]) for i, g in enumerate(geoms) for r in polys_of(g)]
    pts = [(i, ring(r)) for i, r in todo]
    pts.sort(key=lambda p: -np.ptp(p[1][:, 0]) * np.ptp(p[1][:, 1]))      # enclaves last
    for i, p in pts:
        d.polygon([((x + 180) / 360 * w - .5, (90 - y) / 180 * h - .5) for x, y in p], fill=value(i))
    return im


country = np.array(paint((W, H), lambda i: i + 1, "L"))
cover = np.asarray(paint((W * 4, H * 4), lambda i: 255, "L").resize((W, H), Image.BOX)).astype("float32") / 255
pole = lat < -84                      # the outlines leave a small hole at the South Pole
cover[pole] = 1
country[pole] = 1 + next(i for i, g in enumerate(geoms) if g["properties"].get("part") == "ATA")
land = cover >= .5

# ---- which piece of the Earth's crust every pixel lies on ---------------------------------------------------------------
rotations = pg.RotationModel(os.path.join(MODEL, "Rotations/1000_0_rotfile_Merdith_etal.rot"))
wrap = pg.DateLineWrapper(0.0)
found = []
for f in pg.FeatureCollection(os.path.join(MODEL, "StaticPolygons/shapes_static_polygons_Merdith_etal.gpml")):
    born, gone = f.get_valid_time()
    if gone > .01:
        continue
    for g in f.get_geometries():
        g = g if isinstance(g, pg.PolygonOnSphere) else pg.PolygonOnSphere(g)
        for q in wrap.wrap(g):
            found.append((g.get_area(), f.get_reconstruction_plate_id(), min(born, 1000.),
                          [((p.get_longitude() + 180) / 360 * W - .5, (90 - p.get_latitude()) / 180 * H - .5) for p in q.get_exterior_points()]))
found.sort(key=lambda p: -p[0])
crust = Image.new("I", (W, H), 0)
draw = ImageDraw.Draw(crust)
kinds = {}
for _, plate, born, pts in found:
    if len(pts) > 2:
        draw.polygon(pts, fill=kinds.setdefault((plate, round(born)), len(kinds) + 1))
crust = np.array(crust)
crust[lat < -88.5] = crust[np.argmin(np.abs(lat + 88))]
kinds = {v: k for k, v in kinds.items()}

TIMES = np.arange(0, OLDEST + STEP, STEP, dtype=float)
FINE = np.arange(0, OLDEST + 31, 1.)


def turned(plate):
    """quaternions (w, x, y, z) of a plate for every million years, and up to when the model knows it"""
    out = []
    for t in FINE:
        r = rotations.get_rotation(t, plate, 0, use_identity_for_missing_plate_ids=False)
        if r is None:
            break
        pole, a = r.get_euler_pole_and_angle()
        q = np.array([np.cos(a / 2), *(np.array(pole.to_xyz()) * np.sin(a / 2))])
        out.append(q if not out or q @ out[-1] > 0 else -q)
    known = len(out) - 1
    if not out:
        out, known = [np.array([1., 0, 0, 0])], 0
    out += [out[-1]] * (len(FINE) - len(out))
    return np.array(out), known


def smooth(q):
    """the model has corners every 5 to 20 million years; a soft average over about 4 makes the motion flow. Today stays exact."""
    s = nd.gaussian_filter1d(q, 4, axis=0, mode="nearest")
    m = np.clip(FINE / 12, 0, 1)[:, None]
    m = m * m * (3 - 2 * m)
    q = q * (1 - m) + s * m
    return (q / np.linalg.norm(q, axis=1, keepdims=True))[[int(t) for t in TIMES]]


path = {}
for plate in {kinds[k][0] for k in np.unique(crust[land]) if k}:
    q, known = turned(plate)
    path[plate] = (smooth(q), known)

# pieces that touch old land on much of their edge stay with it, or the continents would have holes; the others (young islands,
# volcanic arcs) appear when their ground was made
kind = np.where(land, crust, 0)
kind = np.where((kind == 0) & land, crust[tuple(nd.distance_transform_edt(crust == 0, return_indices=True)[1])], kind)
used = [int(k) for k in np.unique(kind) if k]
old = np.zeros(max(used) + 1, bool)
for k in used:
    old[k] = kinds[k][1] >= OLDEST
birth = {}
boxes = nd.find_objects(kind)
for k in used:
    plate, born = kinds[k]
    known = path[plate][1]
    s = tuple(slice(max(0, b.start - 2), b.stop + 2) for b in boxes[k - 1])
    m = kind[s] == k
    rim = nd.binary_dilation(m) & ~m
    joined = (old[kind[s]] & rim).sum() / max(1, rim.sum())
    birth[k] = OLDEST + 99 if born >= OLDEST or (joined > .3 and known >= OLDEST) else min(born, known)
# pieces that move in the same way become one
groups, piece_of = [], np.zeros(max(used) + 1, int)
for k in used:
    q = path[kinds[k][0]][0]
    for i, (p, b) in enumerate(groups):
        if b == birth[k] and np.min(np.abs((p * q).sum(1))[TIMES <= b]) > np.cos(np.radians(.25) / 2):
            piece_of[k] = i + 1
            break
    else:
        groups.append((q, birth[k]))
        piece_of[k] = len(groups)
piece = piece_of[kind]
assert len(groups) < 256
print(len(used), "pieces of crust,", len(groups), "that move on their own")

# ---- distance to the coast; the sea near a coast belongs to the nearest land ------------------------------------------------
grid = xyz(*np.meshgrid(lon, lat)).astype("float32")
shore = land & ~nd.binary_erosion(land, np.ones((3, 3)), border_value=1)
wet = ~land & nd.binary_dilation(land, np.ones((3, 3)))
sea_tree, land_tree = cKDTree(grid[wet]), cKDTree(grid[shore])
far, near = land_tree.query(grid[~land], workers=-1, distance_upper_bound=(SHELF + 60) / 6371)
inside = sea_tree.query(grid[land], workers=-1, distance_upper_bound=200 / 6371)[0]
dist = np.zeros((H, W), "float32")
dist[~land] = -np.minimum(far * 6371, SHELF + 60)
dist[land] = np.minimum(inside * 6371, 200)
hit = np.isfinite(far)
for a in (piece, country):
    v = np.zeros(hit.size, a.dtype)
    v[hit] = a[shore][near[hit]]
    a[~land] = v
hole = land & (country == 0)
country[hole] = country[tuple(i[hole] for i in nd.distance_transform_edt(country == 0, return_indices=True)[1])]
soft = nd.gaussian_filter(cover, 1, mode=("nearest", "wrap"))
fine = np.sqrt(2) * erfinv(np.clip(2 * soft - 1, -.999, .999)) * KM
w = np.clip((np.abs(fine) - KM) / KM, 0, 1)
dist = fine * (1 - w) + (np.where(dist > 0, dist - KM / 2, dist + KM / 2)) * w
code = np.arcsinh(dist / 15) / np.arcsinh(SHELF / 15)
Image.fromarray(np.clip(np.round(128 + 127 * code), 0, 255).astype("u1")).save(f"{OUT}/coast.webp", lossless=True, method=6)
Image.fromarray(np.stack([piece, country, 0 * piece], -1).astype("u1")).save(f"{OUT}/ids.webp", lossless=True, method=6)

# ---- cells: which parts of the globe every piece has to be drawn on ------------------------------------------------------------
row = ((90 - lat) / 180 * ROWS).astype(int)
cols = np.maximum(18, np.round(2 * ROWS * np.sin((np.arange(ROWS) + .5) / ROWS * np.pi))).astype(int)
col = ((lon[None] + 180) / 360 * cols[row][:, None]).astype(int)
cell = row[:, None] * 2 * ROWS + col
reach = (dist > -SHELF) & (piece > 0)
own = np.unique(piece[reach].astype("i8") << 16 | cell[reach])
under = []                                       # neighbours' land close to a piece's own land
small = (slice(None, None, 2), slice(None, None, 2))
P, L, V, C = piece[small], land[small], grid[small], cell[small]
edge = np.zeros_like(L)
for dy, dx in ((0, 1), (1, 0), (0, -1), (-1, 0)):
    n = np.roll(P, (dy, dx), (0, 1))
    edge |= L & np.roll(L, (dy, dx), (0, 1)) & (n != P)
for i in np.unique(P[edge]):
    tree = cKDTree(V[edge & (P == i)])
    m = L & (P != i)
    c = V[edge & (P == i)]
    m &= (V[..., 2] > c[:, 2].min() - .03) & (V[..., 2] < c[:, 2].max() + .03)
    d = tree.query(V[m], workers=-1, distance_upper_bound=SKIRT / 6371)[0]
    under.append(np.unique(int(i) << 16 | C[m][np.isfinite(d)].astype("i8")))
under = np.concatenate(under)
print(len(own), "cells,", len(under), "under neighbours")

# ---- borders: every line between two points knows its piece and the countries on both sides ---------------------------------------
sides = [[] for _ in arcs]
for i, g in enumerate(geoms):
    for po in polys_of(g):
        for r in po:
            for a in r:
                sides[a if a >= 0 else ~a].append(i + 1)
lines = []
for a, s in zip(arcs, sides):
    s = sorted(set(s))
    if not s or len(a) < 2:
        continue
    mid = (a[1:] + a[:-1]) / 2
    if len(s) == 1 and np.abs(mid[:, 1]).max() > 89.5:
        continue                                                # Antarctica's edge along the pole
    x = np.clip(((mid[:, 0] + 180) / 360 * W).astype(int), 0, W - 1)
    y = np.clip(((90 - mid[:, 1]) / 180 * H).astype(int), 0, H - 1)
    keep = np.abs(a[1:, 0] - a[:-1, 0]) < 90
    keep &= ~((np.abs(mid[:, 0]) > 179.9))                      # and the cut along the date line
    seg = np.column_stack([a[:-1], a[1:], piece[y, x], np.full(len(mid), s[0]), np.full(len(mid), s[1] if len(s) > 1 else 0)])
    lines.append(seg[keep & (piece[y, x] > 0)])
lines = np.concatenate(lines)

# ---- the ground: no sea, colours of the coast carried a little way out so nothing blue shines through ------------------------------
im = Image.open(MARBLE).convert("RGB")
for size, name, quality in (((8192, 4096), "earth", 80), ((4096, 2048), "earth-s", 78)):
    a = np.asarray(im.resize(size, Image.LANCZOS))
    k = size[0] // W
    dry = np.asarray(paint(size, lambda i: 255, "L")) > 0
    dry &= ~((a[..., 2].astype(int) > a[..., 0].astype(int) + 14) & (np.kron(dist, np.ones((k, k))) < 25))
    d, idx = nd.distance_transform_edt(~dry, return_indices=True)
    b = a[tuple(idx)]
    lake = (b[..., 2] > b[..., 0] + 3.) & (b.max(-1) < 60)       # lakes are almost black in the picture
    lake = nd.uniform_filter(lake.astype("f4"), 3)[..., None]
    b = (b * (1 - lake) + np.array([24, 62, 84]) * lake).astype("u1")
    b[d > 24 * k] = (70, 80, 50)
    Image.fromarray(b).save(f"{OUT}/{name}.webp", quality=quality, method=6)

# ---- the numbers -------------------------------------------------------------------------------------------------------------------
Q = np.array([g[0] for g in groups])                            # piece, time, (w, x, y, z)
parts = [f"{g['properties'].get('id') or ''}/{g['properties'].get('part') or ''}" for g in geoms]
blocks = [
    np.round(Q * 32767).astype("<i2"),
    (own >> 16).astype("<u2"), (own & 65535).astype("<u2"),
    (under >> 16).astype("<u2"), (under & 65535).astype("<u2"),
    np.round(lines[:, :4] * [180, 360, 180, 360]).astype("<i2"),
    lines[:, 4].astype("<u2"), lines[:, 5:].astype("u1"),
]
with open(f"{OUT}/drift.bin", "wb") as f:
    for b in blocks:
        f.write(b.tobytes())
json.dump({"oldest": OLDEST, "step": STEP, "rows": ROWS, "shelf": SHELF, "pieces": len(groups), "times": len(TIMES), "cells": len(own), "under": len(under),
           "lines": len(lines), "born": [round(float(g[1]), 1) for g in groups], "parts": parts}, open(f"{OUT}/drift.json", "w"), separators=(",", ":"))
