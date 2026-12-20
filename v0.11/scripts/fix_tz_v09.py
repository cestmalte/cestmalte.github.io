"""v0.9: drop zone pieces that a country does not really use.

timezone-boundary-builder's "now" file names each zone after one representative city, and border
mismatches leave pieces such as northern Kenya (Ilemi triangle, UTC+2) or Chinese-claimed areas in
India/Kazakhstan (UTC+8). Here a piece survives only if its January offset is used by one of the
country's own IANA zones (zone1970.tab/zone.tab, overseas territories counted with their sovereign).
Countries left with one offset are no longer split.
Usage: python fix_tz_v09.py /map/data/entities.json  (edits data/tz.json and data/tz.topo.json in place)"""
import json, sys, datetime, zoneinfo
ent = json.load(open(sys.argv[1]))
a2 = {e["id"]: e["iso2"] for e in ent}
TERR = {"FRA": "GF PF NC RE YT GP MQ PM WF TF BL MF", "GBR": "FK GS SH IO GI PN TC KY BM VG MS AI",
        "DNK": "GL FO", "NOR": "SJ BV", "NLD": "AW CW SX BQ", "USA": "PR VI GU MP AS UM", "AUS": "CX CC NF HM",
        "NZL": "CK NU TK", "ESP": "", "PRT": "", "CHN": "HK MO", "FIN": "AX"}
off = lambda tz, m: zoneinfo.ZoneInfo(tz).utcoffset(datetime.datetime(2027, m, 15, 12)).total_seconds() / 3600
zones_of = {}
for fn in ("/usr/share/zoneinfo/zone.tab", "/usr/share/zoneinfo/zone1970.tab"):
    for ln in open(fn):
        if ln.startswith("#"): continue
        cc, _, tz = ln.split("\t")[:3]
        for c in cc.split(","): zones_of.setdefault(c, set()).add(tz.strip())
def allowed(cid):
    ccs = [a2.get(cid, "")] + TERR.get(cid, "").split()
    return {off(tz, 1) for c in ccs for tz in zones_of.get(c, ())}
tzj = json.load(open("data/tz.json"))
for cid, rows in tzj.items():
    ok = allowed(cid)
    if not ok: continue
    keep = [r for r in rows if r[0] in ok]
    if keep and len(keep) < len(rows):
        tot = sum(r[3] for r in keep) or 1
        dropped = sorted({r[0] for r in rows} - {r[0] for r in keep})
        if len({r[0] for r in rows}) > 1: print(cid, "drops", dropped)
        tzj[cid] = [[r[0], r[1], r[2], round(r[3] / tot, 3)] for r in keep]
json.dump(tzj, open("data/tz.json", "w"), separators=(",", ":"))
topo = json.load(open("data/tz.topo.json"))
geoms = topo["objects"]["zones"]["geometries"]
multi = {cid for cid, rows in tzj.items() if len({r[0] for r in rows}) > 1}
topo["objects"]["zones"]["geometries"] = [g for g in geoms if g["properties"]["id"] in multi
                                          and g["properties"]["jan"] in {r[0] for r in tzj[g["properties"]["id"]]}]
json.dump(topo, open("data/tz.topo.json", "w"), separators=(",", ":"))
print(len(geoms), "->", len(topo["objects"]["zones"]["geometries"]), "pieces;", len(multi), "countries split:", sorted(multi))
