"""Refresh explore2/data/fx.json: euro exchange rates for every currency used on the map.
Source: fawazahmed0/exchange-api (CC0), daily. Run by .github/workflows/explore2-fx.yml every 3 days.
Usage: python update_fx.py [path-to-eur.json]   (without an argument it downloads the latest file)"""
import json, sys, urllib.request, pathlib

ROOT = pathlib.Path(__file__).resolve().parents[1]
URLS = ["https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/eur.min.json",
        "https://latest.currency-api.pages.dev/v1/currencies/eur.min.json"]

def load():
    if len(sys.argv) > 1:
        return json.load(open(sys.argv[1]))
    for u in URLS:
        try:
            with urllib.request.urlopen(u, timeout=30) as r:
                return json.load(r)
        except Exception as e:  # try the mirror
            print("failed", u, e)
    sys.exit("no source reachable")

src = load()
codes = set(json.load(open(ROOT / "data" / "currencies.json")))
rates = {k.upper(): round(v, 6 if v < 10 else 4) for k, v in src["eur"].items() if k.upper() in codes}
PEG = {"KID": "AUD", "TVD": "AUD", "FOK": "DKK", "GGP": "GBP", "JEP": "GBP", "IMP": "GBP"}
for k, base in PEG.items():
    if k in codes and k not in rates and base in rates:
        rates[k] = rates[base]
missing = sorted(codes - set(rates))
out = {"date": src["date"], "base": "EUR", "source": "fawazahmed0/exchange-api (CC0)", "rates": dict(sorted(rates.items()))}
(ROOT / "data" / "fx.json").write_text(json.dumps(out, separators=(",", ":")) + "\n")
print(src["date"], len(rates), "rates; missing:", missing)
