#!/usr/bin/env python3
"""Pictures of the ground for the Landscape map (data/land/*.webp) and the raw files that scripts/build_landscape.js reads.
Heights and depths: ETOPO1 (NOAA, public domain) as zoom 5 of the Terrain Tiles on AWS (github.com/tilezen/joerd), 1,024 tiles:
    https://s3.amazonaws.com/elevation-tiles-prod/terrarium/5/{x}/{y}.png  ->  <dir>/t5/{x}-{y}.png
Climate: the five main groups are Köppen-Geiger by Beck et al. 2018 (CC BY 4.0; KG_simplified_uint8.tif from github.com/
JPL-Evapotranspiration-Algorithms/koppengeiger), split further with NASA POWER (MERRA-2, monthly averages 2001-2020).
Also needed in <dir> (Natural Earth, public domain): ne_50m_lakes, ne_10m_glaciated_areas, ne_10m_geography_regions_polys and
ne_10m_geography_marine_polys (.geojson), and land.json + ice.json: all countries, and Greenland + Antarctica, merged from
data/world.topo.json with topojson.merge.
Usage: pip install numpy scipy pillow rasterio numcodecs; python3 scripts/build_landscape.py <dir>; node scripts/build_landscape.js <dir>"""
import json, math, os, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np, rasterio, rasterio.features as F
from affine import Affine
from numcodecs import Blosc
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter, map_coordinates, median_filter

D, OUT = sys.argv[1], os.path.join(os.path.dirname(os.path.abspath(__file__)), "../data/land")
W, H = 8192, 4096
LAND, SEA = [0, 200, 500, 1000, 1500, 2200, 3000, 4000, 5000, 6200], [0, 200, 1000, 2000, 3000, 4000, 5000, 6500, 9000, 12000]   # as in js/terrain.js
wrap = ("nearest", "wrap")
load = lambda f: json.load(open(f"{D}/{f}"))
half = lambda a: a.reshape(a.shape[0] // 2, 2, a.shape[1] // 2, 2).mean((1, 3))
def raster(geoms, w, h, value=1, out=None):
    kw = dict(transform=Affine(360 / w, 0, -180, 0, -180 / h, 90))
    return F.rasterize([(g, value) for g in geoms], **kw, **(dict(out=out) if out is not None else dict(out_shape=(h, w), dtype="uint8")))
def save(a, name, q): Image.fromarray(np.clip(a, 0, 255).round().astype("uint8")).save(f"{OUT}/{name}.webp", quality=q, method=6)

# ---- heights: Mercator tiles -> plain longitude/latitude
M = np.zeros((8192, 8192), np.float32)
def tile(a):
    x, y = a; i = np.asarray(Image.open(f"{D}/t5/{x}-{y}.png").convert("RGB")).astype(np.float32)
    M[y * 256:y * 256 + 256, x * 256:x * 256 + 256] = i[..., 0] * 256 + i[..., 1] + i[..., 2] / 256 - 32768
with ThreadPoolExecutor(4) as p: list(p.map(tile, [(x, y) for x in range(32) for y in range(32)]))
r = np.radians(np.clip(90 - (np.arange(H) + .5) * 180 / H, -85.04, 85.04))
y = (1 - np.log(np.tan(r) + 1 / np.cos(r)) / math.pi) / 2 * 8192 - .5
y0 = np.clip(np.floor(y).astype(int), 0, 8190); f = np.clip(y - y0, 0, 1)[:, None].astype(np.float32)
E = M[y0] * (1 - f) + M[y0 + 1] * f; del M
E.astype("<f4").tofile(f"{D}/e8.raw")

# ---- coast: how much of each pixel is land (lakes count as water)
m = raster([load("land.json")], W * 4, H * 4)
m = raster([g["geometry"] for g in load("ne_50m_lakes.geojson")["features"] if g["geometry"]], W * 4, H * 4, 0, m); m[-32:] = 1
cov = np.zeros((H, W), np.float32)
for a in range(4):
    for b in range(4): cov += m[a::4, b::4]
del m; cov = gaussian_filter(cov / 16, .6, mode=wrap)
save(cov * 255, "coast8k", 60); save(half(cov) * 255, "coast4k", 70)

# ---- ice sheets: ETOPO1 has the rock below the ice, so the surface is modelled as a dome that rises with the distance to the coast
E4 = half(E); h, w = E4.shape; ice = raster([load("ice.json")], w, h).astype(bool)
lat, lon = np.radians(90 - (np.arange(h) + .5) * 180 / h), np.radians(-180 + (np.arange(w) + .5) * 360 / w)
for s, top, far in ((1, 3150, 480), (-1, 3900, 1300)):
    n, ext = 1600, .62; yy, xx = np.mgrid[0:n, 0:n]; X, Y = (xx + .5) / n * 2 * ext - ext, (yy + .5) / n * 2 * ext - ext; R = np.hypot(X, Y)
    la, lo = s * (np.pi / 2 - R), np.arctan2(X, -s * Y)
    I = ice[np.clip(((np.pi / 2 - la) / np.pi * h).astype(int), 0, h - 1), np.clip(((lo + np.pi) / 2 / np.pi * w).astype(int), 0, w - 1)] & (R < ext * .99)
    dome = top * np.clip(distance_transform_edt(I) * 2 * ext / n * 6371 / far, 0, 1) ** .42; dome[~I] = 0
    rows = np.where(np.pi / 2 - s * lat < ext * .98)[0]; R = (np.pi / 2 - s * lat[rows])[:, None]
    P = map_coordinates(dome, [(-s * R * np.cos(lon) + ext) / 2 / ext * n - .5, (R * np.sin(lon) + ext) / 2 / ext * n - .5], order=1)
    E4[rows] = np.where(ice[rows], np.maximum(P, E4[rows]), E4[rows])
E4[ice & (E4 < 20)] = 20
big = raster([load("ice.json")], W, H).astype(bool); up = np.repeat(np.repeat(E4, 2, 0), 2, 1); E8 = np.where(big, gaussian_filter(up, 1.2), E)

# ---- steps: every whole number is the edge of a sheet. The sea floor is smoothed more than the land, so its sheets are calm curves
def steps(E, land, sea):
    L, S = gaussian_filter(np.maximum(E, -300), land, mode=wrap), gaussian_filter(np.minimum(E, 300), sea, mode=wrap)
    return 128 + 14 * np.where(E >= 0, np.interp(L, LAND, range(10)), -np.interp(-S, SEA, range(10)))
save(steps(E8, 1.3, 5), "height8k", 74); save(steps(E4, .9, 2.5), "height4k", 78)

# ---- climate
B = "https://nasa-power.s3.us-west-2.amazonaws.com/merra2/temporal/power_merra2_climatology_temporal_lst.zarr"
META = json.load(urllib.request.urlopen(B + "/.zmetadata"))["metadata"]
def grid(v):
    z = META[v + "/.zarray"]; n, cy, cx = z["chunks"]; o = np.full((n, 361, 576), np.nan, np.float32)
    def part(a):
        i, j = a; x = np.frombuffer(Blosc().decode(urllib.request.urlopen(f"{B}/{v}/0.{i}.{j}").read()), dtype=z["dtype"]).reshape(n, cy, cx).astype("f8")
        for q in reversed(z["filters"] or []):
            if q["id"] == "fixedscaleoffset": x = x / q["scale"] + q["offset"]
        hh, ww = min(cy, 361 - i * cy), min(cx, 576 - j * cx); o[:, i * cy:i * cy + hh, j * cx:j * cx + ww] = x[:, :hh, :ww]
    with ThreadPoolExecutor(16) as p: list(p.map(part, [(i, j) for i in range(-(-361 // cy)) for j in range(-(-576 // cx))]))
    return o[:12, ::-1]
T, P = grid("T2M"), grid("PRECTOTCORR") * np.array([31, 28.25, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31])[:, None, None]
hh, ww = 1024, 2048; e = np.maximum(half(E4), 0); yy, xx = np.mgrid[0:hh, 0:ww]; gy, gx = (yy + .5) / hh * 360, (xx + .5) / ww * 576
fine = lambda a: map_coordinates(np.concatenate([a, a[:, :3]], 1), [gy, gx], order=1, mode="nearest")
cell = gaussian_filter(np.maximum(E4, 0), (5.7, 7.1), mode=wrap)[np.clip((np.arange(361) / 360 * h).astype(int), 0, h - 1)][:, (np.arange(576) / 576 * w).astype(int)]
T = np.stack([fine(a) for a in T]) + 6.0 * (fine(cell) - e) / 1000; P = np.stack([fine(a) for a in P])
north = (np.arange(hh) < hh // 2)[:, None]; s = np.array([0, 0, 0, 1, 1, 1, 1, 1, 1, 0, 0, 0], bool)
cold, hot, mean, year, warm = T.min(0), T.max(0), T.mean(0), P.sum(0), (T >= 10).sum(0)
summer = np.where(north, P[s].sum(0), P[~s].sum(0)); share = summer / np.maximum(year, 1)
limit = 20 * mean + np.where(share >= .7, 280, np.where(share <= .3, 0, 140)); dry = (year < limit) & (hot >= 10)
drySummer = np.where(north, P[s].min(0), P[~s].min(0)); wetWinter = np.where(north, P[~s].max(0), P[s].max(0))
# 0 rainforest, 1 savanna, 2 hot desert, 3 cold desert, 4 steppe, 5 Mediterranean, 6 mild, 7 continental, 8 northern forest, 9 tundra, 10 ice
k = rasterio.open(f"{D}/KG_simplified_uint8.tif").read(1, out_shape=(hh, ww), resampling=rasterio.enums.Resampling.mode)
own = np.where(hot < 10, 5, np.where(dry, 2, np.where(cold >= 18, 1, np.where(cold > 0, 3, 4)))); k = np.where((k > 0) & (k < 6), k, own)
c = np.select([k == 1, k == 2, k == 3, k == 4], [
    np.where(P.min(0) >= np.minimum(60, 100 - year / 25), 0, 1), np.where(year >= limit * .5, 4, np.where(mean >= 18, 2, 3)),
    np.where((drySummer < 40) & (drySummer < wetWinter / 3) & (warm >= 4), 5, 6), np.where(warm >= 4, 7, 8)], np.where(hot < .5, 10, 9))
c[raster([g["geometry"] for g in load("ne_10m_glaciated_areas.geojson")["features"] if g["geometry"]], ww, hh).astype(bool)] = 10; c[int(156 / 180 * hh):] = 10
c = median_filter(c, 3); c.astype("u1").tofile(f"{D}/cls.raw")
PAL = ["#1f6b52", "#a9a23c", "#eda75c", "#dcb98a", "#cfb35f", "#9c9a48", "#6fa055", "#4f8a5f", "#2f6b68", "#a3ab97", "#f4f7f6"]   # as LIFE in js/landscape.js
rgb = np.array([[int(p[i:i + 2], 16) for i in (1, 3, 5)] for p in PAL], np.float32)[c]
save(np.stack([gaussian_filter(rgb[..., i], 1.6, mode=wrap) for i in range(3)], -1), "life", 80)
