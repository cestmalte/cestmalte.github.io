"""Build v0.6/data/extra.json from the hand-made inputs in explore2/data/input and scripts/*_data.py.
Run: python3 v0.6/scripts/build_extra.py  (needs the map repo's data/entities.json next door or via MAP_DATA)"""
import json, os, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from guides_data import G
from entry_forms import F

ROOT = pathlib.Path(__file__).resolve().parents[1]
INP = ROOT / "data" / "input"
ents = json.load(open(os.environ.get("MAP_DATA", str(ROOT.parents[1] / "map" / "data")) + "/entities.json"))
ids = {e["id"] for e in ents}
by_name = {e["name"].lower(): e["id"] for e in ents}
ALIAS = {"cape verde": "CPV", "republic of congo": "COG", "democratic republic of congo": "COD", "ivory coast": "CIV",
         "sao tome and principe": "STP", "the bahamas": "BHS", "united states of america": "USA", "east timor": "TLS", "czech republic": "CZE"}
out = {}
def put(i, k, v):
    assert i in ids, i
    out.setdefault(i, {})[k] = v

for line in open(INP / "emergency.txt"):
    n, pol, amb, fire, note = (line.rstrip("\n").split("|") + [""] * 5)[:5]
    i = ALIAS.get(n.lower()) or by_name[n.lower()]
    put(i, "sos", {k: v for k, v in {"police": pol, "ambulance": amb, "fire": fire, "note": note}.items() if v})

# country calling codes: ITU E.164, taken from libphonenumber; the Caribbean ones with their area code
for line in open(INP / "calling-codes.txt"):
    i, code = line.strip().split("|")
    put(i, "call", code)

for line in list(open(INP / "dual-citizenship.csv"))[1:]:
    i, rule, note = line.rstrip("\n").split("|")
    put(i, "dual", {"rule": rule, "note": note})

for i, kw in G.items():
    for k, v in kw.items():
        put(i, k, v)
for i, forms in F.items():
    if forms:
        put(i, "forms", [{"kind": k, "name": n, "url": u, "days": d, "note": t} for k, n, u, d, t in forms])

LATAM = "ARG BOL BRA CHL COL CRI CUB DOM ECU SLV GTM HND MEX NIC PAN PRY PER URY VEN".split()
meta = {
    "dual_ok": {"ESP": LATAM + ["PRT", "AND", "PHL", "GNQ", "FRA"]},
    "sources": {
        "sos": "Wikipedia, List of emergency telephone numbers (CC BY-SA 4.0)",
        "dual": "Wikipedia, Multiple citizenship (CC BY-SA 4.0), simplified",
        "guides": "Travel Atlas guides, written from public sources, December 2026",
        "forms": "Official government websites, December 2026",
    },
}
(ROOT / "data" / "extra.json").write_text(json.dumps({"meta": meta, "countries": out}, ensure_ascii=False, separators=(",", ":")) + "\n")
print(len(out), "countries,", (ROOT / "data" / "extra.json").stat().st_size, "bytes")
