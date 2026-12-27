"""Checks js/history-empires.js against data/borders.json: every name must exist, once, and have a short text and a capital.
Run it from anywhere after a rebuild of the borders or a change of the texts: python3 scripts/check_empires.py"""
import json, pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
states = {s[0] for s in json.loads((ROOT / "data/borders.json").read_text())["states"]}
src = (ROOT / "js/history-empires.js").read_text()
rows = [json.loads(m) for m in re.findall(r"^    (\[\".*\]),$", src, re.M)]
bad, seen = [], set()
for names, capital, text in rows:
    for n in names.split("|"):
        if n not in states: bad.append(f"not on the map: {n}")
        if n in seen: bad.append(f"twice: {n}")
        seen.add(n)
    if not capital: bad.append(f"no capital: {names}")
    if not 80 <= len(text) <= 380: bad.append(f"{len(text)} characters: {names}")
if len(rows) < 100: bad.append(f"only {len(rows)} entries found, has the format changed?")
print("\n".join(bad) or f"{len(rows)} descriptions for {len(seen)} states, all fine")
sys.exit(bool(bad))
