"""Plug types, voltage and frequency per country, from Wikipedia "Mains electricity by country" (CC BY-SA 4.0).
Replaces the list copied from the IEC's World Plugs pages, whose reuse terms are unclear. Changes data/core/countries.json.

    curl -A "atlas-data/1.0" "https://en.wikipedia.org/w/index.php?title=Mains_electricity_by_country&action=raw" -o plugs.txt
    python3 scripts/build_plugs.py plugs.txt

plug_fit_de (do German plugs fit?) comes from the types, corrected by what sockets look like on the ground: values that were
corrected by hand before stay (they have a plug_note or are "mostly"), FIT below adds a few."""
import json, pathlib, re, sys

DATA = pathlib.Path(__file__).resolve().parent.parent / "data/core"
doc = json.loads((DATA / "countries.json").read_text())
C = doc["countries"]
IDS = {e["name"].lower(): e["id"] for e in json.loads((DATA / "entities.json").read_text())}
IDS |= {"congo, democratic republic of the": "COD", "congo, republic of the": "COG", "united states": "USA", "china": "CHN",
        "united kingdom": "GBR", "czech republic": "CZE", "turkey": "TUR", "ivory coast": "CIV", "côte d'ivoire": "CIV",
        "the bahamas": "BHS", "the gambia": "GMB", "east timor": "TLS", "timor-leste": "TLS", "cape verde": "CPV", "ireland": "IRL",
        "federated states of micronesia": "FSM", "são tomé and príncipe": "STP", "swaziland": "SWZ"}
EURO_OK = set("CEFHJKLNO")   # sockets that take a Europlug
KEEP = {"VAT", "CYN"}        # not in the article, typed in by hand
TYPES = {"GBR": ["G"]}       # D and M are only left in very old or special installations
FIT = {"ISR": "hit", "RWA": "hit", "SOM": "hit", "DOM": "adapter", "PRY": "mostly"}   # our estimate


def fit(types):
    t = set(types)
    return "yes" if t <= EURO_OK else "adapter" if "G" in t or not t & EURO_OK else "hit"


text = re.sub(r"<!--.*?-->|<ref[^>]*/>|<ref.*?</ref>", "", pathlib.Path(sys.argv[1]).read_text(), flags=re.S)
text = re.sub(r"\{\{(?:sfn|efn)[^{}]*(?:\{\{[^{}]*\}\}[^{}]*)*\}\}", "", text).replace("&nbsp;", " ")
found = {}
for row in text.split("\n|-"):
    cells = [x.strip() for x in re.split(r"\n\|", "\n" + row.strip())]
    k = next((n for n, x in enumerate(cells) if "{{flag" in x), None)
    if k is None or len(cells) < k + 5:
        continue
    i = IDS.get(re.search(r"\{\{flag\w*\|([^}|]+)", cells[k])[1].strip().lower())
    types = sorted(set(re.findall(r"\b[A-O]\b", re.sub(r"NEMA [\w-]+", "", cells[k + 1]))))
    volt, freq = re.search(r"\d{3}", cells[k + 3]), re.search(r"\b[56]0\b", cells[k + 4])
    if i and types and volt and freq:
        found[i] = [TYPES.get(i, types), int(volt[0]), int(freq[0])]

missing = set(C) - set(found) - KEEP
if missing:
    sys.exit(f"not found in the article: {sorted(missing)}")
for i, (types, volt, freq) in found.items():
    c = C[i]
    by_hand = "plug_note" in c or c.get("plug_fit_de") == "mostly"
    old = [c.get("plugs"), c.get("voltage"), c.get("frequency"), c.get("plug_fit_de")]
    c["plugs"], c["voltage"], c["frequency"] = types, volt, freq
    c["plug_fit_de"] = FIT.get(i) or (c["plug_fit_de"] if by_hand else fit(types))
    new = [types, volt, freq, c["plug_fit_de"]]
    if old != new:
        print(i, old, "->", new)
for s in doc["meta"]["sources"]:
    if s["topic"] == "practical":
        s["source"], s["asOf"] = "Plugs: Wikipedia, Mains electricity by country (CC BY-SA 4.0); driving side: restcountries (MPL 2.0)", "2026-12-28"
(DATA / "countries.json").write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")))
