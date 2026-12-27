"""Pictures for the trip to the Moon (js/moon.js): data/moon.webp (colour) and data/moon-height.webp (heights, for the shadows).

Source: NASA's Scientific Visualization Studio, "CGI Moon Kit" (https://svs.gsfc.nasa.gov/4720), made from Lunar Reconnaissance
Orbiter data. NASA material, free to use commercially with credit. Both files have longitude 0 (the side that faces us) in the middle.

  F=https://assets.science.nasa.gov/content/dam/science/cds/svs/a000000/a004700/a004720
  curl -O $F/lroc_color_poles_4k.tif -O $F/ldem_4_uint.tif
  python3 build_moon.py lroc_color_poles_4k.tif ldem_4_uint.tif ../data
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

colour, height, out = sys.argv[1], sys.argv[2], Path(sys.argv[3])

Image.open(colour).convert("RGB").resize((4096, 2048), Image.LANCZOS).save(out / "moon.webp", quality=62, method=6)

# 16 bit, half metres. The deepest and highest places become 0 and 255 (js/moon.js only needs the slopes).
h = np.asarray(Image.open(height)).astype(np.float32)
h = (h - h.min()) / (h.max() - h.min()) * 255
Image.fromarray(h.round().astype(np.uint8)).save(out / "moon-height.webp", quality=88, method=6)
