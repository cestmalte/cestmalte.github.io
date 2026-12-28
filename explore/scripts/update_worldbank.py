"""Income per person, population and "Life in the capital" from the World Bank (CC BY 4.0).

    python3 explore/scripts/update_worldbank.py

Writes gdp_pc_usd and population in data/core/countries.json, their lines over the years in data/core/history.json,
and gdpppp, capshare and capcity in data/v07.json. Prints what changes by more than 5%.
Capital: the World Bank's "population in the largest city" where the capital is the largest city; the others are in
data/input/capital-cities.txt; what is in neither keeps its old value (Natural Earth).
"""
import json, pathlib, urllib.request

ROOT = pathlib.Path(__file__).resolve().parents[1] / "data"
# the capital is not the largest city and data/input/capital-cities.txt has no better figure for the whole city: keep Natural Earth
KEEP = {"USA", "BRA", "NZL", "NGA", "MAR", "CHE", "BEN", "MMR", "ISR"}


def load(indicator):
    url = f"https://api.worldbank.org/v2/country/all/indicator/{indicator}?format=json&per_page=400&mrnev=1"
    with urllib.request.urlopen(url, timeout=60) as r:
        return {x["countryiso3code"]: (int(x["date"]), x["value"]) for x in json.load(r)[1] if x["value"] is not None}


def note(what, i, old, new):
    if not old or abs(new / old - 1) > .05:
        print(f"{what} {i}: {old} > {new}")


core, hist, v07 = (json.loads((ROOT / f).read_text()) for f in ("core/countries.json", "core/history.json", "v07.json"))
C, S = core["countries"], hist["series"]


def history(name, indicator):
    """The whole line since 2000: when a country revises its figures, it revises the earlier years too."""
    url = f"https://api.worldbank.org/v2/country/all/indicator/{indicator}?format=json&per_page=20000&date=2000:2100"
    with urllib.request.urlopen(url, timeout=60) as r:
        for x in json.load(r)[1]:
            if x["value"] is not None: fresh.setdefault((name, x["countryiso3code"]), {})[int(x["date"])] = round(x["value"])


fresh = {}
history("gdp_pc", "NY.GDP.PCAP.CD")
history("population", "SP.POP.TOTL")
for (name, i), points in fresh.items():
    if i in S[name] and len(points) >= len(S[name][i]):
        S[name][i] = [[y, points[y]] for y in sorted(points)]
for i, (year, x) in load("NY.GDP.PCAP.CD").items():
    if i in C and year >= 2024:
        x = round(x) if x >= 1000 else round(x, 2)
        note("GDP", i, C[i].get("gdp_pc_usd"), x)
        C[i]["gdp_pc_usd"] = x
for i, (year, x) in load("NY.GDP.PCAP.PP.CD").items():
    if i in v07 and v07[i].get("gdpppp_y", 0) <= year:
        note("GDP in local prices", i, v07[i].get("gdpppp"), round(x, 1))
        v07[i].update(gdpppp=round(x, 1), gdpppp_y=year)
for i, (year, x) in load("SP.POP.TOTL").items():
    if i in C and C[i].get("population") != x:
        print("population", i, C[i].get("population"), ">", int(x))
        C[i]["population"] = int(x)

city = {}
for line in (ROOT / "input/capital-cities.txt").read_text().splitlines():
    if line and line[0] != "#":
        i, n = line.split("|")
        city[i] = None if n == "-" else int(n)
for i, (_, n) in load("EN.URB.LCTY").items():
    if i not in KEEP: city.setdefault(i, n)
for i, v in v07.items():
    if "capshare" not in v: continue
    name = C[i].get("capital")
    if name and "," not in name or i in ("USA", "ZAF"):
        v["capcity"] = {"USA": "Washington, D.C.", "ZAF": "Pretoria"}.get(i, name)
    if i in city:
        if city[i] is None:
            del v["capshare"], v["capcity"]
            continue
        share = round(min(100, city[i] / C[i]["population"] * 100), 1)
        note("capital", i, v["capshare"], share)
        v["capshare"] = share

for f, d in ("core/countries.json", core), ("core/history.json", hist), ("v07.json", v07):
    (ROOT / f).write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")))
