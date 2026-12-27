"""v0.15.2: adds "sex" (men per 100 women) to data/people.json for the "Men and women" map. Run after build_people.py.
Source: World Bank, Population estimates and projections, SP.POP.TOTL.FE.ZS (CC BY 4.0), which takes its figures from the
UN World Population Prospects. 1960-2050; the other years stay empty.
Taiwan is not in the World Bank's data: TAIWAN below is typed in from the Ministry of the Interior's register, newest year only."""
import json, os, urllib.request
URL = "https://api.worldbank.org/v2/sources/40/country/all/series/SP.POP.TOTL.FE.ZS/time/all?format=json&per_page=10000&page="
TAIWAN = {2025: 96.7}   # end of September 2026: 11,409,469 men, 11,803,782 women (ris.gov.tw, Demographic Quarterly)
dst = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data", "people.json")
d = json.load(open(dst))
val, page, pages = {}, 1, 1
while page <= pages:
    j = json.load(urllib.request.urlopen(URL + str(page), timeout=120)); pages = j["pages"]; page += 1
    for x in j["source"]["data"]:
        k = {v["concept"]: v["id"] for v in x["variable"]}
        if x["value"]: val.setdefault(k["Country"], {})[int(k["Time"][2:])] = round((100 - x["value"]) / x["value"] * 100, 1)
val["TWN"] = TAIWAN
d["sex"] = {i: [val[i].get(y) for y in d["years"]] for i in d["pop"] if i in val}   # leaves out the World Bank's regions
json.dump(d, open(dst, "w"), separators=(",", ":"))
print(len(d["sex"]), "places", os.path.getsize(dst))
