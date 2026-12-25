#!/usr/bin/env python3
"""Adds people, wealth, homicide, life expectancy, US LGBTQ+ laws and India's languages and religions
to data/regions-data.json. Run it after build_region_data.py, which writes the climate part of that file.

Columns of ROWS: region, people, output per person (local currency, see RATE), life expectancy (both sexes), homicides per 100,000. "-" = no figure.
  USA people: Census Bureau, July 2025. Wealth: BEA, GDP 2025. Life: CDC state life tables 2022. Homicides: FBI 2024.
  CHN people: National Bureau of Statistics, end of 2024 (Hong Kong and Macau: own statistics offices, end of 2025). Wealth: provincial statistics 2025, in US$.
      Life: 2020 census (Hong Kong, Macau: World Bank 2023). Homicides: China publishes no figures by province.
  IND people: official projection 2024, via the Reserve Bank's Handbook of Statistics on Indian States. Wealth: net state product 2024-25, in US$.
      Life: SRS life tables 2020-24. Homicides: NCRB, Crime in India 2023.
  DEU people: Destatis, end of 2025. Wealth: VGRdL, GDP 2025. Life: Destatis 2022/24. Homicides: Eurostat crim_gen_reg 2024.
  FRA people: Insee, January 2026. Wealth: Insee, GDP 2024 (Mayotte 2023). Life: Insee 2025. Homicides: Eurostat crim_gen_reg 2024.
  GBR people: ONS, mid-2025. Wealth: ONS, GDP 2024. Life: ONS 2022-24.
      Homicides: House of Commons Library CBP-8224 (England, Wales 2021-24), Scottish Government 2020-25, PSNI 2024/25.
Life expectancy in DEU, FRA and GBR is the middle of the men's and women's figures."""
import json, os

RATE = {"DEU": 1.13, "FRA": 1.082, "GBR": 1.278}   # US$ per euro (2025, 2024) and pound (2024), yearly averages; the others are in US$ already
ROWS = """
DEU-BW 11239000 59335 82 0.64
DEU-BY 13246000 62200 81.5 0.57
DEU-BE 3701000 59097 80.8 1.77
DEU-BB 2552000 40759 80.5 0.78
DEU-HB 707000 60974 79.4 1.57
DEU-HH 1869000 90208 80.8 0.86
DEU-HE 6279000 60894 81.1 1.16
DEU-MV 1574000 40495 79.7 0.7
DEU-NI 8001000 49907 80.3 0.89
DEU-NW 17986000 50470 80.4 0.88
DEU-RP 4123000 44915 80.8 0.78
DEU-SL 1007000 42765 79.7 0.79
DEU-SN 4027000 41693 81 0.64
DEU-ST 2120000 38452 79.1 0.75
DEU-SH 2959000 44344 80.6 0.47
DEU-TH 2079000 38591 80.3 0.99
FRA-ARA 8303191 41949 83.7 1.03
FRA-BFC 2794043 34216 82.2 0.96
FRA-BRE 3510058 36552 82.5 0.55
FRA-CVL 2589286 35451 82.5 0.73
FRA-COR 365636 37470 84 4.18
FRA-GES 5544271 35431 82 0.83
FRA-HDF 5965764 32891 81.3 0.75
FRA-IDF 12594502 69514 84.3 1.06
FRA-NOR 3353726 35287 82 0.96
FRA-NAQ 6241784 36206 83.1 0.84
FRA-OCC 6246988 35934 83.2 1.05
FRA-PDL 3965226 37541 83.3 1.12
FRA-PAC 5318370 41818 83.5 2
FRA-GUA 382586 29099 81.4 6.03
FRA-MTQ 358818 29866 81.3 8.05
FRA-GUF 298554 17703 79.7 15.19
FRA-LRE 910985 27539 81.4 1.56
FRA-MAY 338208 11977 74.7 5.61
GBR-ENG 58834800 42171 81.4 1
GBR-SCT 5545500 39441 79.1 1
GBR-WLS 3175200 31484 80.3 0.9
GBR-NIR 1928400 35108 80.7 0.8
CHN-AH 61200000 12156 78 -
CHN-BJ 21800000 33418 82.5 -
CHN-CQ 31900000 14821 78.6 -
CHN-FJ 41900000 20107 78.5 -
CHN-GD 127800000 15928 79.3 -
CHN-GS 24600000 7825 75.6 -
CHN-GX 50100000 8314 78.1 -
CHN-GZ 38600000 8549 75.2 -
CHN-HA 97900000 9548 77.6 -
CHN-HB 58300000 15067 78 -
CHN-HE 73800000 9371 77.8 -
CHN-HI 10500000 10796 79 -
CHN-HK 7510800 56893 85.2 -
CHN-HL 30300000 7837 78.4 -
CHN-HN 65400000 11884 77.9 -
CHN-JL 23200000 9087 78.4 -
CHN-JS 85300000 23385 79.3 -
CHN-JX 45000000 11236 77.6 -
CHN-LN 41600000 11213 78.7 -
CHN-MO 688900 74465 83.2 -
CHN-NM 23900000 15705 77.6 -
CHN-NX 7290000 10917 76.6 -
CHN-QH 5930000 9739 74 -
CHN-SC 83600000 11357 77.8 -
CHN-SD 100800000 14359 79.2 -
CHN-SH 24800000 31976 82.5 -
CHN-SN 39500000 12973 77.8 -
CHN-SX 34500000 10391 77.9 -
CHN-TJ 13600000 19036 81.3 -
CHN-XJ 26200000 11421 75.7 -
CHN-XZ 3700000 11410 72.2 -
CHN-YN 46600000 9866 74 -
CHN-ZJ 66700000 19798 80.3 -
IND-AN 403000 3813 - 2
IND-AP 53300000 3519 71.1 1.7
IND-AR 1570000 3305 - 3.6
IND-AS 35900000 2099 69 2.9
IND-BR 127800000 903 69.5 2.2
IND-CH 1240000 6437 - 1.4
IND-CT 30400000 2177 64.7 3.2
IND-DH 1263000 - - 1.5
IND-DL 21600000 6522 73.9 2.4
IND-GA 1580000 8720 - 1.6
IND-GJ 71100000 4386 70.7 1.3
IND-HP 7490000 3621 74.7 1.2
IND-HR 30400000 4661 68.9 3.4
IND-JH 39800000 1516 69.5 3.7
IND-JK 13700000 2254 74.6 0.6
IND-KA 67900000 5025 70.2 1.9
IND-KL 35900000 4095 75.6 1
IND-LA 301000 - - 0.7
IND-LD 69000 - - 0
IND-MH 127000000 4271 73.1 1.7
IND-ML 3390000 2058 - 1.8
IND-MN 3240000 1820 - 4.7
IND-MP 87200000 2013 68 2.1
IND-MZ 1240000 3611 - 1.9
IND-NL 2250000 2066 - 0.8
IND-OR 46400000 2284 70.4 2.9
IND-PB 32700000 2949 71 2.2
IND-PY 1670000 3618 - 1.7
IND-RJ 81500000 2440 70.9 2.2
IND-SK 692000 9028 - 1.7
IND-TG 38200000 4960 71 2.5
IND-TN 77000000 4774 73.6 2.2
IND-TR 4160000 2452 - 2.4
IND-UP 237100000 1493 68.7 1.4
IND-UT 11700000 3479 71.7 1.6
IND-WB 99400000 2146 72.7 1.7
USA-AK 737270 101742 75.8 6.9
USA-AL 5193088 65694 73.8 8.7
USA-AR 3114791 63703 73.9 7.3
USA-AZ 7623818 78463 76.7 4.9
USA-CA 39355309 108012 79.3 4.5
USA-CO 6012561 97184 78.5 4.5
USA-CT 3688496 102062 79.4 2.4
USA-DC 693645 277689 76.6 25.5
USA-DE 1059952 110588 76.5 5.7
USA-FL 23462518 78195 77.9 3.9
USA-GA 11302748 81823 75.9 6.9
USA-HI 1432820 86967 80 1.6
USA-IA 3238387 85570 77.9 2.1
USA-ID 2029733 66784 78.4 1.6
USA-IL 12719141 94503 77.5 5.8
USA-IN 6973333 78188 75.4 5.5
USA-KS 2977220 81075 76.5 3.8
USA-KY 4606864 66617 73.6 6.1
USA-LA 4618189 73639 73.8 10.8
USA-MA 7154084 114635 79.8 1.8
USA-MD 6265347 90680 77.8 7.2
USA-ME 1414874 72688 76.6 2.3
USA-MI 10127884 72085 76.8 5.2
USA-MN 5830405 91154 79.3 2.9
USA-MO 6270541 74710 75.2 7.8
USA-MS 2954160 55877 72.6 7.4
USA-MT 1144694 71947 77.3 2.7
USA-NC 11197968 79815 75.9 7.5
USA-ND 799358 102436 77.9 2.6
USA-NE 2018006 98153 78.3 2.1
USA-NH 1415342 88688 78.7 1
USA-NJ 9548215 92915 79.6 2.3
USA-NM 2125498 71879 74.5 10.5
USA-NV 3282188 85752 76.4 6.1
USA-NY 20002427 123369 79.5 2.7
USA-OH 11900510 81239 75.6 5
USA-OK 4123288 66554 73.8 6.3
USA-OR 4273586 80225 77.7 3.7
USA-PA 13059432 80895 77.3 5
USA-RI 1114521 75329 79.2 2.1
USA-SC 5570274 68009 75.1 7.5
USA-SD 935094 86248 77.3 4.7
USA-TN 7315076 80630 73.8 7.9
USA-TX 31709821 91594 77.1 5.2
USA-UT 3538904 89286 79 2.6
USA-VA 8880107 89914 77.5 4.8
USA-VT 644663 75001 78.3 3.4
USA-WA 8001020 111860 78.4 3.8
USA-WI 5972787 79199 78.1 4.2
USA-WV 1766147 61873 72.2 5.3
USA-WY 588753 89379 76.8 2.4
"""

# State law bans discrimination over sexual orientation AND gender identity at work and in housing
DISCRIMINATION = "CA CO CT DE HI IL ME MD MA MI MN NV NH NJ NM NY OR RI UT VT VA WA DC".split()
# State-wide ban on conversion therapy for minors, by law or licensing rule. Michigan and Virginia had one, but courts stopped the key parts (2025, 2026)
CONVERSION = "CA CO CT DE HI IL ME MD MA MN NV NH NJ NM NY OR PA RI UT VT WA WI DC".split()
# both: Movement Advancement Project's overview of state laws, December 2026

# India, census 2011: the most spoken first language, and the religion with the most people
LANG = {
    ("Indo-European", "Indo-Aryan"): "UP:Hindi BR:Hindi RJ:Hindi MP:Hindi CT:Hindi HR:Hindi JH:Hindi DL:Hindi CH:Hindi UT:Hindi HP:Hindi WB:Bengali TR:Bengali AN:Bengali "
        "AS:Assamese OR:Odia MH:Marathi GJ:Gujarati DH:Gujarati PB:Punjabi GA:Konkani JK:Kashmiri SK:Nepali",
    ("Dravidian", None): "AP:Telugu TG:Telugu KA:Kannada KL:Malayalam LD:Malayalam TN:Tamil PY:Tamil",
    ("Sino-Tibetan", None): "AR:Nyishi NL:Naga_languages MN:Meitei MZ:Mizo LA:Ladakhi",
    ("Austroasiatic", None): "ML:Khasi",
}
RELIGION = {"JK": "Islam", "LA": "Islam", "LD": "Islam", "PB": "Sikhism", "MZ": "Christianity", "NL": "Christianity", "ML": "Christianity", "AR": "Christianity"}   # all others: Hinduism

path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../data/regions-data.json")
data = json.load(open(path, encoding="utf-8"))
R = {rid: {k: r[k] for k in ("city", "temp", "rain")} for rid, r in data["regions"].items()}
for line in ROWS.strip().splitlines():
    rid, *v = line.split()
    pop, gdp, life, hom = (None if x == "-" else float(x) for x in v)
    r, cid = R[rid], rid[:3]
    r["pop"] = round(pop)
    if gdp is not None: r["gdp"] = round(gdp * RATE.get(cid, 1))
    if life is not None: r["life"] = life
    if hom is not None: r["hom"] = hom
for rid, r in R.items():
    cid, k = rid.split("-", 1)
    if cid == "USA": r["laws"] = [int(k in DISCRIMINATION), int(k in CONVERSION)]
    if cid == "IND": r["religion"] = RELIGION.get(k, "Hinduism")
for (family, branch), items in LANG.items():
    for k, lang in (x.split(":") for x in items.split()):
        R["IND-" + k]["lang"] = [lang.replace("_", " "), family, branch or family]
# the average that "compared with the country" uses: all regions with a figure, weighted by people
avg = {}
for cid in sorted({rid[:3] for rid in R}):
    rs = [r for rid, r in R.items() if rid[:3] == cid and "gdp" in r]
    avg[cid] = round(sum(r["gdp"] * r["pop"] for r in rs) / sum(r["pop"] for r in rs))
assert all("pop" in r for r in R.values()) and all("lang" in r for rid, r in R.items() if rid[:3] == "IND")
data = {"meta": {"asOf": "2026-12-25", "climate": "NASA POWER, MERRA-2 averages 2001-2020", "gdpAverage": avg}, "regions": R}
json.dump(data, open(path, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print(len(R), "regions; averages", avg)
for k in ("gdp", "life", "hom"): print("without", k + ":", " ".join(rid for rid, r in R.items() if k not in r))
