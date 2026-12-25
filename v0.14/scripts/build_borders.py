#!/usr/bin/env python3
"""v0.14.5: border data for "Borders in history": every state from 3400 BC to today, with every change of its borders.

Source: Cliopatria (Seshat Global History Databank), CC BY 4.0, https://github.com/Seshat-Global-History-Databank/cliopatria
        Bennett et al. 2025, https://doi.org/10.1038/s41597-025-04516-9
Replaces the 43 yearly files from historical-basemaps (GPL-3.0).

  python3 -I build_borders.py prep   cliopatria.geojson WORK      -> WORK/geoms.json, WORK/recs.json
  mapshaper-xl 8gb WORK/geoms.json snap snap-interval=0.02 -simplify 30% weighted keep-shapes -o WORK/simple.json format=topojson quantization=20000
  python3 -I build_borders.py pack   WORK DATA_DIR                -> DATA_DIR/borders.json, DATA_DIR/coast.json
  python3 -I build_borders.py relief SR_50M.tif DATA_DIR          -> DATA_DIR/relief.webp (Natural Earth, public domain)

borders.json: arcs + shapes[i] = polygons as arc numbers (like TopoJSON), states[i] = [name, Wikipedia page, colour, block],
recs = [state, from, to, shape, area in 1000 km2, block] sorted by "from", blocks = names of the empires a state belonged to.
border_fixes.py holds our corrections to the source and is applied by prep.
Needs shapely, numpy, pillow and mapshaper.
"""
import collections, colorsys, hashlib, json, os, re, sys

# States that carry on from one another keep one colour through all of history
FAMILIES = [
    ("rome", "#b5404a", r"^(Roman (Republic|Empire)|Western Roman Empire|Eastern Roman Empire|Byzantine Empire|Gallic Empire|Palmyrene Empire|Empire of (Nicaea|Trebizond|Thessalonica)|Despotate of Epirus)"),
    ("britain", "#d9707f", r"^(Kingdom of (England|Great Britain)|United Kingdom|British|Mandatory|English|Norman England|Angevin Empire|Commonwealth of England|Anglo-Saxon England|Kingdom of Wessex|Freetown|North West Company|East Africa Protectorate)"),
    ("france", "#4c72b8", r"^(Kingdom of (the Franks|France)|Merovingian|Carolingian|Salian Franks|West Franks|French|First French|Second French|Bourbon Kingdom of France|Vichy France|Free French|France)"),
    ("spain", "#e3b93f", r"^(Crown of Castile|Kingdom of (Castile|Spain)|Spanish|Iberian Union|First Spanish|Second Spanish|Francoist Spain|Spain)"),
    ("portugal", "#3f9c84", r"^(Portuguese|Kingdom of Portugal|County of Portugal|Portugal|Estado Novo|First Portuguese)"),
    ("netherlands", "#ea9440", r"^(Dutch|Netherlands|Batavian Republic|Kingdom of (the Netherlands|Holland)|United Kingdom of the Netherlands)"),
    ("russia", "#8f5a49", r"^(Grand Principality of Moscow|Principality of Moscow|Tsardom of Russia|Russian|Union of Soviet|Republics of the Soviet)"),
    ("germany", "#69738f", r"^(Kingdom of (Germany|Prussia)|East Franks|German|Electorate of Brandenburg|Brandenburg|Duchy of Prussia|Nazi Germany|Weimar|Holy Roman Empire|North German|Federal Republic of Germany|Germany|Confederation of the Rhine)"),
    ("austria", "#c26a4d", r"^(House of Habsburg|Habsburg Monarchy|Austria|First Austrian|Republic of Austria|Federal State of Austria)"),
    ("ottoman", "#5f9a63", r"^(Ottoman|Republic of Turkey|Turkey)"),
    ("china", "#cf8f3a", r"^(Shang Dynasty|Zhou Dynasty|Qin Dynasty|Qin$|Han Dynasty|Xin Dynasty|Cao Wei|Western Jin|Eastern Jin|Sui Dynasty|Tang Dynasty|Northern Song|Southern Song|Yuan Dynasty|Ming Dynasty|Qing Dynasty|Republic of China|Kuomintang|Empire of China|People's Republic of China|Southern Ming)"),
    ("persia", "#8a6bab", r"^(Median Kingdom|Achaemenid|Parthian|Sasanian|Safavid|Afsharid|Zand Dynasty|Qajar|Pahlavi|Islamic Republic of Iran|Interim Government of Iran)"),
    ("caliphate", "#4f9a78", r"^(Rashidun|Umayyad|Abbasid|Fatimid|Emirate of Córdoba|Caliphate of Córdoba)"),
    ("mongol", "#b9793f", r"^(Mongol Empire|Great Mongol|Golden Horde|Ilkhanate|Chagatai|Northern Yuan|Mongolia)"),
    ("egypt", "#d8a94a", r"(of Egypt$|^Ptolemaic)"),
    ("greece", "#5b8fc0", r"^(Mycenaean|Greek City|Macedonian Empire|Kingdom of Greece|First Hellenic|Second Hellenic|Third Hellenic|Hellenic|Greece)"),
    ("usa", "#6fa7a5", r"^(United States of America|Confederate States|Republic of Texas)"),
    ("japan", "#c9637e", r"^(Warring States Japan|Kenmu|Yamato|Empire of Japan|Japan|Tokugawa|Ashikaga|Kamakura|Sengoku|Heian|Asuka|Nara|Azuchi|State of Japan)"),
    ("india", "#6d9b4e", r"^(Maurya|Gupta Empire|Harsha|Mughal|Republic of India|Dominion of India)"),
    ("sweden", "#66a9cc", r"^(Kingdom of Sweden|Swedish|United Kingdoms of Sweden|Sweden)"),
    ("denmark", "#a8516b", r"^(Kingdom of Denmark|Denmark|Kalmar Union|House of Oldenburg|Greenland|North Sea Empire)"),
    ("poland", "#b86c94", r"^(Kingdom of Poland|Polish|House of Jagiellon|Republic of Poland|Second Polish|Poland|Pro-Swedish Poland)"),
    ("italy", "#7fa85c", r"^(Kingdom of Italy|Italian|Italy|Kingdom of Sardinia|Republic of Italy)"),
    ("belgium", "#9c7bb8", r"^(Belgi|Congo Free State|Kingdom of Belgium)"),
    ("brazil", "#7ba86a", r"(Brazil)"),
]
FAMILIES = [(k, c, re.compile(p)) for k, c, p in FAMILIES]
PALETTE = ["#c86f56", "#dcaa4c", "#8aa75f", "#4f9490", "#5d83b3", "#9075ae", "#c17492", "#b59a52", "#d58b52", "#72a3bd", "#a37b64", "#6f9e7e", "#8389b8", "#bd8f7a"]
LAST = 2012
NOT_A_BLOCK = re.compile(r"Alliance|nominally|Personal union|subject to")


def prep(src, work):
    import shapely
    from shapely.geometry import mapping, shape
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))   # python -I leaves this folder out
    import border_fixes
    d = json.load(open(src))
    states = []
    for f in d["features"]:
        p = f["properties"]
        if p["Name"].startswith("("):      # groups like "(British Empire)" only repeat their members
            continue
        states.append(dict(n=p["Name"], a=p["FromYear"], b=p["ToYear"], g=shapely.make_valid(shape(f["geometry"])), w=p["Wikipedia"], m=p["MemberOf"], s=p["Area"]))
    border_fixes.apply(states)
    rows = []
    for r in states:
        polys = mapping(shapely.MultiPolygon([g for g in shapely.get_parts(border_fixes.polygons(r["g"]).normalize())]))["coordinates"]
        rows.append((dict(Name=r["n"], FromYear=r["a"], ToYear=r["b"], MemberOf=r["m"], Area=r["s"], Wikipedia=r["w"]), [[[[round(c[0], 4), round(c[1], 4)] for c in q] for q in po] for po in polys]))
    rows.sort(key=lambda t: (t[0]["Name"], t[0]["FromYear"]))
    out = []
    for p, polys in rows:
        h = hashlib.md5(json.dumps(polys).encode()).hexdigest()
        q = out[-1] if out else None
        if q and q["n"] == p["Name"] and q["h"] == h and q["b"] + 1 == p["FromYear"] and q["m"] == p["MemberOf"]:
            q["b"] = p["ToYear"]
            continue
        out.append(dict(n=p["Name"], a=p["FromYear"], b=p["ToYear"], h=h, m=p["MemberOf"], s=p["Area"], w=p["Wikipedia"], g=polys))
    ids = {}
    feats = []
    for r in out:
        if r["h"] not in ids:
            ids[r["h"]] = len(ids)
            feats.append({"type": "Feature", "properties": {"i": ids[r["h"]]}, "geometry": {"type": "MultiPolygon", "coordinates": r["g"]}})
        r["i"] = ids[r["h"]]
    json.dump({"type": "FeatureCollection", "features": feats}, open(f"{work}/geoms.json", "w"))
    json.dump([{k: v for k, v in r.items() if k not in ("g", "h")} for r in out], open(f"{work}/recs.json", "w"))
    print(len(out), "records,", len(feats), "shapes")


def rgb(h):
    return [int(h[i:i + 2], 16) for i in (1, 3, 5)]


def lab(h):
    r, g, b = [(v / 255 / 12.92 if v / 255 <= .04045 else ((v / 255 + .055) / 1.055) ** 2.4) for v in rgb(h)]
    x, y, z = .4124 * r + .3576 * g + .1805 * b, .2126 * r + .7152 * g + .0722 * b, .0193 * r + .1192 * g + .9505 * b
    f = lambda t: t ** (1 / 3) if t > .008856 else 7.787 * t + 16 / 116
    x, y, z = f(x / .9505), f(y), f(z / 1.089)
    return 116 * y - 16, 500 * (x - y), 200 * (y - z)


def far(a, b):
    p, q = lab(a), lab(b)
    return sum((u - v) ** 2 for u, v in zip(p, q)) ** .5


def tint(h, k):
    """member k of a block: the block's colour, a little lighter or darker and turned a little"""
    r, g, b = [v / 255 for v in rgb(h)]
    hh, l, s = colorsys.rgb_to_hls(r, g, b)
    dl, dh = [(.11, 0), (.05, .025), (.16, -.02), (0, .03), (.08, -.035), (.2, .02), (-.05, -.02), (.13, .045)][k % 8]
    r, g, b = colorsys.hls_to_rgb((hh + dh) % 1, min(.82, l + dl), s * .92)
    return "#%02x%02x%02x" % tuple(round(v * 255) for v in (r, g, b))


def pack(work, data):
    recs = json.load(open(f"{work}/recs.json"))
    t = json.load(open(f"{work}/simple.json"))
    geo = {g["properties"]["i"]: g for g in next(iter(t["objects"].values()))["geometries"]}
    shapes = []
    for i in range(len(geo)):
        g = geo[i]
        shapes.append([] if "arcs" not in g else g["arcs"] if g["type"] == "MultiPolygon" else [g["arcs"]])
    recs = [r for r in recs if shapes[r["i"]]]
    fill_holes(recs, shapes, t)
    # today's borders come from the atlas itself, so the history stops at LAST
    recs = [r for r in recs if r["a"] <= LAST]
    for r in recs:
        r["b"] = min(r["b"], LAST)

    fam_of = lambda n: next(((k, c) for k, c, p in FAMILIES if p.search(n)), None)
    names = sorted({r["n"] for r in recs})
    blocks_of = collections.defaultdict(collections.Counter)
    for r in recs:
        bl = [m.strip("()") for m in r["m"].split(";") if m and not NOT_A_BLOCK.search(m)]
        bl = [m for m in bl if m != r["n"]]
        r["bl"] = bl[-1] if bl else ""
        blocks_of[r["n"]][r["bl"]] += r["b"] - r["a"] + 1

    # who touched whom, and for how long
    use = collections.defaultdict(list)
    for r in recs:
        for a in {x if x >= 0 else ~x for po in shapes[r["i"]] for ring in po for x in ring}:
            use[a].append(r)
    touch = collections.defaultdict(collections.Counter)
    for rs in use.values():
        for i, p in enumerate(rs):
            for q in rs[i + 1:]:
                n = min(p["b"], q["b"]) - max(p["a"], q["a"])
                if n >= 0 and p["n"] != q["n"]:
                    touch[p["n"]][q["n"]] += 1
                    touch[q["n"]][p["n"]] += 1
    size = collections.Counter()
    for r in recs:
        size[r["n"]] = max(size[r["n"]], r["s"])

    col, member = {}, collections.Counter()
    overseas = re.compile(r"^(British Empire|French .*|Portuguese Empire|Spanish Empire|Dutch Republic|Netherlands|Batavian Republic|.*French Empire|Bourbon.*|Vichy France|Commonwealth of Nations)$")
    for n in names:
        f = fam_of(n)
        if f:
            colonial = re.search(r"Coloni|Africa|India|Raj|Ceylon|Gold Coast|Cape|Indochina|Mandate|Algeria|Indies|Tripolitania|Overseas|Company|Protectorate|Congo|occupied|Egypt$|Freetown", n) and f[0] not in ("china", "egypt", "usa")
            col[n] = tint(f[1], member[f[0]] % 2 * 2) if colonial else f[1]
            if colonial:
                member[f[0]] += 1
    PAL_BLOCK = {"Holy Roman Empire": "#69738f", "Spring and Autumn States": "#cf8f3a", "Warring States China": "#cf8f3a", "Eighteen Kingdoms": "#cf8f3a", "Five Dynasties and Ten Kingdoms": "#cf8f3a"}
    for n in sorted((x for x in names if x not in col), key=lambda x: -size[x]):
        bl = blocks_of[n].most_common(1)[0][0]
        base = None
        if bl:
            f = fam_of(bl)
            if bl in PAL_BLOCK or (f and (overseas.match(bl) or f[0] in ("france", "britain", "poland", "russia"))):
                base = PAL_BLOCK.get(bl) or f[1]
        if base:   # members of a block share its colour in different shades, unlike their neighbours
            opts = [tint(base, k) for k in range(8)]
        else:
            opts = PALETTE
        start = int(hashlib.md5(n.encode()).hexdigest(), 16) % len(opts)
        best, bs = None, -1e18
        for k in range(len(opts)):
            c = opts[(start + k) % len(opts)]
            s = -sum(w * max(0, 32 - far(c, col[o])) for o, w in touch[n].items() if o in col)
            if s > bs + 1e-9:
                best, bs = c, s
        col[n] = best

    wiki = {r["n"]: r["w"] for r in recs if r["w"]}
    blocks = sorted({r["bl"] for r in recs})
    si, bi = {n: i for i, n in enumerate(names)}, {b: i for i, b in enumerate(blocks)}
    out = {
        "scale": t["transform"]["scale"], "translate": t["transform"]["translate"], "arcs": t["arcs"], "shapes": shapes,
        "states": [[n, wiki.get(n, ""), col[n]] for n in names], "blocks": blocks,
        "recs": sorted([si[r["n"]], r["a"], r["b"], r["i"], max(1, round(r["s"] / 1000)), bi[r["bl"]]] for r in recs),
    }
    out["recs"].sort(key=lambda r: r[1])
    json.dump(out, open(f"{data}/borders.json", "w"), separators=(",", ":"), ensure_ascii=False)
    print(len(names), "states,", len(recs), "records,", len(shapes), "shapes")
    coast(data)


def fill_holes(recs, shapes, t):
    """Some states vanish for a few years and come back with nobody else on their land (Mexico 1913 to 1919): they stay on the map"""
    (sx, sy), (tx, ty) = t["transform"]["scale"], t["transform"]["translate"]
    arcs = []
    for a in t["arcs"]:
        x = y = 0
        o = []
        for dx, dy in a:
            x += dx; y += dy
            o.append((x * sx + tx, y * sy + ty))
        arcs.append(o)
    memo = {}

    def rings(i):
        if i not in memo:
            rs = [[p for k in ring for p in (arcs[k] if k >= 0 else arcs[~k][::-1])] for po in shapes[i] for ring in po]
            xs, ys = [p[0] for r in rs for p in r], [p[1] for r in rs for p in r]
            memo[i] = rs, min(xs), max(xs), min(ys), max(ys)
        return memo[i]

    def inside(i, x, y):
        rs, x0, x1, y0, y1 = rings(i)
        if not (x0 <= x <= x1 and y0 <= y <= y1):
            return False
        c = False
        for r in rs:
            for (ax, ay), (bx, by) in zip(r, r[1:]):
                if (ay > y) != (by > y) and x < (bx - ax) * (y - ay) / (by - ay) + ax:
                    c = not c
        return c

    by = collections.defaultdict(list)
    for r in recs:
        by[r["n"]].append(r)
    n = 0
    for l in by.values():
        l.sort(key=lambda r: r["a"])
        for p, q in zip(l, l[1:]):
            if not 1 < q["a"] - p["b"] <= 40:
                continue
            _, x0, x1, y0, y1 = rings(p["i"])
            pts = [(x0 + (x1 - x0) * (i + .5) / 14, y0 + (y1 - y0) * (j + .5) / 14) for i in range(14) for j in range(14)]
            pts = [z for z in pts if inside(p["i"], *z)]
            mid = [r for r in recs if r is not p and r["a"] <= (p["b"] + q["a"]) // 2 <= r["b"]]
            if pts and sum(not any(inside(r["i"], *z) for r in mid) for z in pts) > .85 * len(pts):
                print("  filled:", p["n"], p["b"] + 1, "to", q["a"] - 1)
                p["b"] = q["a"] - 1
                n += 1
    print(n, "holes filled")


def coast(data):
    """land further than about 40 km from the sea: a state's colour may only spread to the real coast in the strip outside it"""
    from shapely.geometry import Polygon, mapping
    from shapely.geometry.polygon import orient
    from shapely.ops import unary_union
    t = json.load(open(f"{data}/world.topo.json"))
    (sx, sy), (tx, ty) = t["transform"]["scale"], t["transform"]["translate"]
    arcs = []
    for a in t["arcs"]:
        x = y = 0
        o = []
        for dx, dy in a:
            x += dx; y += dy
            o.append((x * sx + tx, y * sy + ty))
        arcs.append(o)
    ps = []
    for g in t["objects"]["world2"]["geometries"]:
        if g["properties"].get("part") == "ATA":
            continue
        for po in (g["arcs"] if g["type"] == "MultiPolygon" else [g["arcs"]] if g["type"] == "Polygon" else []):
            rings = []
            for ring in po:
                pts = []
                for i in ring:
                    a = arcs[i] if i >= 0 else arcs[~i][::-1]
                    pts += a if not pts else a[1:]
                rings.append(pts)
            if len(rings[0]) >= 4:
                ps.append(Polygon(rings[0], [r for r in rings[1:] if len(r) >= 4]).buffer(0))
    land = unary_union([p.buffer(.01) for p in ps])
    inner = land.buffer(-.42).simplify(.08)
    polys = [p for p in inner.geoms if p.area > .3]
    # clockwise outside rings, as d3 expects
    co = [[[[round(x, 2), round(y, 2)] for x, y in r.coords] for r in (orient(p, -1).exterior, *orient(p, -1).interiors)] for p in polys]
    json.dump({"type": "MultiPolygon", "coordinates": co}, open(f"{data}/coast.json", "w"), separators=(",", ":"))


def relief(src, data):
    from PIL import Image
    import numpy as np
    Image.MAX_IMAGE_PIXELS = None
    a = np.asarray(Image.open(src).convert("L").resize((3600, 1800), Image.LANCZOS)).astype(int)
    flat = int(np.bincount(a.ravel()).argmax())
    Image.fromarray(np.clip(128 + (a - flat) * 1.5, 0, 255).astype("uint8")).save(f"{data}/relief.webp", quality=65, method=6)


if __name__ == "__main__":
    {"prep": prep, "pack": pack, "relief": relief}[sys.argv[1]](*sys.argv[2:])
