"""v0.14: data/people.json for the "People over time" maps (population, median age, life expectancy, children per woman).
Source: UN World Population Prospects 2024 (CC BY 3.0 IGO), medium variant, from
https://github.com/datasets/world-population-prospects (data/population-indicators.csv, includes the UN's Togo correction).
1950-2025 every year, 2030-2100 every fifth year (the page fills in between). Usage: build_people.py population-indicators.csv"""
import csv, json, os, sys
YEARS = list(range(1950, 2026)) + list(range(2030, 2101, 5))
F = {"pop": "population", "age": "median_age", "life": "life_expectancy", "fert": "fertility_rate"}
def pop(v):   # four digits are plenty for a map
    v = round(float(v)); n = len(str(v)) - 4
    return round(v, -n) if n > 0 else v
R = {"pop": pop, "age": lambda v: round(float(v), 1), "life": lambda v: round(float(v), 1), "fert": lambda v: round(float(v), 2)}
out = {k: {} for k in F}
for r in csv.DictReader(open(sys.argv[1], encoding="utf-8")):
    i = r["iso3"] or ("WLD" if r["location"] == "World" else None)
    if not i or int(r["year"]) not in YEARS: continue
    for k, col in F.items(): out[k].setdefault(i, []).append(R[k](r[col]) if r[col] else None)
assert all(len(s) == len(YEARS) for d in out.values() for s in d.values())
dst = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data", "people.json")
json.dump({"years": YEARS, "now": 2024, **out}, open(dst, "w"), separators=(",", ":"))
print(len(out["pop"]), "places", os.path.getsize(dst))
