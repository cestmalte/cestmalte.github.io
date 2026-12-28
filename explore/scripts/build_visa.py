"""Visa rules for every passport, from Wikipedia's "Visa requirements for <X> citizens" articles (CC BY-SA 4.0).

    python3 explore/scripts/build_visa.py fetch [folder]    # a few minutes; can be repeated, it only loads what is missing
    python3 explore/scripts/build_visa.py build [folder]    # shows every change, then writes data/core/visa-all.json

The Python version of visa_wikipedia_scraper.js in cestmalte/map, which had to run in a browser. Same rules:
number = visa-free days, "F" visa free (no limit given), "T" eTA, "A" visa on arrival, "E" e-visa, "V" visa required,
"N" no admission, "H" own country, null = not listed. Where a cell offers several ways in, the easiest one wins.
An article that lost a lot of its table (vandalism, a half-finished edit) keeps the old values.
"""
import datetime, html, json, pathlib, re, sys, time, urllib.error, urllib.parse, urllib.request

OUT = pathlib.Path(__file__).resolve().parents[1] / "data/core/visa-all.json"
TITLE = {
    "AFG": "Afghan", "AGO": "Angolan", "ALB": "Albanian", "AND": "Andorran", "ARE": "Emirati", "ARG": "Argentine", "ARM": "Armenian",
    "ATG": "Antigua and Barbuda", "AUS": "Australian", "AUT": "Austrian", "AZE": "Azerbaijani", "BDI": "Burundian", "BEL": "Belgian",
    "BEN": "Beninese", "BFA": "Burkinabe", "BGD": "Bangladeshi", "BGR": "Bulgarian", "BHR": "Bahraini", "BHS": "Bahamian",
    "BIH": "Bosnia and Herzegovina", "BLR": "Belarusian", "BLZ": "Belizean", "BOL": "Bolivian", "BRA": "Brazilian", "BRB": "Barbadian",
    "BRN": "Bruneian", "BTN": "Bhutanese", "BWA": "Botswana", "CAF": "Central African", "CAN": "Canadian", "CHE": "Swiss", "CHL": "Chilean",
    "CHN": "Chinese", "CIV": "Ivorian", "CMR": "Cameroonian", "COD": "Democratic Republic of the Congo", "COG": "Republic of the Congo",
    "COL": "Colombian", "COM": "Comorian", "CPV": "Cape Verdean", "CRI": "Costa Rican", "CUB": "Cuban", "CYN": "Northern Cypriot", "CYP": "Cypriot",
    "CZE": "Czech", "DEU": "German", "DJI": "Djiboutian", "DMA": "Dominica", "DNK": "Danish", "DOM": "Dominican Republic", "DZA": "Algerian",
    "ECU": "Ecuadorian", "EGY": "Egyptian", "ERI": "Eritrean", "ESP": "Spanish", "EST": "Estonian", "ETH": "Ethiopian", "FIN": "Finnish",
    "FJI": "Fijian", "FRA": "French", "FSM": "Micronesian", "GAB": "Gabonese", "GBR": "British", "GEO": "Georgian", "GHA": "Ghanaian",
    "GIN": "Guinean", "GMB": "Gambian", "GNB": "Guinea-Bissauan", "GNQ": "Equatorial Guinean", "GRC": "Greek", "GRD": "Grenadian",
    "GTM": "Guatemalan", "GUY": "Guyanese", "HKG": "Chinese citizens of Hong Kong", "HND": "Honduran", "HRV": "Croatian", "HTI": "Haitian",
    "HUN": "Hungarian", "IDN": "Indonesian", "IND": "Indian", "IRL": "Irish", "IRN": "Iranian", "IRQ": "Iraqi", "ISL": "Icelandic", "ISR": "Israeli",
    "ITA": "Italian", "JAM": "Jamaican", "JOR": "Jordanian", "JPN": "Japanese", "KAZ": "Kazakhstani", "KEN": "Kenyan", "KGZ": "Kyrgyzstani",
    "KHM": "Cambodian", "KIR": "Kiribati", "KNA": "Saint Kitts and Nevis", "KOR": "South Korean", "KWT": "Kuwaiti", "LAO": "Laotian",
    "LBN": "Lebanese", "LBR": "Liberian", "LBY": "Libyan", "LCA": "Saint Lucian", "LIE": "Liechtenstein", "LKA": "Sri Lankan", "LSO": "Lesotho",
    "LTU": "Lithuanian", "LUX": "Luxembourgish", "LVA": "Latvian", "MAC": "Chinese citizens of Macau", "MAR": "Moroccan", "MCO": "Monégasque",
    "MDA": "Moldovan", "MDG": "Malagasy", "MDV": "Maldivian", "MEX": "Mexican", "MHL": "Marshall Islands", "MKD": "citizens of North Macedonia",
    "MLI": "Malian", "MLT": "Maltese", "MMR": "Myanmar", "MNE": "Montenegrin", "MNG": "Mongolian", "MOZ": "Mozambican", "MRT": "Mauritanian",
    "MUS": "Mauritian", "MWI": "Malawian", "MYS": "Malaysian", "NAM": "Namibian", "NER": "Nigerien", "NGA": "Nigerian", "NIC": "Nicaraguan",
    "NLD": "Dutch", "NOR": "Norwegian", "NPL": "Nepalese", "NRU": "Nauruan", "NZL": "New Zealand", "OMN": "Omani", "PAK": "Pakistani",
    "PAN": "Panamanian", "PER": "Peruvian", "PHL": "Philippine", "PLW": "Palauan", "PNG": "Papua New Guinean", "POL": "Polish",
    "PRK": "North Korean", "PRT": "Portuguese", "PRY": "Paraguayan", "PSE": "Palestinian", "QAT": "Qatari", "ROU": "Romanian", "RUS": "Russian",
    "RWA": "Rwandan", "SAU": "Saudi", "SDN": "Sudanese", "SEN": "Senegalese", "SGP": "Singapore", "SLB": "Solomon Islands", "SLE": "Sierra Leonean",
    "SLV": "Salvadoran", "SMR": "Sammarinese", "SOM": "Somali", "SRB": "Serbian", "SSD": "South Sudanese", "STP": "Santomean", "SUR": "Surinamese",
    "SVK": "Slovak", "SVN": "Slovenian", "SWE": "Swedish", "SWZ": "Swazi", "SYC": "Seychellois", "SYR": "Syrian", "TCD": "Chadian",
    "TGO": "Togolese", "THA": "Thai", "TJK": "Tajikistani", "TKM": "Turkmenistani", "TLS": "East Timorese", "TON": "Tongan",
    "TTO": "Trinidad and Tobago", "TUN": "Tunisian", "TUR": "Turkish", "TUV": "Tuvaluan", "TWN": "Taiwanese", "TZA": "Tanzanian", "UGA": "Ugandan",
    "UKR": "Ukrainian", "URY": "Uruguayan", "USA": "United States", "UZB": "Uzbekistan", "VAT": "Vatican", "VCT": "Saint Vincent and the Grenadines",
    "VEN": "Venezuelan", "VNM": "Vietnamese", "VUT": "Vanuatu", "WSM": "Samoan", "XKX": "Kosovar", "YEM": "Yemeni", "ZAF": "South African",
    "ZMB": "Zambian", "ZWE": "Zimbabwean",
}
NAMES = {
    "Afghanistan": "AFG", "Angola": "AGO", "Albania": "ALB", "Andorra": "AND", "United Arab Emirates": "ARE", "Argentina": "ARG", "Armenia": "ARM",
    "Antigua and Barbuda": "ATG", "Australia": "AUS", "Austria": "AUT", "Azerbaijan": "AZE", "Burundi": "BDI", "Belgium": "BEL", "Benin": "BEN",
    "Burkina Faso": "BFA", "Bangladesh": "BGD", "Bulgaria": "BGR", "Bahrain": "BHR", "Bahamas": "BHS", "Bosnia and Herzegovina": "BIH",
    "Belarus": "BLR", "Belize": "BLZ", "Bolivia": "BOL", "Brazil": "BRA", "Barbados": "BRB", "Brunei": "BRN", "Bhutan": "BTN", "Botswana": "BWA",
    "Central African Republic": "CAF", "Canada": "CAN", "Switzerland": "CHE", "Chile": "CHL", "China": "CHN", "Côte d'Ivoire": "CIV",
    "Cameroon": "CMR", "DR Congo": "COD", "Republic of the Congo": "COG", "Colombia": "COL", "Comoros": "COM", "Cabo Verde": "CPV",
    "Costa Rica": "CRI", "Cuba": "CUB", "Northern Cyprus": "CYN", "Cyprus": "CYP", "Czechia": "CZE", "Germany": "DEU", "Djibouti": "DJI",
    "Dominica": "DMA", "Denmark": "DNK", "Dominican Republic": "DOM", "Algeria": "DZA", "Ecuador": "ECU", "Egypt": "EGY", "Eritrea": "ERI",
    "Spain": "ESP", "Estonia": "EST", "Ethiopia": "ETH", "Finland": "FIN", "Fiji": "FJI", "France": "FRA", "Micronesia": "FSM", "Gabon": "GAB",
    "United Kingdom": "GBR", "Georgia": "GEO", "Ghana": "GHA", "Guinea": "GIN", "Gambia": "GMB", "Guinea-Bissau": "GNB", "Equatorial Guinea": "GNQ",
    "Greece": "GRC", "Grenada": "GRD", "Guatemala": "GTM", "Guyana": "GUY", "Honduras": "HND", "Croatia": "HRV", "Haiti": "HTI", "Hungary": "HUN",
    "Indonesia": "IDN", "India": "IND", "Ireland": "IRL", "Iran": "IRN", "Iraq": "IRQ", "Iceland": "ISL", "Israel": "ISR", "Italy": "ITA",
    "Jamaica": "JAM", "Jordan": "JOR", "Japan": "JPN", "Kazakhstan": "KAZ", "Kenya": "KEN", "Kyrgyzstan": "KGZ", "Cambodia": "KHM",
    "Kiribati": "KIR", "Saint Kitts and Nevis": "KNA", "South Korea": "KOR", "Kuwait": "KWT", "Laos": "LAO", "Lebanon": "LBN", "Liberia": "LBR",
    "Libya": "LBY", "Saint Lucia": "LCA", "Liechtenstein": "LIE", "Sri Lanka": "LKA", "Lesotho": "LSO", "Lithuania": "LTU", "Luxembourg": "LUX",
    "Latvia": "LVA", "Morocco": "MAR", "Monaco": "MCO", "Moldova": "MDA", "Madagascar": "MDG", "Maldives": "MDV", "Mexico": "MEX",
    "Marshall Islands": "MHL", "North Macedonia": "MKD", "Mali": "MLI", "Malta": "MLT", "Myanmar": "MMR", "Montenegro": "MNE", "Mongolia": "MNG",
    "Mozambique": "MOZ", "Mauritania": "MRT", "Mauritius": "MUS", "Malawi": "MWI", "Malaysia": "MYS", "Namibia": "NAM", "Niger": "NER",
    "Nigeria": "NGA", "Nicaragua": "NIC", "Netherlands": "NLD", "Norway": "NOR", "Nepal": "NPL", "Nauru": "NRU", "New Zealand": "NZL", "Oman": "OMN",
    "Pakistan": "PAK", "Panama": "PAN", "Peru": "PER", "Philippines": "PHL", "Palau": "PLW", "Papua New Guinea": "PNG", "Poland": "POL",
    "North Korea": "PRK", "Portugal": "PRT", "Paraguay": "PRY", "Palestine": "PSE", "Qatar": "QAT", "Romania": "ROU", "Russia": "RUS",
    "Rwanda": "RWA", "Saudi Arabia": "SAU", "Sudan": "SDN", "Senegal": "SEN", "Singapore": "SGP", "Solomon Islands": "SLB", "Sierra Leone": "SLE",
    "El Salvador": "SLV", "San Marino": "SMR", "Somalia": "SOM", "Serbia": "SRB", "South Sudan": "SSD", "São Tomé and Príncipe": "STP",
    "Suriname": "SUR", "Slovakia": "SVK", "Slovenia": "SVN", "Sweden": "SWE", "Eswatini": "SWZ", "Seychelles": "SYC", "Syria": "SYR", "Chad": "TCD",
    "Togo": "TGO", "Thailand": "THA", "Tajikistan": "TJK", "Turkmenistan": "TKM", "Timor-Leste": "TLS", "Tonga": "TON", "Trinidad and Tobago": "TTO",
    "Tunisia": "TUN", "Turkey": "TUR", "Tuvalu": "TUV", "Taiwan": "TWN", "Tanzania": "TZA", "Uganda": "UGA", "Ukraine": "UKR", "Uruguay": "URY",
    "United States": "USA", "Uzbekistan": "UZB", "Vatican City": "VAT", "Saint Vincent and the Grenadines": "VCT", "Venezuela": "VEN",
    "Vietnam": "VNM", "Vanuatu": "VUT", "Samoa": "WSM", "Kosovo": "XKX", "Yemen": "YEM", "South Africa": "ZAF", "Zambia": "ZMB", "Zimbabwe": "ZWE",
    "The Bahamas": "BHS", "Cape Verde": "CPV", "Democratic Republic of the Congo": "COD", "Czech Republic": "CZE", "The Gambia": "GMB",
    "Federated States of Micronesia": "FSM", "Vatican": "VAT", "Turkish Republic of Northern Cyprus": "CYN", "North Cyprus": "CYN",
    "Australia and territories": "AUS", "United Kingdom and Crown dependencies": "GBR", "United States and territories": "USA",
    "France and territories": "FRA", "New Zealand and territories": "NZL", "Denmark and territories": "DNK", "China and territories": "CHN",
    "Ireland (Republic of)": "IRL", "China (People's Republic of)": "CHN", "Mainland China": "CHN", "Taiwan (Republic of China)": "TWN",
    "Palestinian Territory": "PSE", "Palestinian territories": "PSE", "State of Palestine": "PSE", "East Timor": "TLS", "Ivory Coast": "CIV",
    "Hong Kong": "HKG", "Macao": "MAC", "Macau": "MAC", "Swaziland": "SWZ", "Türkiye": "TUR", "Burma": "MMR",
}
EXTRA = {"XKX", "TWN", "PSE", "CYN", "HKG", "MAC"}   # often missing in the main table
EU = "AUT BEL BGR HRV CYP CZE DNK EST FIN FRA DEU GRC HUN IRL ITA LVA LTU LUX MLT NLD POL PRT ROU SVK SVN ESP SWE".split()


def title(pp):
    return "Visa requirements for " + (TITLE[pp] if "citizens" in TITLE[pp] else TITLE[pp] + " citizens")


def fetch(folder):
    """The wikitext of all articles, 20 in one request: Wikipedia refuses many single page requests from shared addresses."""
    want = {title(pp): pp for pp in TITLE if not (folder / f"{pp}.txt").exists()}
    names = list(want)
    for i in range(0, len(names), 20):
        url = "https://en.wikipedia.org/w/api.php?" + urllib.parse.urlencode(
            {"action": "query", "prop": "revisions", "rvprop": "content", "rvslots": "main", "redirects": 1,
             "format": "json", "formatversion": 2, "titles": "|".join(names[i:i + 20])})
        for attempt in range(15):
            try:
                with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "travel-map-data/1.0"}), timeout=60) as r:
                    answer = json.load(r)["query"]
                break
            except urllib.error.HTTPError as e:   # mostly "too many requests", with the seconds to wait
                time.sleep(int(e.headers.get("retry-after") or 2) + 1 + attempt)
        else:
            print("no answer for", names[i:i + 20])
            continue
        asked = {}
        for m in answer.get("normalized", []) + answer.get("redirects", []):
            asked[m["to"]] = asked.get(m["from"], m["from"])
        for page in answer["pages"]:
            name = asked.get(page["title"], page["title"])
            if "revisions" in page:
                (folder / f"{want[name]}.txt").write_text(page["revisions"][0]["slots"]["main"]["content"])
            else:
                print("no article:", name)
        time.sleep(1)
    print(len(list(folder.glob("*.txt"))), "of", len(TITLE), "articles")


def plain(text):
    """Wikitext as the reader sees it: templates such as {{yes|Visa not required}} and {{sort|90|90 days}} become their text."""
    def template(m):
        name, *args = m[1].split("|")
        name = name.strip().lower()
        shown = re.search(r"\|\s*name\s*=\s*([^|]+)", m[1])
        if name.startswith("flag") and shown: return shown[1].strip()
        args = [a.strip() for a in args if not re.match(r"\s*[\w-]+\s*=", a)]
        if name in ("sort", "sts", "nts", "ntsh", "hs", "abbr"):
            return "" if name in ("ntsh", "hs") else args[0] if name == "abbr" and args else args[-1] if args else ""
        if name in ("flag", "flagu", "flagcountry", "flag+link", "nowrap", "small", "black", "yes", "yes2", "no", "no2", "yes-no",
                    "optional", "free", "depends", "partial", "usually", "sometimes", "rarely", "na", "n/a", "unknown", "maybe", "any", "some",
                    "nobold", "dunno", "included", "okay", "good", "bad", "needs", "terminated", "coming soon", "eliminated", "operational"):
            return args[0] if args else ""
        return ""
    text = re.sub(r"<!--.*?-->", "", text, flags=re.S)
    text = re.sub(r"<ref[^>]*/>|<ref.*?</ref>", "", text, flags=re.S | re.I)
    before = None
    while before != text:
        before = text
        text = re.sub(r"\[\[(?:[^\[\]|]*\|)?([^\[\]|]*)\]\]", r"\1", text)
        text = re.sub(r"\{\{([^{}]*)\}\}", template, text)
    text = re.sub(r"\[https?://\S+ ?([^\]]*)\]", r"\1", text)
    return html.unescape(re.sub(r"<[^>]+>|''+", " ", text))


def tables_of(text):
    """Every wikitable as rows of cell texts."""
    out = []
    for t in re.findall(r"^[ :]*\{\|(.*?)^[ ]*\|\}", plain(text), re.S | re.M):
        if "wikitable" not in t.split("\n", 1)[0]:
            continue
        rows = []
        for r in re.split(r"^[ ]*\|-.*$", "\n" + t.split("\n", 1)[-1], flags=re.M):
            cells = [c for c in re.split(r"^[ ]*[|!](?!\+)|\|\||!!", r, flags=re.M)[1:]]
            rows.append([re.sub(r"\s+", " ", re.sub(r"^[^|\n]*\|", "", c)).strip() for c in cells])
        out.append([r for r in rows if r])
    return out


def category(text):
    s = re.sub(r"\[citation needed ?\]", "", text.lower()).strip()
    has = lambda p: re.search(p, s)
    if has(r"visa waiver program"): return "T"
    if has(r"mainland travel permit for taiwan"): return "V"
    if has(r"travel banned|travel prohibited|admission refused|travel illegal|issuance suspended|travel restricted|admission restrict"): return "N"
    if has(r"visa not required|freedom of movement|visa free|id card valid|id card is enough|indefinite|home return permit|visitor'?’?s? permit|easy visitor permit|entry permit on arrival|^permit on arrival") \
            and not has(r"^visa required ?visa not required\(exceptional"): return "F"
    if has(r"\beta\b|eta-il|eta uk|electronic travel auth|electronical travel|evisitor|\besta\b|nzeta|k-eta|electronic border system|electronic authori|\bease\b|pre-enrolment|^ave$"): return "T"
    if has(r"visa on arrival|\bevoa\b|e-voa"): return "A"
    if has(r"evisa|e-visa|online visa|electronic visa|electronic entry visa|tourist card|e600|online entry permit"): return "E"
    if has(r"visa required|vesa required|invitation required|special permit|permission required|special entry permit|restricted visa|affidavit|visa restricted|visa restrictions|particular visit regime|travel certificate"): return "V"
    return None


# Checked by hand on 2026-12-28 against a second source, where the articles were wrong or a foreign ministry disagrees.
# (passport, destination): value. Look at them again at every refresh.
CHECKED = {
    ("SVK", "BLR"): 30,    # mfa.gov.by: 30 days, until 31 Dec 2027
    ("CAN", "SYR"): "V",   # travel.gc.ca: no visa at the border
    ("KNA", "TUR"): "V",   # mfa.gov.tr: visa required
    ("KNA", "NIC"): "V",   # category C since Feb 2026: approval from Managua first
    ("JPN", "PNG"): "A",   # Japan's embassy in Port Moresby, July 2026
    ("UKR", "CHN"): "V",   # not on the list of China's immigration office
    ("MUS", "POL"): 90,    # Schengen: 90 days
    ("AUS", "MUS"): 90,    # no source found for 120 days
}


def days(text):
    m = re.search(r"(\d+)\s*(day|week|month|year)", text.lower())
    return int(m[1]) * {"day": 1, "week": 7, "month": 30, "year": 365}[m[2]] if m else None


def read(text, dest):
    tables = tables_of(text)
    cell = lambda r, i: r[i] if len(r) > i else ""
    found = {}
    for t in tables:
        if not t or not re.search(r"(Visa|Entry) requirement", " ".join(t[0]), re.I):
            continue
        for r in t[1:]:
            i = NAMES.get(cell(r, 0))
            if i and i not in found and len(r) >= 2:
                found[i] = (cell(r, 1), cell(r, 2))
    for t in tables:
        for r in t:
            i = NAMES.get(re.sub(r"^(China|People's Republic of China|Cyprus|Israel)\s*[-–]?\s*", "", cell(r, 0)))
            if i in EXTRA and i not in found and len(r) >= 2 and category(cell(r, 1)):
                found[i] = (cell(r, 1), cell(r, 2))
    out = []
    for d in dest:
        c = category(found[d][0]) if d in found else None
        out.append((days(found[d][1]) or "F") if c == "F" else c)
    return out


def build(folder):
    old = json.loads(OUT.read_text())
    dest, new = old["dest"], {}
    ix = {d: i for i, d in enumerate(dest)}
    changes = 0
    for pp, before in old["p"].items():
        f = folder / f"{pp}.txt"
        row = read(f.read_text(), dest) if f.exists() else None
        if row:
            if isinstance(row[ix["VAT"]], int): row[ix["VAT"]] = "F"     # no border controls: whoever may enter Italy may visit
            if row[ix["THA"]] == 60: row[ix["THA"]] = 30                 # 60 days ended on 15 Sep 2026; not every article has caught up
            if pp in EU + ["TUR"] and row[ix["CYN"]] is None: row[ix["CYN"]] = 90
            if pp in ix: row[ix[pp]] = "H"
            for (who, d), value in CHECKED.items():
                if who == pp: row[ix[d]] = value
        known = lambda r: sum(x is not None for x in r)
        if not row or known(row) < known(before) * .93:
            print(f"{pp}: kept the old values ({known(row) if row else 'no article'} of {known(before)} cells found)")
            new[pp] = before
            continue
        row = [b if a is None else a for a, b in zip(row, before)]       # a row missing today stays as it was
        diff = [f"{d} {b}>{a}" for d, a, b in zip(dest, row, before) if a != b]
        changes += len(diff)
        if diff: print(f"{pp}: " + ", ".join(diff))
        new[pp] = row
    print(changes, "changes")
    old.update(asOf=datetime.date.today().isoformat(), p=new)
    OUT.write_text(json.dumps(old, separators=(",", ":")))


if __name__ == "__main__":
    where = pathlib.Path(sys.argv[2] if len(sys.argv) > 2 else "/tmp/visa-articles")
    where.mkdir(parents=True, exist_ok=True)
    {"fetch": fetch, "build": build}[sys.argv[1]](where)
