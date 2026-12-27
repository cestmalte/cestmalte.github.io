"""Night map: turns NASA's "Earth at Night" picture into the lights alone (black = dark, white = brightest city).

  python3 -I build_night.py PICTURE DATA_DIR      -> DATA_DIR/night.webp (up to 8192 px wide), night-s.webp (4096, phones)

PICTURE is a plain longitude/latitude world picture from NASA (free to use, credit "NASA Earth Observatory").
In use: Black Marble 2016, colour, 3 km (13500 x 6750), linked from https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps
The moonlit ground is bluish and dim, the lights are bright and yellow to white, so red minus some blue leaves only the lights.
Land, sea and relief are drawn by the map itself (js/night.js), so they stay sharp at every zoom.
"""
import sys
import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None


def lights(src):
    a = np.asarray(Image.open(src).convert("RGB")).astype("float32")
    v = a[..., 0] - .62 * np.minimum(a[..., 2], 85) - 5   # 85: brighter blue only occurs in white city centres
    v = np.clip(v / 195, 0, 1)
    v[int(len(v) * (90 + 60) / 180):] = 0          # Antarctica: only ice and aurora
    v[:int(len(v) * (90 - 80) / 180)] = 0
    return Image.fromarray((v * 255 + .5).astype("uint8"))


if __name__ == "__main__":
    src, data = sys.argv[1:3]
    im = lights(src)
    for name, w in (("night", 8192), ("night-s", 4096)):
        w = min(w, im.width)
        out = im if w == im.width else im.resize((w, w // 2), Image.LANCZOS)
        out.convert("RGB").save(f"{data}/{name}.webp", quality=84, method=6)
        print(name, out.size)
