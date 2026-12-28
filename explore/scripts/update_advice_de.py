import json, re, html, urllib.request, concurrent.futures as cf
U = "https://www.auswaertiges-amt.de/opendata/travelwarning"
def get(u):
    return json.load(urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "travel-atlas-update/1.0"}), timeout=60))["response"]
L = get(U); ids = [k for k, v in L.items() if isinstance(v, dict)]
print(len(ids))
def one(i):
    try: return i, get(f"{U}/{i}")[i]
    except Exception as e: return i, repr(e)
with cf.ThreadPoolExecutor(4) as p: R = dict(p.map(one, ids))
print("KEYS", list(R["212208"]) if isinstance(R["212208"], dict) else R["212208"])
print("CUBA", R["212208"]["content"][:1500])
for i, v in R.items():
    if isinstance(v, str): print("FAIL", i, v); continue
    t = re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", "\u00b6", v["content"])))
    s = [x.strip() for x in re.split(r"\u00b6+", t) if "abgeraten" in x or "gewarnt" in x]
    if s: print("##", v["iso3CountryCode"], v["warning"], v["partialWarning"], v["lastModified"], "|", " || ".join(f"@{t.find(x)} {x[:230]}" for x in s[:4]))
