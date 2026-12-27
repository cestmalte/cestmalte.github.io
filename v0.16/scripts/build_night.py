"""Night map: turns NASA's "Earth at Night" pictures into the lights alone (black = dark, white = brightest city).

  python3 -I build_night.py LAND_PICTURE SEA_PICTURE DATA_DIR
      -> DATA_DIR/night.webp (8192 px wide), night-s.webp (4096, phones)

Both are plain longitude/latitude world pictures, 13500 x 6750, from NASA Earth Observatory:
  land  Black Marble 2016, colour, 3 km: imagerecords/144000/144898/BlackMarble_2016_3km.jpg
  sea   Earth at Night 2012, original processing: imagerecords/79000/79765/dnb_land_ocean_ice.2012.13500x6750.jpg
(linked from https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps). The 2016 picture is sharper but has almost no
fishing boats and oil platforms; the 2012 one still shows them. The coast comes from DATA_DIR/world.topo.json.
The moonlit ground is bluish and dim, the lights are bright and yellow to white, so red minus some blue leaves only the lights.
Land, sea and relief are drawn by the map itself (js/night.js), so they stay sharp at every zoom.
"""
import json
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

Image.MAX_IMAGE_PIXELS = None


def lights(src):
    a = np.asarray(Image.open(src).convert("RGB")).astype("float32")
    v = a[..., 0] - .62 * np.minimum(a[..., 2], 85) - 5   # 85: brighter blue only occurs in white city centres
    v = np.clip(v / 195, 0, 1)
    v[int(len(v) * (90 + 60) / 180):] = 0          # Antarctica: only ice and aurora
    v[:int(len(v) * (90 - 80) / 180)] = 0
    return v


def sea(topo, size):
    """1 on the open sea, 0 on land and right at the coast, with a soft edge"""
    t = json.load(open(topo))
    (sx, sy), (tx, ty) = t["transform"]["scale"], t["transform"]["translate"]
    w, h = size
    arcs = []
    for arc in t["arcs"]:
        p = np.cumsum(np.array(arc)[:, :2], axis=0) * [sx, sy] + [tx, ty]
        arcs.append(np.column_stack([(p[:, 0] + 180) / 360 * w, (90 - p[:, 1]) / 180 * h]))
    im = Image.new("L", size, 255)
    d = ImageDraw.Draw(im)
    for g in next(iter(t["objects"].values()))["geometries"]:
        for poly in {"Polygon": [g.get("arcs")], "MultiPolygon": g.get("arcs")}.get(g["type"], []):
            ring = np.concatenate([arcs[i] if i >= 0 else arcs[~i][::-1] for i in poly[0]])   # lakes count as land
            d.polygon([tuple(p) for p in ring], fill=0)
            d.line([tuple(p) for p in ring], fill=0, width=9)   # harbours and coast roads stay with the land picture
    return np.asarray(im.filter(ImageFilter.GaussianBlur(3))).astype("float32") / 255


if __name__ == "__main__":
    land_src, sea_src, data = sys.argv[1:4]
    v = lights(land_src)
    v = np.maximum(v, lights(sea_src) * sea(f"{data}/world.topo.json", v.shape[::-1]) * .8)   # boats a little weaker than cities
    im = Image.fromarray((v * 255 + .5).astype("uint8"))
    for name, w in (("night", 8192), ("night-s", 4096)):
        out = im.resize((w, w // 2), Image.LANCZOS)
        out.convert("RGB").save(f"{data}/{name}.webp", quality=84, method=6)
        print(name, out.size)
