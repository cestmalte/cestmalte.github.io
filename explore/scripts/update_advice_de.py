"""German travel warnings -> data/advice-de.json, every day by .github/workflows/advice-de.yml.

Source: open data of the Auswärtiges Amt. Its terms ask that the data is always kept up to date.
    python3 explore/scripts/update_advice_de.py            writes the file
    python3 explore/scripts/update_advice_de.py --dry      only shows what it would write

levels  none / partial / warning: the formal warnings, from the ministry's own fields
advice  countries (or the rest of a country with a partial warning) the ministry advises against without a formal warning:
        [strong / all / some, date of the ministry's text, note]. Only the sentences say so, see advised().
A note is written by hand. It is dropped as soon as the ministry changes the sentences it stands for (kept in "says").
Anything that looks wrong stops the script before it writes, so the last good file stays and GitHub sends an e-mail."""
import concurrent.futures, datetime, html, json, pathlib, re, sys, urllib.request

URL = "https://www.auswaertiges-amt.de/opendata/travelwarning"
DATA = pathlib.Path(__file__).resolve().parent.parent / "data"
FILE = DATA / "advice-de.json"
IDS = [e["id"] for e in json.loads((DATA / "core/entities.json").read_text()) if e["id"] != "DEU"]
SAME = {"CYN": "CYP"}   # the ministry writes about Northern Cyprus on the page for Cyprus

SENTENCE = re.compile(r"Von (nicht (?:notwendigen|erforderlichen|unbedingt erforderlichen) )?Reisen (?:nach|in) ([^.:¶]{3,160}?),? "
                      r"wird (?:derzeit |jedoch |weiterhin |aktuell |daher )*(dringend )?abgeraten")
REST = re.compile(r"\b(?:andere|anderen|alle anderen|übrigen|alle übrigen|restlichen|sonstigen) (?:Landesteile|Gebiete|Teile|Regionen)\b")
RANK = ["some", "all", "strong"]


def get(url):
    ask = urllib.request.Request(url, headers={"User-Agent": "travel-atlas-update/1.0"})
    with urllib.request.urlopen(ask, timeout=60) as r:
        return json.load(r)["response"]


def plain(content):
    """HTML to text: links and bold disappear, every other tag becomes a ¶"""
    t = re.sub(r"</?(?:a|strong|b|em|i|span|u)\b[^>]*>", "", content)
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ¶ ", t)))


def stems(text):
    return {w[:6].lower() for w in re.findall(r"\w{4,}", text)}


def advised(entry):
    """(kind, the sentences) if the ministry advises against the whole country or all the rest of it, otherwise None.
    Sentences about single regions don't count, nor those that leave out cities."""
    name, found = stems(entry["countryName"] + " " + entry["title"].split(":")[0]), []
    for m in SENTENCE.finditer(plain(entry["content"])):
        where = m[2]
        if "Ausnahme" in where or "Grenz" in where:
            continue
        rest = REST.search(where)
        # "other regions of Mindanao" is one region again: the rest has to be the rest of this country
        if rest and (stems(where) & name or not where[rest.end():].strip()) or stems(where) and stems(where) <= name:
            found.append(("some" if m[1] else "strong" if m[3] else "all", m[0]))
    if not found:
        return None
    kind = max((k for k, _ in found), key=RANK.index)
    return kind, " ".join(dict.fromkeys(s for _, s in found))


def day(seconds):
    return datetime.datetime.fromtimestamp(seconds, datetime.timezone.utc).date().isoformat()


def main():
    dry = "--dry" in sys.argv
    old = json.loads(FILE.read_text())
    by_iso = {v["iso3CountryCode"]: (k, v) for k, v in get(URL).items() if isinstance(v, dict)}
    entry = {i: by_iso.get(SAME.get(i, i)) for i in IDS}
    missing = [i for i in IDS if not entry[i]]
    if missing:
        sys.exit(f"not in the ministry's list: {missing}")
    levels = {i: "warning" if v["warning"] or v["situationWarning"] else "partial" if v["partialWarning"] or v["situationPartWarning"] else "none"
              for i, (_, v) in entry.items()}
    n = list(levels.values()).count("warning")
    if not 5 <= n <= 60:
        sys.exit(f"{n} countries with a full warning can't be right")

    with concurrent.futures.ThreadPoolExecutor(4) as pool:
        ask = [i for i in IDS if levels[i] != "warning" and i not in SAME]
        texts = dict(zip(ask, pool.map(lambda i: get(f"{URL}/{entry[i][0]}")[entry[i][0]], ask)))
    advice = {}
    for i, v in texts.items():
        if len(plain(v["content"])) < 1000:
            sys.exit(f"{i}: the text is missing")
        hit = advised(v)
        if hit:
            before = old["advice"].get(i, [])
            note = before[2:] if old.get("says", {}).get(i, hit[1]) == hit[1] else []
            advice[i] = [hit[0], day(v["lastModified"]), *note]
            if dry:
                print(i, levels[i], advice[i], "|", hit[1])
    if not advice and old["advice"]:
        sys.exit("no country is advised against any more: has the wording changed?")
    says = {i: advised(texts[i])[1] for i in advice}
    print("warning:", [i for i in IDS if levels[i] == "warning"])
    print("changed levels:", {i: [old.get("levels", {}).get(i), x] for i, x in levels.items() if old.get("levels", {}).get(i) != x} if "levels" in old else "all new")
    print("changed advice:", {i: [old["advice"].get(i), advice.get(i)] for i in sorted({*old["advice"], *advice}) if old["advice"].get(i) != advice.get(i)})
    if dry:   # sentences to look at by hand: they name no single region, but were not counted
        for i, v in texts.items():
            for m in SENTENCE.finditer(plain(v["content"])):
                if i not in advice and ("Landesteile" in m[0] or "Gebiete" in m[0]):
                    print("not counted:", i, m[0])
        return
    FILE.write_text(json.dumps({
        "meta": {"asOf": datetime.datetime.now(datetime.timezone.utc).date().isoformat(),
                 "source": "Auswärtiges Amt, Reise- und Sicherheitshinweise (open data), updated every day by scripts/update_advice_de.py"},
        "levels": levels, "advice": advice, "says": says}, ensure_ascii=False, indent=1) + "\n")


if __name__ == "__main__":
    main()
