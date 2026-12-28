"""v0.10: the app keeps its own copy of the core data that used to load from /map/ (cestmalte/map),
so a change made there for the old map can't break the public app.

Run from the website repo root with a clone of cestmalte/map next to it:
    python3 v0.10/scripts/copy_core_data.py ../map
Non-commercial fields (Global Peace Index, Equaldex, EF English, IQAir) are left out, so the
files the app publishes contain only data whose licence allows commercial reuse.
"""
import json, shutil, sys
from pathlib import Path

src = Path(sys.argv[1] if len(sys.argv) > 1 else "../map")
dst = Path(__file__).resolve().parent.parent

DROP = {"en_pct", "en_l1", "en_native", "gpi", "gpi_rank", "english", "english_score", "english_official",
        "lgbt", "lgbt_legal", "lgbt_opinion", "lgbt_borrowed", "pm25",
        "visa_de", "visa_pl", "visa_de_sub", "visa_pl_sub"}

c = json.loads((src / "data/countries.json").read_text())
for row in c["countries"].values():
    for f in DROP:
        row.pop(f, None)
# corrections (v0.9 review): Palestine pays mostly in Israeli shekels, not Egyptian pounds
pse, isr = c["countries"]["PSE"], c["countries"]["ISR"]
pse["currencies"] = sorted(pse["currencies"], key=lambda x: x["code"] != "ILS")
pse["fx"] = dict(isr["fx"])
if pse.get("budget_eur") is not None:
    pse["budget_local"] = {"amount": round(pse["budget_eur"] * isr["fx"]["rate"]), "code": "ILS"}

# v0.19.2: Micronesia pays in US dollars; in Zimbabwe the dollar comes first, then the ZiG (the list was in alphabetical order)
c["countries"]["FSM"]["currencies"] = [{"code": "USD", "name": "United States dollar", "symbol": "$"}]
zwe = c["countries"]["ZWE"]
zwe["currencies"] = [{"code": "USD", "name": "United States dollar", "symbol": "$"}, {"code": "ZWG", "name": "Zimbabwe Gold", "symbol": "ZiG"}]

c["countries"]["MNG"]["capital"] = "Ulaanbaatar"
# v0.19.6: the largest religion, where the map and its own pie chart disagreed, each checked against a second source.
# Ivory Coast: census 2021 (42.5% Muslim, 39.8% Christian). Sweden: church registers (about 60% members of a church in 2021).
# Cuba, Eritrea and Nigeria have no census on it and the sources disagree, so they stay as they were, with a note on the card.
for cid, name, pct in [("CIV", "Islam", 46), ("SWE", "Christianity", 61)]:
    c["countries"][cid]["religion"], c["countries"][cid]["religion_pct"] = name, pct
PIE = "The pie shows Pew Research's estimate for 2020. "
c["countries"]["CUB"]["religion_note"] = PIE + "There is no official count: in a 2015 poll 44% said they were not religious, while the Catholic Church counts 60% as Catholic."
c["countries"]["ERI"]["religion_note"] = PIE + "There is no reliable count: other estimates say about half and half, or 63% Christian."
c["countries"]["NGA"]["religion_note"] = PIE + "The last published census with religion is from 1963. Surveys of adults often find more Christians; Pew also counts children and finds more Muslims."

# Malte, 2026-12-28: Estonia follows its own census (2021, people from 15; stat.ee) for the colour and the pie: Pew counts 53% Christians there
est = c["countries"]["EST"]
est["religion"], est["religion_pct"] = "Unaffiliated", 58
est["religion_mix"] = [["Unaffiliated", 58], ["Christianity", 27], ["No answer", 13], ["Other / folk", 1.5], ["Islam", 0.5]]
est["religion_note"] = "Estonia's 2021 census, people aged 15 and over. Pew Research, our source for other countries, estimates 53% Christian and 44% without religion."

for s in c["meta"]["sources"]:
    if s["topic"] == "visa": s["asOf"] = json.loads((dst / "data/core/visa-all.json").read_text())["asOf"]
    if s["topic"] == "indices":
        s["source"] = ("CIA World Factbook 2024 median age; UNDP HDR 2026 (HDI 2025); World Bank Gini; "
                       "TI CPI 2025; V-Dem Liberal Democracy Index v16 (2025, CC BY-SA 4.0)")
(dst / "data/core/countries.json").write_text(json.dumps(c, ensure_ascii=False, separators=(",", ":")))

# Since v0.19.2 the copies here are newer than cestmalte/map: visa-all.json comes from build_visa.py, history.json from
# update_worldbank.py. Run update_worldbank.py after this script, because it also corrects countries.json.
for name in ["entities.json", "demonyms.json", "wonders.json"]:
    shutil.copy(src / "data" / name, dst / "data/core" / name)
for name in ["d3.min.js", "topojson-client.min.js"]:
    shutil.copy(src / "vendor" / name, dst / "vendor" / name)
print("copied core data and vendor files into", dst)
