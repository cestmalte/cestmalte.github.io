"""v0.18: the simple country maps (js/facts.js) -> data/facts.json  {country: {map: [value, year or note]}}

    python3 scripts/build_facts.py            uses the saved copies in data/input/facts/
    python3 scripts/build_facts.py --fetch    downloads them again first (needs the internet, about two minutes)

Sources, all of them free for commercial use with credit:
- World Bank, World Development Indicators (CC BY 4.0): WB below. Quarterly Public Sector Debt (CC BY 4.0): general government
  debt. International Comparison Program 2021 (CC BY 4.0): price level of restaurants and hotels, of alcoholic drinks.
- CEPII, BACI (Etalab Open Licence 2.0): goods traded between countries, worked out from UN Comtrade; --fetch-trade downloads it
- CIA World Factbook, last edition of early 2026 (public domain), from github.com/factbook/factbook.json (CC0)
- Wikipedia (CC BY-SA 4.0), December 2026: conscription, voting age -> typed in below
Left out on purpose: IMF (commercial use needs permission), WHO's own files, Numbeo, SIPRI (all restrict commercial use)."""
import collections, concurrent.futures, csv, html, io, json, pathlib, re, shutil, sys, tarfile, tempfile, time, urllib.request, zipfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
IN = ROOT / "data/input/facts"
ENT = json.loads((ROOT / "data/core/entities.json").read_text())
IDS = [e["id"] for e in ENT]
NAME = {e["id"]: e["name"] for e in ENT}
CORE = json.loads((ROOT / "data/core/countries.json").read_text())["countries"]
API = "https://api.worldbank.org/v2/"

# map -> indicator, decimals, oldest year that still counts
WB = {
    "unemp": ("SL.UEM.TOTL.ZS", 1, 2020), "women": ("SL.TLF.CACT.FE.ZS", 0, 2018), "farm": ("SL.AGR.EMPL.ZS", 1, 2018),
    "remit": ("BX.TRF.PWKR.DT.GD.ZS", 1, 2018), "forest": ("AG.LND.FRST.ZS", 1, 2018), "protected": ("ER.LND.PTLD.ZS", 1, 2018),
    "renew": ("EG.ELC.RNEW.ZS", 1, 2018), "nuclear": ("EG.ELC.NUCL.ZS", 1, 2018), "co2": ("EN.GHG.CO2.PC.CE.AR5", 2, 2018),
    "access": ("EG.ELC.ACCS.ZS", 1, 2018), "alcohol": ("SH.ALC.PCAP.LI", 1, 2018), "smoke": ("SH.PRV.SMOK", 1, 2018),
    "weight": ("SH.STA.OWAD.ZS", 0, 2018), "doctors": ("SH.MED.PHYS.ZS", 2, 2010), "roads": ("SH.STA.TRAF.P5", 1, 2015),
    "internet": ("IT.NET.USER.ZS", 0, 2015), "poverty": ("SI.POV.DDAY", 1, 2012), "child": ("SH.DYN.MORT", 1, 2018),
    "migrants": ("SM.POP.TOTL.ZS", 1, 2018), "wparl": ("SG.GEN.PARL.ZS", 0, 2018), "density": ("EN.POP.DNST", 1, 2018),
}
HELP = ["ST.INT.ARVL", "ST.INT.RCPT.CD", "SP.POP.TOTL", "NY.GDP.MKTP.CD", "NY.GNP.PCAP.CD", "SL.TLF.TOTL.IN", "GC.DOD.TOTL.GD.ZS",
        "PA.NUS.PRVT.PP", "PA.NUS.FCRF"]
DEBT = ["DP.DOD.DLD1.CR.GG.Z1", "DP.DOD.DLD1.CR.CG.Z1"]          # general government first, central government if there is nothing else
ICP = {"restaurants": "1111000", "alcohol": "1102100"}           # price level, world = 100


# ---- who buys the exports: BACI ----------------------------------------------------------------------------------------
BACI, TRADE_YEAR = "BACI_HS22_V202601", 2023   # 2024 still lacks the reports of the Emirates, and with them most African gold
EU = "AUT BEL BGR HRV CYP CZE DNK EST FIN FRA DEU GRC HUN IRL ITA LVA LTU LUX MLT NLD POL PRT ROU SVK SVN ESP SWE".split()

def fetch_trade():
    """Value of all goods from country to country in million US dollars (about 500 MB to download, 200 KB stay)"""
    with tempfile.TemporaryDirectory() as tmp:
        f = pathlib.Path(tmp) / "baci.zip"
        with urllib.request.urlopen(f"https://www.cepii.fr/DATA_DOWNLOAD/baci/data/{BACI}.zip", timeout=120) as r, f.open("wb") as to:
            shutil.copyfileobj(r, to)
        z = zipfile.ZipFile(f)
        find = lambda part: next(n for n in z.namelist() if part in n)
        rows = csv.DictReader(io.TextIOWrapper(z.open(find("country_codes")), "utf-8"))
        iso = {r["country_code"]: (r["country_iso3"].replace("S19", "TWN"), r["country_name"]) for r in rows}   # the UN files Taiwan under "Other Asia"
        sums = collections.Counter()
        with z.open(find(f"_Y{TRADE_YEAR}_")) as lines:   # t,i,j,k,v,q
            next(lines)
            for line in lines:
                _, i, j, _, v, _ = line.split(b",")
                sums[i, j] += float(v)
    out = collections.defaultdict(dict)
    for (i, j), v in sums.items():
        if v >= 500:   # thousand dollars
            out[iso[i.decode()][0]][iso[j.decode()][0]] = round(v / 1000, 1)
    names = {code: name for code, name in iso.values()}
    (IN / "trade.json").write_text(json.dumps({"year": TRADE_YEAR, "names": names, "exports": out}, separators=(",", ":"), ensure_ascii=False))

SHORT = {"USA": "USA", "ARE": "UAE", "GBR": "UK", "COD": "DR Congo", "KOR": "South Korea", "HKG": "Hong Kong", "RUS": "Russia", "TUR": "Turkey"}
def customer(i, trade):
    """[biggest buyer, year, %, share of the EU, biggest buyer if the EU counts as one country, its %]; for EU members the EU means the other 26"""
    to = {j: v for j, v in trade["exports"].get(i, {}).items() if j != i}
    if not to:
        return None
    name = lambda j: SHORT.get(j) or NAME.get(j) or trade["names"][j]
    total, eu = sum(to.values()), sum(v for j, v in to.items() if j in EU)
    pct = lambda v: round(v / total * 100)
    a = max(to, key=to.get)
    rest = max((j for j in to if j not in EU), key=to.get, default=None)
    b = ("EU", eu) if rest is None or eu >= to[rest] else (name(rest), to[rest])
    return [name(a), trade["year"], pct(to[a]), pct(eu), b[0], pct(b[1])]


# ---- download --------------------------------------------------------------------------------------------------------
def get(url):
    for attempt in range(4):
        try:
            d = json.load(urllib.request.urlopen(url, timeout=90))
            if len(d) == 1 and "message" in d[0]:   # the World Bank's way of saying no
                raise ValueError(f"{url}: {d[0]['message']}")
            return d
        except Exception as e:
            err = e
            time.sleep(2 * attempt)
    raise err

def wb(ind, source=None, dates="2000:2026"):
    out, page, pages = collections.defaultdict(dict), 1, 1
    src = f"&source={source}" if source else ""
    while page <= pages:
        head, rows = get(f"{API}country/all/indicator/{ind}?format=json{src}&per_page=20000&date={dates}&page={page}")
        pages, page = head["pages"], page + 1
        for r in rows or []:
            if r["value"] is not None and r["countryiso3code"] in IDS:
                out[r["countryiso3code"]][r["date"]] = r["value"]
    return out

def clean(s):
    return re.sub(r"\s+", " ", re.sub("<[^>]+>", "", html.unescape(s))).strip()

def fetch():
    IN.mkdir(parents=True, exist_ok=True)
    jobs = {i: (i,) for i in [v[0] for v in WB.values()] + HELP} | {i: (i, 20, "2021Q1:2026Q4") for i in DEBT}
    with concurrent.futures.ThreadPoolExecutor(6) as ex:
        done = dict(zip(jobs, ex.map(lambda a: wb(*a), jobs.values())))
    for i, s in done.items():   # the last eight years with a figure are enough
        done[i] = {c: dict(sorted(v.items())[-8:]) for c, v in sorted(s.items())}
    (IN / "worldbank.json").write_text(json.dumps(done, separators=(",", ":")))
    icp = {}
    for k, s in ICP.items():
        d = get(f"{API}sources/90/classification/PX.WL/country/all/series/{s}/time/all?format=json&per_page=2000")
        icp[k] = {c: r["value"] for r in d["source"]["data"] if r["value"] is not None
                  for c in [{v["concept"]: v["id"] for v in r["variable"]}["Country"]] if c in IDS}
    (IN / "icp2021.json").write_text(json.dumps(icp, separators=(",", ":")))
    raw = urllib.request.urlopen("https://codeload.github.com/factbook/factbook.json/tar.gz/refs/heads/master", timeout=120).read()
    iso, fb = {e["iso2"]: e["id"] for e in ENT if e.get("iso2")} | {"UK": "GBR"}, {}
    want = {"alc": ("People and Society", "Alcohol consumption per capita"), "debt": ("Economy", "Public debt"), "exports": ("Economy", "Exports - commodities"),
            "customers": ("Economy", "Exports - partners"), "unesco": ("Government", "National heritage"), "peak": ("Geography", "Elevation"),
            "mil": ("Military and Security", "Military expenditures"), "gov": ("Government", "Government type"), "unemp": ("Economy", "Unemployment rate")}
    with tarfile.open(fileobj=io.BytesIO(raw)) as t:
        for m in t:
            if not re.fullmatch(r"[^/]+/(?!meta|oceans|world)[^/]+/[a-z]{2}\.json", m.name):
                continue
            d = json.load(t.extractfile(m))
            dom = re.match(r"\.([a-z]{2})", clean(d.get("Communications", {}).get("Internet country code", {}).get("text", "")))
            i = "FRA" if m.name.endswith("/fr.json") else dom and iso.get(dom.group(1).upper())
            if not i or m.name.endswith("/gz.json"):   # Palestine: the West Bank page
                continue
            row = {}
            for k, (a, b) in want.items():
                x = d.get(a, {}).get(b, {})
                x = {"": x} if "text" in x else x
                v = {n: clean(y["text"]) for n, y in x.items() if isinstance(y, dict) and y.get("text")}
                if v:
                    row[k] = v
            fb[i] = row
    (IN / "factbook.json").write_text(json.dumps(dict(sorted(fb.items())), separators=(",", ":"), ensure_ascii=False))


# ---- typed in: Wikipedia, December 2026 ------------------------------------------------------------------------------
def groups(d):
    return {i: k for k, s in d.items() for i in s.split()}

# "Conscription" (Wikipedia) checked against the Factbook. some = by lot, by quota or hardly enforced
SERVICE = groups({
    "both": "ISR ERI NOR SWE DNK PRK",
    "men": "AGO ARE ARM AUT AZE BLR CHE COL CUB CYN CYP DZA EGY EST FIN GEO GRC HRV IRN JOR KAZ KGZ KHM KOR KWT LAO LVA LTU MAR MDA MMR MNG PRY QAT RUS SDN SGP TJK TKM TUN TUR TWN UKR UZB VNM",
    "some": "BEN BOL BRA CHL CIV COD CPV GIN GNB GNQ GTM LBY MEX MLI MOZ MRT NER SEN SLV SSD STP TCD THA TLS TZA VEN",
    "noarmy": "AND CRI DMA FSM GRD ISL KIR KNA LCA LIE MCO MHL MUS NRU PAN PLW SLB SMR TUV VAT VCT VUT WSM",
})
SERVICE |= {"KNA": "none", "VAT": "none"}   # both have a small volunteer force
# "Voting age": everything that isn't 18 (national elections)
VOTE = {i: a for a, s in {16: "ARG AUT BRA CUB ECU MLT NIC", 17: "CYP GRC IDN PRK TLS SDN", 20: "BHR CMR NRU TWN", 21: "KWT LBN OMN SGP SLB TON WSM"}.items() for i in s.split()}
NO_VOTE = "AFG ARE BRN SAU VAT".split()   # no national election for all citizens
COMPULSORY = "ARG AUS BEL BOL BRA CRI DOM ECU EGY GRC HND LIE LUX MEX NRU PER PRK PRY SGP THA URY".split()
# our own grouping of the Factbook's "Government type", brought up to December 2026
GOV = groups({
    "absolute": "ARE BRN OMN QAT SAU SWZ VAT", "strong": "BHR JOR KWT LIE MAR MCO TON",
    "crown": "AND ATG AUS BEL BHS BLZ BTN CAN DNK ESP GBR GRD JAM JPN KHM KNA LCA LSO LUX MYS NLD NOR NZL PNG SLB SWE THA TUV VCT",
    "party": "CHN CUB ERI LAO PRK VNM", "clergy": "AFG IRN", "junta": "BFA GNB HTI LBY MDG MLI MMR NER SDN SYR YEM",
    "semi": "COD CPV CYN FRA GEO LTU MNG PRT PSE ROU RUS STP TLS TWN UKR",
    "parl": "ALB ARM AUT BGD BGR BIH BRB BWA CHE CZE DEU DMA EST ETH FIN FJI FSM GRC GUY HRV HUN IND IRL IRQ ISL ISR ITA KIR LBN LVA MDA MHL MKD MLT MNE MUS NPL NRU PAK POL SGP SMR SOM SRB SVK SVN TGO TTO VUT WSM XKX ZAF",
    "pres": "AGO ARG AZE BDI BEN BLR BOL BRA CAF CHL CIV CMR COG COL COM CRI CYP DJI DOM DZA ECU EGY GAB GHA GIN GMB GNQ GTM HND IDN KAZ KEN KGZ KOR LBR LKA MDV MEX MOZ MRT MWI NAM NGA NIC PAN PER PHL PLW PRY RWA SEN SLE SLV SSD SUR SYC TCD TJK TKM TUN TUR TZA UGA URY USA UZB VEN ZMB ZWE",
})
# the World Bank's visitor numbers for these include people who came for a day only: the overnight guests of 2019 in millions (UN Tourism)
NIGHTS = {"AND": 3.09, "BHS": 1.807, "BGR": 7.775, "BRN": .333, "CAN": 22.145, "CHN": 65.725, "CZE": 14.651, "DNK": 14.725, "ESP": 83.5, "EST": 3.336,
          "FRA": 90.914, "GEO": 5.08, "GRC": 31.348, "HRV": 17.353, "HUN": 16.937, "ITA": 64.513, "LTU": 2.875, "LVA": 1.935, "MEX": 45.024, "MLT": 2.753,
          "POL": 21.2, "SWZ": .68, "USA": 79.4}
DAYTRIPS = "ATG BHR BLR BLZ BRB DMA GRD KGZ KNA KWT LCA ROU SMR SVK VCT".split()   # no overnight figure at hand: say so on the map
DRY = "AFG BGD BRN IRN KWT LBY MDV MRT PAK SAU SDN SOM YEM".split()               # beer is banned, or only for foreigners in hotels
# a cup or a glass in an ordinary café or bar in Germany, 2026 (euro): the anchor for all other countries
# the 25 places added in July 2026, after the Factbook's last edition
SITES_2026 = "FIN IRN BRA IND JPN FRA POL CHN LBN KAZ FRA PSE UZB MNG COM STP ITA TUN THA JOR SSD USA DNK ARE GRC".split()
CAPPUCCINO, BEER = 3.60, 4.60
# no estimate: official exchange rates far from the real ones, or oil income that never reaches the wages
NO_WAGE = "IRN LBN SYR SDN BDI ZWE GUY".split()
WAGE_SHARE, HOURS = .44, 2000   # average pay = 44% of national income per worker (middle value of the 51 countries with a wage on Wikipedia); hours a year

EXPORT = [("Oil, gas and coal", "petroleum|natural gas|coal|lignite|petroleum coke"), ("Gold and gems", "gold|diamond|jewelry|precious"),
          ("Metals and ores", "ore|copper|alumin|iron|nickel|cobalt|phosphate|zinc|steel|titan"), ("Clothes and textiles", "garment|footwear|fabric|textile|carpet|mattress"),
          ("Cars and vehicles", "^cars|vehicle|truck|aircraft|ships"), ("Electronics and machines", "integrated|computer|broadcast|machine|wire|medical instr|washing|video"),
          ("Medicine and chemicals", "medicine|vaccine|fertilizer|plastic|catalytic|chemical|scented"),
          ("Food, farming and wood", "fish|coffee|tea|cocoa|soy|sugar|banana|milk|corn|wheat|fruit|tobacco|nut|clove|olive|sheep|liquor|water|wood|grape|cotton|paper|seed|shellfish")]


# ---- build -----------------------------------------------------------------------------------------------------------
def main():
    if "--fetch" in sys.argv:
        fetch()
    if "--fetch-trade" in sys.argv:
        fetch_trade()
    trade = json.loads((IN / "trade.json").read_text())
    W, P, FB = (json.loads((IN / f).read_text()) for f in ("worldbank.json", "icp2021.json", "factbook.json"))
    out = {i: {} for i in IDS}
    last = lambda ind, i, skip=(): max(((y, v) for y, v in W[ind].get(i, {}).items() if y not in skip), default=(None, None))

    for key, (ind, dec, oldest) in WB.items():
        for i in IDS:
            y, v = last(ind, i)
            if y and int(y) >= oldest:
                out[i][key] = [round(v, dec) if dec else round(v), int(y)]

    for i in IDS:
        o, fb = out[i], FB.get(i, {})
        first = lambda k: next(iter(fb.get(k, {}).items()), ("", ""))
        # visitors per 100 inhabitants in the last year before the pandemic
        y, v = last("ST.INT.ARVL", i, ("2020", "2021"))
        if y and int(y) >= 2015 and y in W["SP.POP.TOTL"].get(i, {}) or i in NIGHTS:
            if i in NIGHTS:
                y, v = "2019", NIGHTS[i] * 1e6
            o["crowd"] = [round(v / POP(W, i, y) * 100, 1), int(y), round(v / 1e6, 2)] + ([1] if i in DAYTRIPS else [])
        y, v = last("ST.INT.RCPT.CD", i, ("2020", "2021"))
        if y and int(y) >= 2015 and W["NY.GDP.MKTP.CD"].get(i, {}).get(y):
            o["tourism"] = [round(v / W["NY.GDP.MKTP.CD"][i][y] * 100, 1), int(y)]
        # government debt: whole state, else central government, else the Factbook
        for ind in [*DEBT, "GC.DOD.TOTL.GD.ZS"]:
            y, v = max(((y, v) for y, v in W[ind].get(i, {}).items() if 1 < v < 500), default=(None, None))   # a few entries are in the wrong unit
            if y and int(y[:4]) >= 2020:
                o["debt"] = [round(v, 1), int(y[:4])]
                break
        else:
            m = re.match(r"([\d.]+)% of GDP \((\d{4})", first("debt")[1])
            if m and int(m[2]) >= 2016:
                o["debt"] = [float(m[1]), int(m[2])]
        if "unemp" not in o:
            m = re.match(r"([\d.]+)% \((\d{4})", first("unemp")[1])
            if m and int(m[2]) >= 2018:
                o["unemp"] = [float(m[1]), int(m[2])]
        m = re.match(r"([\d.]+)% of GDP \((\d{4})", first("mil")[1])
        if m and i != "UKR":   # the Factbook's figure for Ukraine is from before the war
            o["army"] = [float(m[1]), int(m[2])]
        # favourite drink: most pure alcohol per person
        a = {k: float(re.match(r"[\d.]+", v)[0]) for k, v in fb.get("alc", {}).items() if re.match(r"[\d.]+ ?lit", v)}
        if "total" in a:
            kinds = {k: a.get(n, 0) for k, n in (("beer", "beer"), ("wine", "wine"), ("spirits", "spirits"), ("other", "other alcohols"))}
            top = max(kinds, key=kinds.get)
            o["drink"] = ["dry" if a["total"] < .5 else top, 2019, round(kinds[top] / (sum(kinds.values()) or 1) * 100)]
        t = first("exports")[1]
        m = re.search(r"\((\d{4})", t)
        if t:
            goods = [g.strip() for g in re.sub(r"\s*\(\d{4}.*", "", t).split(",")]
            o["exports"] = [next((k for k, rx in EXPORT if re.search(rx, goods[0])), "Something else"), int(m[1]) if m else None, ", ".join(goods[:3])]
        t = first("customers")[1]
        m = re.match(r"([A-Z][^%\d]*?) ([\d.]+)%.*?\((\d{4})", t)
        if m:
            o["customer"] = customer(i, trade) or [{"United States": "USA"}.get(m[1], re.sub(r", The$", "", m[1])), int(m[3]), round(float(m[2]))]
        m = re.match(r"\d+", fb.get("unesco", {}).get("total World Heritage Sites", ""))
        o["unesco"] = [(int(m[0]) if m else 0) + SITES_2026.count(i), 2026]
        t = fb.get("peak", {}).get("highest point", "")
        m = re.search(r"([\d,]+) ?m(?:\b|note)|([\d,]{4,})\s*$", t)
        if m:
            name = re.sub(r"\s*\(.*", "", t[:m.start()]).strip(" ,;")
            o["peak"] = [int((m[1] or m[2]).replace(",", "")), None, name]
        o["service"], o["gov"] = [SERVICE.get(i, "none"), 2026], [GOV[i], 2026]
        o["vote"] = ["no", 2026] if i in NO_VOTE else [VOTE.get(i, 18), 2026] + ([1] if i in COMPULSORY else [])

    FIX(out)
    work(out, W, P)
    out = {i: v for i, v in out.items() if v}
    (ROOT / "data/facts.json").write_text(json.dumps(out, separators=(",", ":"), ensure_ascii=False))
    n = collections.Counter(k for v in out.values() for k in v)
    print(len(json.dumps(out)) // 1000, "KB;", ", ".join(f"{k} {c}" for k, c in n.items()))

def POP(W, i, y):
    s = W["SP.POP.TOTL"].get(i, {})
    return s.get(y) or CORE[i]["population"]

def FIX(out):
    """Slips in the Factbook, and places it doesn't list"""
    # totals there that don't match their own parts, count a site twice, or leave out shared or overseas sites (2026 additions included)
    for i, n in {"SAU": 8, "BRA": 26, "DEU": 55, "PRK": 3, "GBR": 35, "LAO": 4, "MOZ": 2}.items():
        out[i]["unesco"][0] = n
    # debt series that broke off or leave out most of it: Lesotho 32% -> 3%, Namibia 4.6%, the Philippines only a part (the rest say about 60%)
    for i in ("LSO", "NAM", "PHL"):
        out[i].pop("debt")
    # BACI puts Mexico first; the US statistics office itself has Canada at 353.2 of 2,019.5 billion dollars (Census Bureau, December 2023)
    out["USA"]["customer"][:3] = ["Canada", 2023, 17]
    # Belarus and Russia both stopped reporting in 2022, so BACI has no trade between them: two thirds of the exports go to Russia
    # (Austrian Economic Chambers, Minsk office, February 2026), about 5% to the EU (OSW Warsaw, August 2023). 1 = estimate
    out["BLR"]["customer"] = ["Russia", 2024, 67, 5, "Russia", 67, 1]
    out["BLR"]["exports"].append(1)                              # the list of goods lacks what goes to Russia
    # BACI misses half of Georgia's exports: figures of its statistics office (Geostat, external trade 2023)
    out["GEO"]["customer"] = ["Azerbaijan", 2023, 14, 12, "Azerbaijan", 14]
    out["ISR"]["peak"] = [1208, None, "Mount Meron"]             # the Factbook's peak is on the Golan Heights
    for i in ("PLW", "FSM", "MHL", "NRU", "TUV"):                # ship fuel or missing reports, not what people there cause
        out[i].pop("co2", None)
    out["DEU"]["nuclear"] = [0, 2024]                           # last three switched off in April 2023, the series ends that year
    out["CYN"]["peak"] = [1024, None, "Mount Selvili"]
    out["CYN"].pop("unesco")

def work(out, W, P):
    """Minutes of work for a cappuccino and half a litre of beer. Price: the German one, scaled with the price level of cafés and
    restaurants (for beer half of that, half alcohol) of 2021, moved on to today with the change of consumer prices and exchange rates."""
    def level(i):   # consumer prices against the US, 2021 -> newest year
        a, b = W["PA.NUS.PRVT.PP"].get(i, {}), W["PA.NUS.FCRF"].get(i, {})
        ys = sorted(set(a) & set(b))
        if i == "HRV" and ys:
            b = {**b, "2021": b["2021"] / 7.5345}   # kuna then, euro now
        return a[ys[-1]] / b[ys[-1]] / (a["2021"] / b["2021"]) if "2021" in ys and int(ys[-1]) > 2021 else None
    R, A, g = P["restaurants"], P["alcohol"], level("DEU")
    usd = 1 / CORE["USA"]["fx"]["rate"]
    for i in IDS:
        inc, lf, un = max(W["NY.GNP.PCAP.CD"].get(i, {}).items(), default=None), max(W["SL.TLF.TOTL.IN"].get(i, {}).items(), default=None), out[i].get("unemp")
        if i in NO_WAGE or i not in R or not inc or not lf or not un or int(inc[0]) < 2022:
            continue
        move = max(.6, min(1.6, (level(i) or g) / g))   # a broken official exchange rate must not run away with the price
        hour = inc[1] * POP(W, i, inc[0]) / (lf[1] * (1 - un[0] / 100)) * WAGE_SHARE / HOURS * usd
        cafe = R[i] / R["DEU"] * move
        price = CAPPUCCINO * cafe
        out[i]["coffee"] = [round(price / hour * 60, 1), None, round(price, 2)]
        if i in DRY:
            out[i]["beer"] = ["dry"]
        elif i in A:
            price = BEER * (cafe * A[i] / A["DEU"] * move) ** .5
            out[i]["beer"] = [round(price / hour * 60, 1), None, round(price, 2)]
    for i in DRY:
        out[i]["beer"] = ["dry"]

main()
