"""Build data/politics.json: political leaning of the party that leads each government.
Party and leaning from Wikidata (CC0; head of government -> party -> 'political alignment'), queried Dec 2026,
plus our own classification where Wikidata has no alignment, is out of date, or the country has no ruling party
(absolute monarchies, military rule, theocracy, non-partisan systems). OWN marks those rows.
Scale: far-left, left, centre-left, centre, centre-right, right, far-right, none."""
import json, pathlib, os
ROOT = pathlib.Path(__file__).resolve().parents[1]
FIRST = {"far-left": "far-left", "left-wing": "left", "centre-left": "centre-left", "centrism": "centre", "big tent": "centre",
         "centre-right": "centre-right", "right-wing": "right", "right-wing extremism": "far-right"}
OWN = {  # id: (party shown, leaning)
 "MMR": ("Military-led government", "none"), "AFG": ("Taliban (Islamic Emirate)", "none"), "FRA": ("Renaissance", "centre"),
 "TWN": ("Democratic Progressive Party", "centre-left"), "KAZ": ("Amanat", "centre"), "KEN": ("United Democratic Alliance", "centre-right"),
 "NPL": ("Rastriya Swatantra Party", "centre"), "BIH": ("HDZ BiH (coalition)", "centre-right"), "PHL": ("Partido Federal ng Pilipinas", "centre-right"),
 "PAK": ("Pakistan Muslim League (N)", "centre-right"), "LBR": ("Unity Party", "centre-right"), "NER": ("Military-led government", "none"),
 "MUS": ("Labour Party", "centre-left"), "IRQ": ("Coordination Framework (Shia Islamist parties)", "right"), "CHN": ("Chinese Communist Party (one-party state)", "left"),
 "TON": ("Non-partisan government", "none"), "IRN": ("Islamic Republic (theocracy)", "none"), "CHL": ("Republican Party", "right"),
 "BHS": ("Progressive Liberal Party", "centre-left"), "BGD": ("Bangladesh Nationalist Party", "centre-right"), "DJI": ("People's Rally for Progress", "centre"),
 "KWT": ("Monarchy (parliament suspended)", "none"), "AZE": ("New Azerbaijan Party", "centre-right"), "BEN": ("Progressive Union for Renewal", "centre"),
 "ATG": ("Antigua and Barbuda Labour Party", "centre-left"), "MHL": ("Non-partisan government", "none"), "QAT": ("Absolute monarchy", "none"),
 "KIR": ("Tobwaan Kiribati Party", "centre"), "PLW": ("Non-partisan government", "none"), "GMB": ("National People's Party", "centre"),
 "VCT": ("New Democratic Party", "centre-right"), "SRB": ("Serbian Progressive Party", "centre-right"), "MKD": ("VMRO-DPMNE", "right"),
 "TKM": ("Personalist one-party rule", "none"), "EGY": ("President-led, no ruling party", "none"), "COD": ("Union for Democracy and Social Progress", "centre-left"),
 "MRT": ("Equity Party (El Insaf)", "centre-right"), "LBY": ("Divided, no national ruling party", "none"), "LSO": ("Revolution for Prosperity", "centre"),
 "CRI": ("Sovereign People's Party", "right"), "MDV": ("People's National Congress", "centre-right"), "ROU": ("National Liberal Party", "centre-right"),
 "SEN": ("PASTEF", "left"), "BRA": ("Workers' Party", "left"), "DMA": ("Dominica Labour Party", "centre-left"),
 "SAU": ("Absolute monarchy", "none"), "GNB": ("Military-led government", "none"), "LBN": ("Non-partisan prime minister", "none"),
 "CIV": ("Rally of Houphouëtists (RHDP)", "centre-right"), "RUS": ("United Russia", "right"), "TUV": ("Non-partisan government", "none"),
 "SLB": ("Coalition government", "none"), "MOZ": ("FRELIMO", "centre-left"), "FSM": ("Non-partisan government", "none"), "OMN": ("Absolute monarchy", "none"),
 "GIN": ("Military-led, now presidential", "none"), "PRY": ("Colorado Party", "right"), "SLE": ("Sierra Leone People's Party", "centre-left"),
 "SDN": ("Military-led government (civil war)", "none"), "MCO": ("Monarchy, non-partisan government", "none"), "CYP": ("Independent president", "none"),
 "BLR": ("Lukashenko, no ruling party", "none"), "YEM": ("Divided (civil war)", "none"), "CAF": ("United Hearts Movement", "centre"),
 "JOR": ("Monarchy-appointed government", "none"), "LKA": ("National People's Power", "left"), "LAO": ("Lao People's Revolutionary Party (one-party state)", "left"),
 "BDI": ("CNDD-FDD", "centre"), "TUN": ("President-led, no ruling party", "none"), "VAT": ("Holy See (absolute monarchy)", "none"),
 "BOL": ("Christian Democratic Party", "centre-right"), "MNG": ("Mongolian People's Party", "centre-left"), "KGZ": ("President-led, no ruling party", "none"),
 "MLI": ("Military-led government", "none"), "BFA": ("Military-led government", "none"), "SWZ": ("Absolute monarchy", "none"),
 "UKR": ("Servant of the People", "centre"), "GNQ": ("Democratic Party of Equatorial Guinea (dominant)", "none"), "HTI": ("Transitional council", "none"),
 "STP": ("Independent Democratic Action", "centre"), "DZA": ("President-led, no ruling party", "none"), "RWA": ("Rwandan Patriotic Front", "centre"),
 "MDG": ("Military-led transition", "none"), "MDA": ("Party of Action and Solidarity", "centre-right"), "CHE": ("Federal Council of all major parties", "none"),
 "BRN": ("Absolute monarchy", "none"), "ARE": ("Federal monarchy", "none"), "GAB": ("Union of Democrats for Building (president-led)", "none"),
 "BHR": ("Monarchy", "none"), "BWA": ("Umbrella for Democratic Change", "centre-left"), "CYN": ("National Unity Party", "right"),
 "DNK": ("Social Democrats", "centre-left"), "SMR": ("Coalition government", "centre"), "SYR": ("Transitional government", "none"),
 "TCD": ("Patriotic Salvation Movement (president-led)", "none"), "VNM": ("Communist Party of Vietnam (one-party state)", "left"),
 # governments that changed while Wikidata still had the old party (checked on Wikipedia and in the news, 28 Dec 2026)
 "BGR": ("Progressive Bulgaria", "centre-left"), "FJI": ("People's Alliance", "centre-right"), "GHA": ("National Democratic Congress", "centre-left"),
 "MWI": ("Democratic Progressive Party", "centre"), "WSM": ("FAST", "centre-right"), "THA": ("Bhumjaithai Party", "centre-right"),
 "TGO": ("Union for the Republic", "right"), "ZMB": ("United Party for National Development", "centre-right"),
 "COL": ("Defenders of the Homeland", "right"), "PER": ("Popular Force", "right"), "VEN": ("United Socialist Party (acting president)", "left"),
 "CUB": ("Communist Party of Cuba (one-party state)", "left"), "PRK": ("Workers' Party of Korea (one-party state)", "far-left"),
}
ents = json.load(open(os.environ.get("MAP_DATA", str(ROOT.parents[1] / "map" / "data")) + "/entities.json"))
ids = {e["id"] for e in ents}
out = {}
for line in open(ROOT / "data" / "input" / "ruling-party-wikidata.txt"):
    i, party, al = [x.strip() for x in (line.rstrip("\n") + " |").split("|")[:3]]
    first = al.split("/")[0] if al else ""
    if i in ids and first in FIRST: out[i] = {"party": party, "lean": FIRST[first], "src": "Wikidata"}
for i, (party, lean) in OWN.items():
    if i in ids and lean: out[i] = {"party": party, "lean": lean, "src": "own"}
    elif i in out and not lean: del out[i]
(ROOT / "data" / "politics.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")) + "\n")
print(len(out), "missing:", sorted(ids - set(out)))
