"""v0.9 data: 10-year average GDP growth and LGBTQ+ public attitudes.

Inputs (data/input/):
  wb-gdp-growth-2016-2025.json   World Bank API, NY.GDP.MKTP.KD.ZG (CC BY 4.0), pulled 2026-12-17
  ssm-polls-wikipedia-2026-12.txt  latest poll per country on support for same-sex marriage, from Wikipedia
                                   "Public opinion of same-sex marriage" (CC BY-SA; poll results are facts, pollster named)
Countries without a poll get a Travel Atlas estimate (EST below), marked as such on the map and card.
Usage: python scripts/build_v09.py /map/data/entities.json  -> data/v09.json"""
import json, math, sys
ent = json.load(open(sys.argv[1]))
ids = {e["id"] for e in ent}
byname = {e["name"].lower(): e["id"] for e in ent}
ALIAS = {"czechia": "CZE", "turkey": "TUR", "russia": "RUS", "south korea": "KOR", "vietnam": "VNM", "taiwan": "TWN",
         "united states": "USA", "united kingdom": "GBR", "bahamas": "BHS", "moldova": "MDA", "bolivia": "BOL",
         "venezuela": "VEN", "north macedonia": "MKD", "kosovo": "XKX"}
out = {i: {} for i in ids}

# ---- growth: compound average of the yearly real GDP growth, 2016-2025 (at least 8 of the 10 years)
rows = json.load(open("data/input/wb-gdp-growth-2016-2025.json"))[1]
WB = {"XKX": "XKX"}
series = {}
for r in rows:
    i = r["countryiso3code"]
    if i in ids and r["value"] is not None and 2016 <= int(r["date"]) <= 2025:
        series.setdefault(i, {})[int(r["date"])] = r["value"]
for i, s in series.items():
    if len(s) < 8: continue
    g = math.prod(1 + v / 100 for v in s.values()) ** (1 / len(s)) - 1
    out[i]["growth10"] = round(g * 100, 2)
    out[i]["growth10_y"] = f"{min(s)}–{max(s)}"

# ---- LGBTQ+ attitudes: % supporting same-sex marriage
for ln in open("data/input/ssm-polls-wikipedia-2026-12.txt", encoding="utf-8"):
    n, p, src, y = ln.strip().split("|")
    i = byname.get(n.lower()) or ALIAS.get(n.lower())
    out[i].update(att=int(p), att_src=src, att_y=int(y))
# Travel Atlas estimates (rough % support) where no national poll exists: from laws, neighbours with polls,
# Pew 2019 acceptance figures (Lebanon 13%, Tunisia 9%) and region. North Korea and Vatican City left blank.
EST = {
    # Middle East, North Africa, Central/South Asia
    "AFG": 1, "PAK": 2, "BGD": 2, "IRN": 5, "IRQ": 3, "SYR": 3, "JOR": 3, "LBN": 8, "PSE": 2, "SAU": 2, "YEM": 1,
    "OMN": 3, "ARE": 5, "QAT": 3, "BHR": 4, "KWT": 3, "EGY": 2, "LBY": 2, "TUN": 5, "DZA": 3, "MAR": 4, "MRT": 1, "SDN": 2,
    "AZE": 5, "TKM": 2, "UZB": 3, "TJK": 2, "KGZ": 4, "MDV": 2, "BRN": 2,
    # Sub-Saharan Africa
    "SOM": 1, "DJI": 2, "ERI": 3, "ETH": 3, "SSD": 3, "TCD": 2, "NER": 2, "MLI": 2, "BFA": 3, "SEN": 2, "GMB": 3, "GIN": 3,
    "GNB": 5, "SLE": 4, "LBR": 4, "CIV": 8, "GHA": 3, "TGO": 5, "BEN": 6, "CMR": 3, "CAF": 5, "GAB": 8, "GNQ": 6, "COG": 6,
    "COD": 5, "AGO": 10, "ZMB": 4, "ZWE": 5, "MWI": 4, "TZA": 3, "UGA": 3, "RWA": 8, "BDI": 3, "COM": 2,
    "MOZ": 22, "BWA": 15, "NAM": 16, "LSO": 10, "SWZ": 8, "MDG": 10, "MUS": 20, "SYC": 20, "CPV": 30, "STP": 15,
    # Asia, Oceania, Americas, Europe
    "LAO": 45, "MMR": 20, "MNG": 25, "NPL": 35, "BTN": 25, "TLS": 12, "FJI": 10, "PNG": 5, "SLB": 6, "VUT": 6, "WSM": 5,
    "TON": 5, "KIR": 6, "TUV": 6, "NRU": 6, "FSM": 8, "MHL": 8, "PLW": 15, "SLV": 12, "BRB": 15,
    "MCO": 55, "SMR": 50, "CYN": 20,
}
for i, p in EST.items():
    if "att" not in out[i]: out[i].update(att=p, att_est=1)
out = {i: v for i, v in out.items() if v}
json.dump(out, open("data/v09.json", "w"), separators=(",", ":"), ensure_ascii=False)
print(len(out), "countries;", sum("growth10" in v for v in out.values()), "growth;",
      sum("att" in v and "att_est" not in v for v in out.values()), "polled;", sum("att_est" in v for v in out.values()), "estimated;",
      "no attitude:", sorted(i for i in ids if "att" not in out.get(i, {})))
