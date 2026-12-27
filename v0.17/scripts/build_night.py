"""Night map: the city lights of every year from 2012 to 2023 (black = dark, white = brightest city).

  ffmpeg -i nightlights_flat_series_stills_8k_only_lights_4320p3_h265.mp4 -pix_fmt rgb24 FRAMES/%02d.png
  python3 -I build_night.py FRAMES SEA_PICTURE DATA_DIR
      -> DATA_DIR/night/2012.webp ... 2023.webp (7680 px wide) and 2012-s.webp ... (3840, phones and while the years play)

  land  NASA's Scientific Visualization Studio, "Change in Night Lights between 2012 and 2023", https://svs.gsfc.nasa.gov/5276/
        One picture per year from the Black Marble yearly averages, all made the same way, so the years can be compared.
        (NASA serves the 12 pictures as the 12 frames of this film.)
  sea   Earth at Night 2012, original processing, 13500 x 6750: imagerecords/79000/79765/dnb_land_ocean_ice.2012.13500x6750.jpg
        (linked from https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps). The yearly pictures are black at sea; this
        one still shows fishing boats and oil platforms. It is the same in every year. The coast comes from DATA_DIR/world.topo.json.
Land, sea and relief are drawn by the map itself (js/night.js), so they stay sharp at every zoom.
"""
import json
import os
import sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

Image.MAX_IMAGE_PIXELS = None
SIZE = (7680, 3840)
ZOOM = 1.00075   # NASA's pictures are enlarged by this much around their middle (measured on 15 cities, up to 9 km at the edges)
# brightness in NASA's picture -> brightness in ours: a little more contrast, the same curve for all years
CURVE = [0, 4, 18, 48, 88, 154, 180, 215, 255], [0, 0, 9, 36, 97, 198, 236, 250, 255]


def year_lights(src):
    im = Image.open(src).convert("L")
    (w, h), (W, H) = im.size, SIZE
    fx, fy = w / W * ZOOM, h / H * ZOOM
    im = im.transform(SIZE, Image.AFFINE, (fx, 0, w / 2 - W / 2 * fx, 0, fy, h / 2 - H / 2 * fy), Image.BICUBIC)
    a = np.asarray(im.point([round(float(np.interp(i, *CURVE))) for i in range(256)])).copy()
    a[int(H * (90 + 60) / 180):] = 0          # Antarctica
    a[int(H * (90 + 17) / 180):int(H * (90 + 31) / 180), int(W * (180 - 30) / 360):int(W * (180 - 2) / 360)] = 0   # the year NASA wrote into the empty South Atlantic
    return a


def sea_lights(src):
    """the moonlit ground is bluish and dim, the lights are yellow to white: red minus some blue leaves only the lights"""
    a = np.asarray(Image.open(src).convert("RGB")).astype("float32")
    v = np.clip((a[..., 0] - .62 * np.minimum(a[..., 2], 85) - 5) / 195, 0, 1)
    v[int(len(v) * (90 + 60) / 180):] = 0          # only ice and aurora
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
    frames, sea_src, data = sys.argv[1:4]
    os.makedirs(f"{data}/night", exist_ok=True)
    boats = sea_lights(sea_src)
    boats *= sea(f"{data}/world.topo.json", boats.shape[::-1]) * .8   # a little weaker than cities
    boats = np.asarray(Image.fromarray((boats * 255 + .5).astype("uint8")).resize(SIZE, Image.LANCZOS))

    def build(i):
        year = 2011 + i
        im = Image.fromarray(np.maximum(year_lights(f"{frames}/{i:02d}.png"), boats))
        for name, out in ((year, im), (f"{year}-s", im.resize((SIZE[0] // 2, SIZE[1] // 2), Image.LANCZOS))):
            out.convert("RGB").save(f"{data}/night/{name}.webp", quality=80, method=4)
        print(year, *(os.path.getsize(f"{data}/night/{year}{s}.webp") // 1000 for s in ("", "-s")), "kB", flush=True)

    with ThreadPoolExecutor(4) as pool:
        list(pool.map(build, range(1, 13)))
