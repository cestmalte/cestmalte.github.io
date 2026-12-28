"""Breathing Earth: the planet in every month of a year, and the ice on its seas.

  python3 -I build_earth.py PICTURES ICE DATA_DIR
      PICTURES/01.jpg ... 12.jpg  NASA Blue Marble Next Generation 2004 with topography and bathymetry, 21600 x 10800:
          https://assets.science.nasa.gov/content/dam/science/esd/eo/images/bmng/bmng-topography-bathymetry/<month>/world.topo.bathy.2004<MM>.3x21600x10800.jpg
          (Reto Stoeckli, NASA Earth Observatory; free to use, credit NASA)
      ICE/<MMDD>.nc  NOAA OISST v2.1, sea ice concentration, five days of every month of 2004, 0.25 degrees:
          https://noaa-cdr-sea-surface-temp-optimum-interpolation-pds.s3.amazonaws.com/data/v2.1/avhrr/2004<MM>/oisst-avhrr-v02r01.2004<MMDD>.nc
      -> DATA_DIR/earth/01.webp ... (4096 px), 01-l.webp (8192), 01-s.webp (2048)   the land; the sea is painted over with land colours
         sea.webp, sea-s.webp   the sea floor in blue, the same all year     coast.webp, coast-s.webp   white = sea
         ice.webp               12 grey pictures below each other, white = closed ice
         year.json              snow and ice on the northern half, million km2 per month
"""
import json
import sys
import warnings
import numpy as np
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image, ImageFilter

Image.MAX_IMAGE_PIXELS = None
L, M, S = (8192, 4096), (4096, 2048), (2048, 1024)
BOX = Image.Resampling.BOX
R2 = 6371.0 ** 2 / 1e6     # million km2


def read(f):
    im = Image.open(f)
    im.draft("RGB", (10800, 5400))
    return np.asarray(im.convert("RGB").resize(L, Image.Resampling.LANCZOS)).copy()


def is_sea(a):
    r, g, b = (a[..., i].astype("int16") for i in range(3))
    return (b > r + 14) & (b > g + 8) & (2 * b > 3 * r)


def spread(rgb, keep):
    """the colours of `keep` run on into the rest, so nothing of the other side shows at the coast"""
    im = Image.fromarray(np.where(keep[..., None], rgb, 0).astype("uint8"))
    w = Image.fromarray((keep * 255).astype("uint8"))
    out, done = rgb.copy(), keep.copy()
    for f in (2, 8, 64, 512):
        size = (im.width // f, im.height // f)
        c, k = np.asarray(im.resize(size, BOX), "float32"), np.asarray(w.resize(size, BOX), "float32") / 255
        c = Image.fromarray(np.clip(c / np.maximum(k, .02)[..., None], 0, 255).astype("uint8")).resize(im.size, Image.Resampling.BILINEAR)
        k = np.asarray(Image.fromarray((k > .03).astype("uint8") * 255).resize(im.size, Image.Resampling.NEAREST)) > 0
        new = k & ~done
        out[new] = np.asarray(c)[new]
        done |= new
    out[~done] = (30, 40, 40)
    return out


def main(src, ice, out):
    src, ice, out = Path(src), Path(ice), Path(out) / "earth"
    out.mkdir(exist_ok=True)
    save = lambda a, name, size, q, **k: (a if isinstance(a, Image.Image) else Image.fromarray(a)).resize(size, Image.Resampling.LANCZOS).save(out / name, quality=q, method=6, **k)

    sea = None
    for m in (1, 4, 7, 10):
        s = is_sea(read(src / f"{m:02d}.jpg"))
        sea = s if sea is None else sea & s
    mask = Image.fromarray((sea * 255).astype("uint8")).filter(ImageFilter.MedianFilter(5))
    sea = np.asarray(mask) > 127
    near = np.asarray(mask.filter(ImageFilter.MaxFilter(9))) > 127
    save(mask, "coast.webp", L, 60)
    save(mask, "coast-s.webp", M, 60)
    a = read(src / "07.jpg")
    a[:4] = a[4]          # NASA's topmost rows are damaged
    floor = spread(a, sea)
    save(floor, "sea.webp", M, 84)
    save(floor, "sea-s.webp", S, 82)

    area = np.cos(np.radians(90 - (np.arange(L[1]) + .5) * 180 / L[1])) * (np.pi / L[1]) * (2 * np.pi / L[0]) * R2
    snow = [0] * 12

    def month(m):
        a = read(src / f"{m:02d}.jpg")
        lake = (a.max(2) < 16) & ~sea
        a[lake] = (14, 42, 74)         # NASA's lakes are black
        lo, hi = a.min(2).astype("int16"), a.max(2).astype("int16")
        white = (lo > 105) & (hi - lo < 45) & ~sea
        snow[m - 1] = float((white[:L[1] // 2].sum(1) * area[:L[1] // 2]).sum())
        shore = near & (a[..., 2].astype("int16") > a[..., 0].astype("int16") + 5)   # half land, half water: would show as a blue line in the snow
        a = spread(a, ~sea & ~shore)
        im = Image.fromarray(a)
        save(im, f"{m:02d}-l.webp", L, 66)
        save(im, f"{m:02d}.webp", M, 76)
        save(im, f"{m:02d}-s.webp", S, 78)
        print(m, round(snow[m - 1], 1), flush=True)

    with ThreadPoolExecutor(3) as ex:
        list(ex.map(month, range(1, 13)))

    import h5py
    import scipy.ndimage as nd
    tiles, km = [], []
    for m in range(1, 13):
        days = []
        for f in sorted(ice.glob(f"{m:02d}*.nc")):
            with h5py.File(f) as h:
                v = h["ice"][0, 0].astype("float32")
                sst = h["sst"][0, 0].astype("float32") * .01
                land = h["sst"][0, 0] == -999
            # next to the coast the ice is often missing although the water is freezing: taken from its neighbours below
            land |= (v == -999) & (sst < -1) & nd.binary_dilation(land, iterations=3)
            v[v == -999] = 0
            v = v * .01 if v.max() > 2 else v
            v[land] = np.nan
            days.append(v)
        with warnings.catch_warnings():
            warnings.simplefilter("ignore")
            v = np.nanmean(days, 0)
        lat = -89.875 + .25 * np.arange(720)
        cell = np.cos(np.radians(lat)) * np.radians(.25) ** 2 * R2
        km.append([float((np.nan_to_num(v)[360:] > .15).sum(1) @ cell[360:]), float((np.nan_to_num(v)[:360] > .15).sum(1) @ cell[:360])])
        near = nd.distance_transform_edt(np.isnan(v), return_distances=False, return_indices=True)
        v = v[tuple(near)]                                # the ice runs on under the land
        v = np.roll(v, 720, 1)[::-1]                      # from 0..360 east, south first, to -180..180, north first
        tiles.append((np.clip(v, 0, 1) * 255).astype("uint8"))
    Image.fromarray(np.vstack(tiles)).save(out / "ice.webp", quality=82, method=6)
    json.dump({"snow": [round(x, 1) for x in snow], "ice": [round(n, 1) for n, _ in km], "south": [round(s, 1) for _, s in km]}, open(out / "year.json", "w"))
    print(open(out / "year.json").read())


main(*sys.argv[1:4])
