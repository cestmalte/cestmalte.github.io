"""Build data/risk.json: official travel advice of several governments on one 4-level scale.
  1 normal precautions · 2 increased caution, or avoid some areas · 3 avoid non-essential travel · 4 do not travel
Each value is [level, partial] (partial = 1 when the advice names regions that are worse).
Inputs (data/input/risk/, snapshots pulled in a browser, Dec 2026):
  us.txt  US State Dept TravelAdvisories API (public domain)          name:level
  ca.txt  Government of Canada travel advice JSON (OGL-Canada)        ISO2:state(0-3)[r]
  au.txt  Smartraveller destinations export (CC BY 4.0)               name:level
  uk.txt  GOV.UK content API alert_status (OGL v3)                    name:codes (a/b whole country, A/B parts)
  nl.txt  Nederland Wereldwijd open data (CC0)                        ISO3:colours named (r/o/y/g)
Germany (Auswärtiges Amt) comes from the shared map data (risk field) in the browser."""
import json, os, pathlib, unicodedata
ROOT = pathlib.Path(__file__).resolve().parents[1]
IN = ROOT / "data" / "input" / "risk"
ents = json.load(open(os.environ.get("MAP_DATA", str(ROOT.parents[1] / "map" / "data")) + "/entities.json"))
ids = {e["id"] for e in ents}
iso2 = {e["iso2"]: e["id"] for e in ents if e.get("iso2")}
def norm(s): return unicodedata.normalize("NFKD", s.replace("’", "'")).encode("ascii", "ignore").decode().lower().replace("’", "'").strip()
names = {norm(e["name"]): e["id"] for e in ents}
ALIAS = {"the bahamas": "BHS", "bahamas": "BHS", "democratic republic of the congo": "COD", "republic of congo": "COG", "congo": "COG",
  "federated states of micronesia": "FSM", "burma": "MMR", "myanmar (burma)": "MMR", "cote d'ivoire": "CIV", "the kyrgyz republic": "KGZ",
  "kyrgyz republic": "KGZ", "the gambia": "GMB", "naoero": "NRU", "usa": "USA", "united states of america": "USA", "brunei darussalam": "BRN",
  "czech republic": "CZE", "turkiye": "TUR", "cape verde": "CPV", "sao tome and principe": "STP", "st kitts and nevis": "KNA",
  "st lucia": "LCA", "st vincent and the grenadines": "VCT", "the west bank": "PSE", "gaza": "PSE", "macedonia": "MKD"}
def nid(n):
    k = norm(n)
    return ALIAS.get(k) or names.get(k)
def items(f):
    txt = "".join(l for l in open(IN / f) if not l.startswith("#")).strip()
    for it in txt.split(";"):
        if it.strip():
            k, v = it.rsplit(":", 1)
            yield k.strip(), v.strip()

out = {}
# Fixes where the summary code misses the country-wide level (checked by hand on the advice page)
OVERRIDES = {("uk", "UKR"): (3, 1)}  # FCDO: no travel to the east and south, all but essential travel to the rest
def put(src, i, lvl, partial=0):
    lvl, partial = OVERRIDES.get((src, i), (lvl, partial))
    if i in ids:
        cur = out.setdefault(src, {}).get(i)
        if not cur or lvl > cur[0]:
            out[src][i] = [lvl, partial]

for n, v in items("us.txt"):
    if (i := nid(n)): put("us", i, int(v))
for c, v in items("ca.txt"):
    if c in iso2: put("ca", iso2[c], int(v[0]) + 1, int(v.endswith("r")))
for n, v in items("au.txt"):
    if (i := nid(n)) and v.isdigit(): put("au", i, int(v))
for n, v in items("uk.txt"):
    if (i := nid(n)):
        put("uk", i, 4 if "a" in v else 3 if "b" in v else 2 if v else 1, int(bool(set(v) & set("AB"))))
nl_listed = {}
for c, v in items("nl.txt"):
    nl_listed[c] = v
for i in ids:
    v = nl_listed.get(i, "g")
    if len(v) == 1: lvl, part = {"g": 1, "y": 2, "o": 3, "r": 4}[v], 0
    elif set(v) <= set("ro"): lvl, part = 3, 1
    else: lvl, part = 2, 1
    put("nl", i, lvl, part)
# North Cyprus follows Cyprus where a government has no separate entry
for src in out:
    if "CYN" not in out[src] and "CYP" in out[src]: out[src]["CYN"] = out[src]["CYP"]
meta = {
  "us": {"name": "US State Department", "flag": "🇺🇸", "url": "https://travel.state.gov/content/travel/en/traveladvisories/traveladvisories.html", "licence": "public domain"},
  "uk": {"name": "UK Foreign Office (FCDO)", "flag": "🇬🇧", "url": "https://www.gov.uk/foreign-travel-advice", "licence": "OGL v3"},
  "ca": {"name": "Government of Canada", "flag": "🇨🇦", "url": "https://travel.gc.ca/travelling/advisories", "licence": "OGL-Canada"},
  "au": {"name": "Smartraveller (Australia)", "flag": "🇦🇺", "url": "https://www.smartraveller.gov.au/destinations", "licence": "CC BY 4.0"},
  "nl": {"name": "Netherlands Foreign Ministry", "flag": "🇳🇱", "url": "https://www.nederlandwereldwijd.nl/reisadvies", "licence": "CC0"},
  "asOf": "2026-12-14",
}
(ROOT / "data" / "risk.json").write_text(json.dumps({"meta": meta, "risk": out}, separators=(",", ":")) + "\n")
print({k: len(v) for k, v in out.items()})
missing = {k: sorted(ids - set(v)) for k, v in out.items()}
print({k: v for k, v in missing.items()})
