"""Checks data/history-states.json against data/borders.json: every name must exist, once, with a short text. Lists how many states have none.
Run it from anywhere after a rebuild of the borders or a change of the texts: python3 scripts/check_empires.py"""
import json, pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
states = {s[0] for s in json.loads((ROOT / "data/borders.json").read_text())["states"]}
rows = json.loads((ROOT / "data/history-states.json").read_text())["states"]
bad, seen = [], set()
for names, capital, text in rows:
    for n in names.split("|"):
        if n not in states: bad.append(f"not on the map: {n}")
        if n in seen: bad.append(f"twice: {n}")
        seen.add(n)
    if not 40 <= len(text) <= 380: bad.append(f"{len(text)} characters: {names}")
if len(rows) < 100: bad.append(f"only {len(rows)} entries found, has the format changed?")
print("\n".join(bad) or f"{len(rows)} descriptions for {len(seen)} states, {len(states - seen)} states without one, all fine")
sys.exit(bool(bad))
