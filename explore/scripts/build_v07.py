"""New v0.7 maps -> data/v07.json.

Sources:
  World Bank API (CC BY 4.0): NY.GDP.PCAP.PP.CD (GDP per person, PPP), VC.IHR.PSRC.P5 (homicides per 100k, UNODC)
     curl "https://api.worldbank.org/v2/country/all/indicator/<ID>?format=json&mrnev=1&per_page=400"
  Natural Earth populated places (public domain): capital city population (pop_max, metro estimate) -> capital share
  Hand-curated (our own research, marked as estimates in the app): ride apps, payment apps, tap water,
     visa unions, currency groups/pegs, where USD/EUR are accepted.
Usage: python build_v07.py <wb-dir> <ne_10m_populated_places_simple.geojson>"""
import json, sys, re, pathlib
ROOT = pathlib.Path(__file__).resolve().parents[1]
wb, ne = sys.argv[1], sys.argv[2]
ents = json.load(open(str(ROOT.parents[1] / "map" / "data" / "entities.json") if (ROOT.parents[1] / "map").exists() else "/home/user/map/data/entities.json"))
IDS = {e["id"] for e in ents}
cdata = json.load(open("/home/user/map/data/countries.json"))["countries"]
extra = json.load(open(ROOT / "data" / "extra.json"))["countries"]
out = {i: {} for i in IDS}

def wbload(ind, key):
    for r in json.load(open(f"{wb}/{ind}.json"))[1]:
        i = r["countryiso3code"]
        if i in IDS and r["value"] is not None:
            out[i][key] = round(r["value"], 1); out[i][key + "_y"] = int(r["date"])
wbload("NY.GDP.PCAP.PP.CD", "gdpppp")
wbload("VC.IHR.PSRC.P5", "homicide")
# Kosovo uses XKX at the World Bank
for k in ("gdpppp", "homicide"):
    pass

# capital share of population
caps = [f["properties"] for f in json.load(open(ne))["features"] if f["properties"]["featurecla"].startswith("Admin-0 capital")]
for i in IDS:
    c = cdata.get(i, {}); pop = c.get("population"); cap = (c.get("capital") or "").lower()
    cand = [p for p in caps if p["adm0_a3"] == i or (i == "XKX" and p["adm0_a3"] == "KOS")]
    if not cand or not pop: continue
    best = next((p for p in cand if p["name"].lower() == cap or p["nameascii"].lower() == cap), max(cand, key=lambda p: p["pop_max"]))
    share = best["pop_max"] / pop
    if share <= 1: out[i]["capshare"] = round(share * 100, 1); out[i]["capcity"] = re.sub(r"\s+", " ", best["name"])

# ---- ride apps: first app named in the hand-written guides, plus wider coverage ---------------
APPS = ["Grab", "Gojek", "Uber", "Bolt", "DiDi", "Careem", "Yandex Go", "Yango", "inDrive", "Ola", "Kakao T", "Cabify", "Pathao",
        "PickMe", "Maxim", "Lyft", "FreeNow", "GO", "Gozem", "Little", "Yassir", "Heetch", "Tada", "LINE TAXI", "Snapp", "Tap30", "Pickme"]
RIDE_EXTRA = {  # main app where no guide exists yet (our research)
  "EST": "Bolt", "LVA": "Bolt", "LTU": "Bolt", "FIN": "Bolt", "NOR": "Uber", "ISL": None, "SVK": "Bolt", "SVN": "Uber", "ROU": "Bolt", "BGR": "Bolt",
  "SRB": "CarGo", "MNE": None, "BIH": None, "ALB": "Bolt", "MKD": None, "MLT": "Bolt", "CYP": "Bolt", "LUX": "Uber", "UKR": "Uklon", "BLR": "Yandex Go",
  "KAZ": "Yandex Go", "UZB": "Yandex Go", "KGZ": "Yandex Go", "ARM": "Yandex Go", "AZE": "Bolt", "MDA": "Yandex Go", "IRN": "Snapp",
  "PAK": "inDrive", "BGD": "Pathao", "OMN": "Careem", "KWT": "Careem", "BHR": "Careem", "LBN": "Bolt", "IRQ": "Careem",
  "NGA": "Bolt", "GHA": "Bolt", "UGA": "SafeBoda", "TZA": "Bolt", "RWA": "Yego", "ETH": "Ride", "DZA": "Yassir", "CMR": "Gozem", "SEN": "Heetch",
  "CIV": "Yango", "BEN": "Gozem", "TGO": "Gozem", "NAM": "Uber", "BWA": None, "ZMB": "Yango", "MOZ": "Yango", "MUS": None,
  "CHL": "Uber", "ECU": "inDrive", "BOL": "inDrive", "URY": "Uber", "PRY": "Bolt", "PAN": "Uber", "CRI": "Uber", "GTM": "Uber",
  "SLV": "Uber", "HND": "inDrive", "NIC": None, "JAM": None, "CUB": None, "VEN": "Ridery", "BLZ": None, "TTO": "Uber",
}
def ride_of(i):
    t = (extra.get(i) or {}).get("ride")
    if t:
        for a in sorted(APPS, key=len, reverse=True):
            pos = t.find(a)
        firsts = sorted([(t.find(a), a) for a in APPS if re.search(r"\b" + re.escape(a) + r"\b", t)])
        if firsts: return firsts[0][1], t
    if i in RIDE_EXTRA: return RIDE_EXTRA[i], None
    return None, None
for i in IDS:
    a, t = ride_of(i)
    if a or i in RIDE_EXTRA: out[i]["ride"] = a or "none"

# ---- payment apps: main QR / mobile system and whether visitors can use it ----------------------
# yes = visitors can sign up or pay with foreign apps/cards; partly = some foreign wallets work; no = locals only
PAY = {
  "THA": ("PromptPay", "partly"), "VNM": ("VietQR", "partly"), "MYS": ("DuitNow", "partly"), "IDN": ("QRIS", "partly"), "SGP": ("PayNow / SGQR", "partly"),
  "PHL": ("GCash / QR Ph", "partly"), "KHM": ("KHQR (Bakong)", "partly"), "LAO": ("LaoQR", "partly"), "MMR": ("KBZPay", "no"), "CHN": ("Alipay / WeChat Pay", "yes"),
  "IND": ("UPI", "partly"), "NPL": ("Fonepay", "partly"), "LKA": ("LANKAQR", "partly"), "BGD": ("bKash", "no"), "PAK": ("Raast / JazzCash", "no"),
  "KOR": ("Kakao Pay / Naver Pay", "partly"), "JPN": ("PayPay", "partly"), "TWN": ("LINE Pay / JKOPAY", "partly"), "MNG": ("QPay", "no"),
  "BRA": ("Pix", "partly"), "PER": ("Yape / Plin", "no"), "ARG": ("Mercado Pago", "partly"), "COL": ("Nequi / Bre-B", "no"), "MEX": ("CoDi / cards", "no"),
  "KEN": ("M-Pesa", "yes"), "TZA": ("M-Pesa", "partly"), "UGA": ("MTN MoMo", "partly"), "RWA": ("MTN MoMo", "partly"), "GHA": ("MTN MoMo", "partly"),
  "NGA": ("Bank transfer / OPay", "no"), "ETH": ("telebirr", "no"), "EGY": ("InstaPay", "no"), "MAR": ("cards / cash", "no"),
  "TUR": ("cards (Troy) / FAST", "no"), "ARE": ("cards / Apple Pay", "yes"), "SAU": ("mada / Apple Pay", "yes"), "QAT": ("cards / Apple Pay", "yes"),
  "RUS": ("SBP / Mir", "no"), "KAZ": ("Kaspi QR", "no"), "UZB": ("Click / Payme", "no"), "GEO": ("cards", "yes"),
}
CARD_COUNTRIES = "AUT BEL CHE CZE DEU DNK ESP EST FIN FRA GBR GRC HRV HUN IRL ISL ITA LIE LTU LUX LVA MLT NLD NOR POL PRT SVK SVN SWE CYP USA CAN AUS NZL ISR".split()
for i, (n, v) in PAY.items():
    if i in IDS: out[i]["pay"] = n; out[i]["pay_v"] = v
for i in CARD_COUNTRIES:
    if i in IDS and "pay" not in out[i]: out[i]["pay"] = "Cards and phone wallets"; out[i]["pay_v"] = "cards"

# ---- tap water ------------------------------------------------------------------------------
SAFE = ("AUT BEL CHE CZE DEU DNK ESP EST FIN FRA GBR HRV HUN IRL ISL ITA LIE LTU LUX LVA MCO NLD NOR POL PRT SVK SVN SWE SMR AND VAT "
        "USA CAN AUS NZL JPN KOR SGP ISR GRC MLT CYP").split()
MOSTLY = ("BGR ROU SRB MNE BIH MKD XKX BLR GEO ARM ARE QAT KWT BHR SAU OMN BRN CHL URY ARG CRI ZAF NAM BWA MUS SYC "
          "ALB TUR MYS TWN").split()
for i in IDS:
    if not cdata.get(i): continue
    out[i]["water"] = "safe" if i in SAFE else "mostly" if i in MOSTLY else "no"

# ---- visa unions ------------------------------------------------------------------------------
SCHENGEN = "AUT BEL BGR CHE CZE DEU DNK ESP EST FIN FRA GRC HRV HUN ISL ITA LIE LTU LUX LVA MLT NLD NOR POL PRT ROU SVK SVN SWE".split()
UNION = {**{i: "schengen" for i in SCHENGEN}, **{i: "schengen-open" for i in "AND MCO SMR VAT".split()},
         **{i: "ca4" for i in "GTM SLV HND NIC".split()}, **{i: "cta" for i in "GBR IRL".split()},
         **{i: "eatv" for i in "KEN UGA RWA".split()}, **{i: "kaza" for i in "ZMB ZWE".split()},
         **{i: "union-state" for i in "RUS BLR".split()}}
for i, u in UNION.items():
    if i in IDS: out[i]["union"] = u

# ---- currencies: shared and pegged ----------------------------------------------------------------
EURO = "AUT BEL BGR CYP DEU ESP EST FIN FRA GRC HRV IRL ITA LTU LUX LVA MLT NLD PRT SVK SVN".split()
EURO_OTHER = "AND MCO SMR VAT MNE XKX".split()            # use the euro without being in the euro area
USD_USE = "USA ECU SLV PAN TLS FSM MHL PLW ZWE".split()   # Zimbabwe: USD dominant next to ZiG
CFA = "BEN BFA CIV GNB MLI NER SEN TGO CMR CAF TCD COG GNQ GAB".split()
EUR_PEG = "DNK BIH CPV COM STP".split()                       # DKK (ERM II), BAM, CVE, KMF, STN
USD_PEG = "SAU ARE OMN BHR QAT JOR BHS BRB BLZ DJI ERI TKM ATG DMA GRD KNA LCA VCT IRQ".split()   # IRQ: 1,500 dinars per dollar since 7 Oct 2026
AUD_USE = "KIR NRU TUV".split()
INR_PEG = "NPL BTN".split(); ZAR_PEG = "LSO SWZ NAM".split(); SGD_PEG = ["BRN"]; OTHER_USE = "LIE PSE CYN".split()   # Swiss franc, shekel, lira (texts in js/v07maps.js)
# v0.22.2, checked December 2026 against the IMF's table of April 2026 (Annual Report 2026, appendix II.9) and the central banks.
BASKET = "KWT MAR FJI LBY WSM TON VUT SLB BWA".split()        # officially tied to a mix of currencies or the SDR. Not SGP: a managed float
# "stabilized arrangement" at the IMF and within 2% of its usual rate through 2026 (fawazahmed0 rates, weekly). Changes often: recheck yearly.
# Left out: ARM DZA ROU SLE TJK (moved more than 2%), BOL (gave up its peg in June 2026).
STEADY = "KHM MDV AZE GUY TTO HTI LBN MNG MWI NIC GIN MMR MOZ SDN BGD JAM MRT MKD SRB".split()   # MKD, SRB to the euro, the others to the dollar
for g, ids in [("euro", EURO), ("euro-other", EURO_OTHER), ("usd", USD_USE), ("cfa", CFA), ("eur-peg", EUR_PEG), ("usd-peg", USD_PEG),
               ("aud", AUD_USE), ("inr-peg", INR_PEG), ("zar-peg", ZAR_PEG), ("sgd-peg", SGD_PEG), ("other", OTHER_USE), ("basket", BASKET), ("steady", STEADY)]:
    for i in ids:
        if i in IDS: out[i]["cur"] = g
for i in IDS:
    if cdata.get(i) and "cur" not in out[i]: out[i]["cur"] = "own"

# ---- where US dollars / euros are widely accepted though not official ------------------------------
USD_OK = "KHM LAO MMR VNM? LBR HTI NIC CRI BLZ GTM HND DOM JAM BHS BRB TTO LCA VCT GRD ATG KNA DMA PER ARG URY BOL VEN CUB? MDV SYC TZA KEN? EGY JOR LBN IRQ SYR YEM AFG".split()
EUR_OK = "ALB BIH MKD SRB MAR TUN CHE CZE HUN POL ROU DNK SWE? TUR? CPV GMB SEN? TZA? EGY?".split()
for lst, k in [(USD_OK, "usd_ok"), (EUR_OK, "eur_ok")]:
    for i in lst:
        sure = not i.endswith("?"); i = i.rstrip("?")
        if i in IDS: out[i][k] = "widely" if sure else "tourist areas"

# ---- friendliness re-rated on the full 1-5 scale (Malte, 2026-12-16: use levels 1 and 2 too) ----------
# Our estimate of how warmly locals treat foreign visitors (expat surveys such as "friendliness of locals",
# traveller reports). Not safety, not service quality. Countries not listed keep their earlier score.
F1 = "PRK TKM ERI KWT GNQ AFG".split()
F2 = ("AUT CHE DEU DNK FIN NOR SWE LIE LUX MCO AND CZE SVK HUN EST LVA LTU RUS SOM SSD CAF COD DJI PNG BLR "
      "SAU QAT BHR TCD MRT LBY").split()
F3 = ("BEL FRA NLD GBR ISL ISR CHN KOR JPN SGP KAZ AZE BGR POL SVN MDA DZA EGY MAR GAB CMR COG BDI GIN GNB "
      "ARE CYN MLT SMR VAT HTI VEN NRU").split()
for lv, ids in [(1, F1), (2, F2), (3, F3)]:
    for i in ids:
        if i in IDS: out[i]["friendly"] = lv
for i in IDS:
    f = cdata.get(i, {}).get("friendly")
    if f and "friendly" not in out[i]: out[i]["friendly"] = f
out = {k: v for k, v in out.items() if v}
json.dump(out, open(ROOT / "data" / "v07.json", "w"), separators=(",", ":"), ensure_ascii=False)
print(len(out), "countries; ride", sum("ride" in v for v in out.values()), "pay", sum("pay" in v for v in out.values()),
      "cap", sum("capshare" in v for v in out.values()), "ppp", sum("gdpppp" in v for v in out.values()), "hom", sum("homicide" in v for v in out.values()))
