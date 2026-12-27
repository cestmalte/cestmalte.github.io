"""Corrections to Cliopatria for "Borders in history" (used by build_borders.py prep).

Cliopatria often draws where an army stood, not whose country it was: after the invasion of 1968 it makes Czechoslovakia
a part of the Soviet Union until 1991. The rule here: a state that still existed is shown as itself. Only the Second World War
(1939 to 1944), Napoleon's annexations and the occupied zones of Germany and Korea after 1945 stay as the source has them.

GIVE  = (to, first year, last year, region, taken from): the region goes to the state "to" in those years.
        region: (state, year) = its land in the source that year, a box (west, south, east, north), or a list of them = the part they share.
        taken from: the states that lose the land; "*" = everybody. Land that nobody holds always goes along.
RENAME = (old, first year, last year, new): the source uses the wrong name.
"""
USSR, HM, RU = "Union of Soviet Socialist Republics", "Habsburg Monarchy", "Russian Empire"
UK, BCE, BA = "British Empire", "British Colonial Empire", "British Africa"
US, FFE, HRE = "United States of America", "First French Empire", "Holy Roman Empire"
GER, FR3, AH = "German Empire", "French Third Republic", "Austria-Hungary"
PLC, OE, SE = "Polish-Lithuanian Commonwealth", "Ottoman Empire", "Swedish Empire"
JAPAN = "Empire of Japan"

RENAME = [
    # antiquity
    ("Ptolemaic Kingdom", -331, -324, "Macedonian Empire"),        # all of Alexander's empire
    ("Achaemenid Empire", -330, -327, "Macedonian Empire"),        # Alexander held it, the last king was dead
    ("Assyrian Egypt", -650, -616, "Neo-Assyrian Empire"),
    ("Western Jin", 317, 420, "Eastern Jin"), ("Western Jin", 421, 425, "Liu Song Dynasty"),
    # two names swapped in the source: Iran was called Dutch East Indies and Java was called Qajar
    ("Qajar Dynasty", 1895, 1897, "#swap"), ("Dutch East Indies", 1895, 1897, "Qajar Dynasty"), ("#swap", 1895, 1897, "Dutch East Indies"),
    ("County of Ribagorza", 1028, 1039, "Kingdom of Navarre"), ("Kingdom of Spain", 1519, 1520, "Spanish Empire", (-100, 0, -50, 35)),
    ("Hungarian Nationalists", 1850, 1852, "Austrian Empire"), ("Hungarian Nationalists", 1956, 1957, "Hungarian People's Republic"),
    ("Pro-Swedish Poland", 1706, 1712, PLC), ("Nalyvaiko Uprising", 1595, 1599, PLC),
    ("Pro-Habsburg Spain", 1702, 1708, "Kingdom of Spain"), ("First Spanish Republic", 1875, 1876, "Kingdom of Spain"),
    ("Kingdom of Great Britain", 1801, 1802, "United Kingdom"),
    ("East Africa Protectorate", 1961, 1975, BA),
    ("Burma", 1820, 1884, "Konbaung Dynasty"), ("Maynila", 1521, 1571, "Ryukyu Kingdom", (123, 23, 131, 31)),
    ("Republic of Cabo Verde", 1976, 2012, "Comoros", (35, -20, 60, 0)),
    ("New Caledonia", 1859, 1859, "French Indochina", (95, 0, 115, 25)),
    ("Kingdom of Soissons", 476, 479, "Dalmatia", (10, 40, 25, 50)),
    ("Netherlands Antilles", 1820, 1975, "Dutch Guiana", (-60, 0, -50, 8)), ("Dutch East Indies", 1803, 1804, "Dutch Guiana", (-65, 0, -50, 10)),
    ("British Cape Colony", 1797, 1884, "British West Africa", (-20, 0, 5, 16)),
    ("Italian Nationalists", 1848, 1848, "Kingdom of the Two Sicilies"),
    ("German Confederation", 1815, 1867, "Kingdom of Prussia"),     # its shape is Prussia: Bavaria, Hanover and the others are drawn apart
    ("Taliban", 2002, 2005, "Afghanistan"), ("People's Republic of Kampuchea", 1994, 1995, "Kingdom of Cambodia"),
    ("Zimbabwe Rhodesia", 1981, 1982, "Republic of Zimbabwe"), ("German Empire", 1919, 1919, "Weimar Republic"),
]

GIVE = [
    # ---- antiquity
    ("Twenty-sixth Dynasty of Egypt", -650, -616, [("Twenty-sixth Dynasty of Egypt", -615), (24, 20, 34.6, 32)], ["Neo-Assyrian Empire"]),
    ("Roman Republic", -216, -207, [("Roman Republic", -217), (6, 36, 19, 47)], ["Carthage"]),   # Hannibal marched through Italy, he did not rule it
    ("Ptolemaic Kingdom", -170, -165, ("Ptolemaic Kingdom", -171), ["Seleucid Empire"]),
    ("Roman Empire", -31, -31, ("Roman Republic", -32), ["Ptolemaic Kingdom"]), ("Roman Empire", -30, -28, ("Roman Empire", -27), ["Ptolemaic Kingdom"]),
    ("Parthian Empire", 118, 126, ("Parthian Empire", 127), ["Roman Empire"]),
    ("Parthian Empire", 165, 206, [("Parthian Empire", 164), (38, 28, 50, 35.2)], ["Roman Empire"]),
    ("Kingdom of Odoacer", 476, 492, [("Ostrogothic Kingdom", 500), (6.5, 36, 13.8, 47)], ["Ostrogoths"]), ("Kingdom of Odoacer", 476, 492, [("Ostrogothic Kingdom", 500), (13.8, 36, 18.6, 43)], ["Ostrogoths"]),
    ("Ostrogothic Kingdom", 493, 499, ("Ostrogothic Kingdom", 500), ["Ostrogoths"]),
    # ---- the Middle Ages
    ("Kingdom of the Franks", 661, 673, ("Kingdom of the Franks", 674), ["Aquitaine"]),
    ("Umayyad Caliphate", 682, 691, [("Umayyad Caliphate", 681), (34, 31, 39.5, 37.5)], []),
    ("Zubayrid Caliphate", 682, 691, ("Umayyad Caliphate", 681), []),
    ("Lotharingia", 860, 869, [("Lotharingia", 859), (0, 47.3, 12, 55)], ["Lower Burgundy"]),
    ("Duchy of Burgundy", 1034, 1384, ("Duchy of Burgundy", 1017), ["Kingdom of Arles"]),
    ("Old Kingdom of Norway", 1046, 1055, ("Old Kingdom of Norway", 1045), ["Viking settlements"]), ("Kingdom of Denmark", 1046, 1055, ("Kingdom of Denmark", 1056), ["Viking settlements"]),
    ("Kingdom of Scotland", 1305, 1313, ("Kingdom of Scotland", 1304), ["Kingdom of England"]),
    ("Kingdom of England", 1216, 1219, ("Kingdom of England", 1215), ["Kingdom of France"]),
    ("Goryeo", 1260, 1362, ("Goryeo", 1259), ["Mongol Empire", "Yuan Dynasty"]),        # the kings stayed, as vassals
    ("Kingdom of Hungary", 1305, 1313, ("Kingdom of Hungary", 1304), ["Kingdom of Bohemia"]),
    ("Kingdom of Hungary", 1450, 1458, ("Kingdom of Hungary", 1449), ["House of Habsburg"]), ("Kingdom of Bohemia", 1453, 1458, ("Kingdom of Bohemia", 1452), ["House of Habsburg"]),
    ("Kalmar Union", 1450, 1458, ("Kalmar Union", 1449), ["House of Oldenburg"]),
    ("Timurid Empire", 1475, 1501, [("Timurid Empire", 1474), (60, 37, 70.5, 42)], ["Kazakh Khanate"]),
    # ---- 1500 to 1800
    ("Kingdom of France", 1528, 1594, ("House of Bourbon", 1527), ["House of Bourbon"]),
    (HM, 1529, 1533, (HM, 1528), [OE, "Kingdom of Spain"]), (HM, 1529, 1555, [(HM, 1556), (8, 40, 30, 52)], ["Kingdom of Spain"]),
    ("Joseon", 1595, 1599, ("Joseon", 1594), ["Warring States Japan"]), ("Joseon", 1636, 1639, ("Joseon", 1640), ["Later Jin Dynasty"]),
    ("Kingdom of England", 1595, 1608, [("Kingdom of England", 1594), (-11, 51, -5, 56)], []),
    ("Principality of Transylvania", 1600, 1601, ("Principality of Transylvania", 1599), ["Principality of Moldavia"]), ("Principality of Wallachia", 1600, 1601, ("Principality of Wallachia", 1599), ["Principality of Moldavia"]),
    ("Portuguese Empire", 1582, 1639, ("Portuguese Empire", 1640), ["Spanish Empire"]),
    ("Kingdom of Scotland", 1609, 1652, ("Kingdom of Scotland", 1608), ["Kingdom of England"]), ("Kingdom of Scotland", 1662, 1706, ("Kingdom of Scotland", 1608), ["Kingdom of England"]),
    ("Kingdom of Great Britain", 1707, 1708, ("Kingdom of Great Britain", 1709), ["Kingdom of England", "English Colonial Empire"]),
    ("Ryukyu Kingdom", 1600, 1871, ("Ryukyu Kingdom", 1599), ["Tokugawa Shogunate", JAPAN]),
    (HM, 1619, 1621, [(HM, 1622), (8, 40, 30, 52)], [HRE]),
    ("Holy Roman Empire Minor States", 1622, 1647, ("Holy Roman Empire Minor States", 1621), ["Denmark-Norway", HM, SE]),
    ("Electorate of Saxony", 1632, 1647, ("Electorate of Saxony", 1631), [SE]), ("Electorate of Saxony", 1700, 1762, ("Electorate of Saxony", 1763), [PLC, "Kingdom of Prussia", HM]),
    ("Brandenburg-Prussia", 1632, 1647, ("Brandenburg-Prussia", 1631), [SE]),
    ("Cossack Hetmanate", 1653, 1661, [(PLC, 1652), (27, 46, 36, 53)], []), ("Cossack Hetmanate", 1653, 1658, [(PLC, 1652), (27, 46, 36, 52), "-", (PLC, 1662)], [PLC]),
    (PLC, 1659, 1661, (PLC, 1662), ["Tsardom of Russia"]),
    ("Dutch Republic", 1673, 1676, ("Dutch Republic", 1677), ["Kingdom of France"]), ("Dutch Republic", 1783, 1787, ("Dutch Republic", 1788), ["First French colonial empire"]),
    (HM, 1683, 1686, (HM, 1682), [OE]),
    ("Swedish Empire", 1718, 1720, [(SE, 1717), (20, 59.6, 32, 71)], ["Tsardom of Russia"]),
    ("Kingdom of Naples", 1734, 1761, ("Kingdom of Naples", 1762), ["Kingdom of Spain"]),
    ("Grand Duchy of Tuscany", 1738, 1802, ("Grand Duchy of Tuscany", 1737), [HM, "French Directory"]),
    ("Mughal Empire", 1741, 1743, ("Mughal Empire", 1744), ["Afsharid Iran"]),
    (HM, 1741, 1761, (HM, 1748), ["Duchy of Bavaria", "Kingdom of Prussia", "Kingdom of France"]), ("Kingdom of Prussia", 1757, 1762, ("Kingdom of Prussia", 1763), [RU]),
    ("Duchy of Bavaria", 1778, 1779, ("Duchy of Bavaria", 1777), [HM]),
    ("Principality of Moldavia", 1769, 1774, ("Principality of Moldavia", 1775), [RU]), ("Principality of Wallachia", 1772, 1774, ("Principality of Wallachia", 1775), [RU]),
    ("Principality of Moldavia", 1791, 1791, ("Principality of Moldavia", 1790), [HM, RU]), ("Principality of Wallachia", 1791, 1791, ("Principality of Wallachia", 1790), [HM, RU]),
    (BCE, 1775, 1775, (BCE, 1774), []), (US, 1780, 1780, (US, 1779), [BCE]),
    ("Tây Sơn Dynasty", 1788, 1790, ("Tây Sơn Dynasty", 1791), ["Qing Dynasty"]),
    # ---- 1800 to 1914
    (OE, 1799, 1802, (OE, 1798), ["French Directory", "French Consulate"]),
    ("Saint-Domingue", 1803, 1803, ("Saint-Domingue", 1802), ["French Louisiana"]), ("Empire of Haiti", 1804, 1804, ("Empire of Haiti", 1805), ["French Louisiana"]),
    ("French Santo Domingo", 1803, 1808, [("Spanish Empire", 1809), (-72.1, 17, -68, 20.5)], ["French Louisiana", "Portuguese Empire"]),
    ("French Consulate", 1800, 1804, [("French Louisiana", 1804), (-56, 0, -50, 7)], ["French Louisiana"]), (FFE, 1805, 1808, [("Bourbon Kingdom of France", 1815), (-56, 0, -50, 7)], ["Portuguese Empire"]),
    (HM, 1805, 1805, (HM, 1804), [FFE]), ("Austrian Empire", 1809, 1810, [("Austrian Empire", 1811), (9, 40, 30, 52)], [FFE]),
    ("Kingdom of Prussia", 1807, 1814, [("Kingdom of Prussia", 1806), "-", ("Duchy of Warsaw", 1809), "-", (5, 45, 11.6, 54.5)], [FFE, "Confederation of the Rhine"]),
    ("Principality of Moldavia", 1807, 1811, ("Principality of Moldavia", 1806), [RU]), ("Principality of Wallachia", 1807, 1811, ("Principality of Wallachia", 1806), [RU]),
    ("Kingdom of Spain", 1809, 1813, ("Kingdom of Spain", 1808), [FFE]), ("Kingdom of Portugal", 1811, 1811, ("Kingdom of Portugal", 1810), [FFE]),
    (RU, 1812, 1813, (RU, 1811), [FFE]), ("Principality of Moldavia", 1812, 1813, ("Principality of Moldavia", 1814), ["Bessarabia"]),
    (FFE, 1814, 1814, ("Bourbon Kingdom of France", 1815), ["Grand Duchy of Berg"]), ("Netherlands", 1814, 1814, ("Netherlands", 1815), ["Grand Duchy of Berg"]),
    ("Grand Duchy of Tuscany", 1814, 1858, ("Grand Duchy of Tuscany", 1848), ["Austrian Empire"]),
    ("Kingdom of Hanover", 1815, 1839, ("Kingdom of Hanover", 1840), [UK, "United Kingdom", "Kingdom of Prussia"]), ("Kingdom of Saxony", 1815, 1819, ("Kingdom of Saxony", 1820), ["Kingdom of Prussia"]),
    ("Kingdom of Saxony", 1866, 1867, ("Kingdom of Saxony", 1865), ["Kingdom of Prussia"]), ("Grand Duchy of Hesse", 1866, 1867, ("Grand Duchy of Hesse", 1865), ["Kingdom of Prussia"]),
    ("Austrian Empire", 1866, 1867, ("Austrian Empire", 1865), ["Kingdom of Prussia"]),
    ("Bolivia", 1824, 1824, ("Bolivia", 1825), ["Gran Colombia"]), ("Commonwealth of Liberia", 1822, 1847, [("Republic of Liberia", 1848), (-12, 4, -7, 9)], [US]),
    ("Principality of Moldavia", 1828, 1833, ("Principality of Moldavia", 1834), [RU]), ("Principality of Wallachia", 1828, 1833, ("Principality of Wallachia", 1834), [RU]),
    (RU, 1832, 1833, ("Poles", 1833), ["Poles"]),
    ("Principality of Moldavia", 1849, 1856, ("Principality of Moldavia", 1848), [RU, "Austrian Empire"]), ("Principality of Wallachia", 1849, 1856, ("Principality of Wallachia", 1848), [RU, "Austrian Empire"]),
    (US, 1848, 1852, [(US, 1890), (-124.6, 32.4, -114, 42)], []), (US, 1848, 1889, [(US, 1890), (-108.2, 31.5, -104, 37)], []),
    ("British East India Company", 1857, 1858, ("British East India Company", 1856), []),
    ("Qing Dynasty", 1859, 1867, [("Qing Dynasty", 1858), (102, 28.2, 111, 34)], ["Panthay Rebellion"]), ("Qing Dynasty", 1900, 1904, ("Qing Dynasty", 1899), [RU]),
    ("Second Federal Republic of Mexico", 1864, 1864, ("Second Federal Republic of Mexico", 1863), []),
    ("Paraguay", 1868, 1876, ("Paraguay", 1877), ["Empire of Brazil"]), ("Republic of Peru", 1880, 1884, ("Republic of Peru", 1885), ["Republic of Chile"]),
    ("Second French Empire", 1870, 1870, ("Second French Empire", 1869), ["North German Confederation"]), (FR3, 1871, 1872, (FR3, 1873), [GER]),
    (OE, 1877, 1877, (OE, 1876), [RU]), ("Principality of Bulgaria", 1878, 1879, ("Principality of Bulgaria", 1880), [RU]),
    ("British Nigeria", 1885, 1960, ("Federal Republic of Nigeria", 1961), ["British Gold Coast"]),
    ("Commonwealth of Australia", 1901, 1904, ("Commonwealth of Australia", 1905), [BCE]), ("Republic of Cuba", 1903, 1904, ("Republic of Cuba", 1905), [US]), ("Republic of Cuba", 1908, 1910, ("Republic of Cuba", 1907), [US]),
    # ---- the First World War and after
    ("Kingdom of Belgium", 1915, 1918, [("Kingdom of Belgium", 1914), (2, 49, 7, 52)], [GER]), ("Luxembourg", 1915, 1918, ("Luxembourg", 1914), [GER]), (FR3, 1915, 1918, [(FR3, 1914), (-6, 41, 9, 52)], [GER]),
    (AH, 1915, 1915, (AH, 1914), [RU]), (OE, 1916, 1917, (OE, 1915), [RU, "Russian Republic", BCE, BA]),
    ("Kingdom of Serbia", 1916, 1918, ("Kingdom of Serbia", 1915), [AH, "Kingdom of Bulgaria", GER]), ("Kingdom of Montenegro", 1916, 1918, ("Kingdom of Montenegro", 1915), [AH]), ("Albania", 1916, 1919, ("Albania", 1915), [AH, "Kingdom of Italy"]),
    ("Kingdom of Romania", 1917, 1918, ("Kingdom of Romania", 1916), [AH, "Russian Republic", GER, "Kingdom of Bulgaria"]), ("Ukrainian People's Republic", 1918, 1918, ("Ukrainian People's Republic", 1919), [GER]),
    ("Republic of Haiti", 1916, 1935, ("Republic of Haiti", 1915), [US]), ("Dominican Republic", 1916, 1923, ("Dominican Republic", 1915), [US]),
    ("Qajar Dynasty", 1915, 1921, ("Qajar Dynasty", 1914), [BCE, BA, RU, OE, "Russian Republic"]),
    ("Republic of China", 1917, 1929, [("Republic of China", 1930), "-", (78, 27, 98.5, 36)], ["Kuomintang"]), ("Republic of China", 1917, 1929, [("Republic of China", 1915), (98.5, 18, 123, 42)], ["Kuomintang"]), ("Great Mongol State", 1920, 1921, ("Great Mongol State", 1922), []),
    ("Weimar Republic", 1919, 1923, ("Weimar Republic", 1924), [UK, US, FR3, "Kingdom of Belgium"]), (OE, 1919, 1923, [("Republic of Turkey", 1924), (25.5, 39.5, 42, 42.3)], [UK]),
    ("Mandatory Iraq", 1920, 1931, ("Kingdom of Iraq", 1932), [BCE, BA, UK]), (UK, 1918, 1942, [("Kingdom of Jordan", 1947), (34, 28, 40, 34)], [BA, BCE]), (UK, 1918, 1942, [("State of Israel", 1950), (34, 29, 36, 34)], [BA, BCE]),
    # ---- the Second World War, only where the source is plainly wrong
    ("Republic of China", 1938, 1942, [("Republic of China", 1937), (73, 34.5, 97, 50)], ["Communist Party of China", USSR]), ("Italian Africa", 1941, 1942, [("Italian Africa", 1940), (9, 19, 25.5, 34)], ["Nazi Germany"]),
    ("Kingdom of Iceland", 1940, 1943, ("Kingdom of Iceland", 1939), [UK, US]), ("Republic of Iceland", 1944, 1945, ("Republic of Iceland", 1946), [US]), ("Greenland", 1941, 1945, ("Greenland", 1940), [US]),
    ("Pahlavi Dynasty", 1942, 1946, ("Pahlavi Dynasty", 1941), [BCE, UK, USSR]), ("Kingdom of Iraq", 1943, 1946, ("Kingdom of Iraq", 1942), [UK]),
    ("Kingdom of Italy", 1944, 1944, [("Kingdom of Italy", 1945), (6, 35, 19, 48)], []),
    # ---- after 1945
    ("Czechoslovakia", 1945, 1946, ("Czechoslovakia", 1947), "*"), ("Czechoslovakia", 1969, 1992, ("Czechoslovakia", 1968), "*"),
    ("Republic of Poland", 1945, 1952, ("Republic of Poland", 1953), "*"), ("Hungary", 1945, 1946, ("Hungary", 1947), "*"),
    ("Kingdom of Romania", 1945, 1946, ("Kingdom of Romania", 1947), "*"), ("Kingdom of Bulgaria", 1945, 1946, ("People's Republic of Bulgaria", 1947), "*"), ("Second Republic of Austria", 1945, 1949, ("Second Republic of Austria", 1950), "*"),
    ("Republic of China", 1946, 1947, ("People's Republic of China", 1950), [USSR]), ("Japan", 1946, 1952, ("Japan", 1953), [US]), ("British Empire", 1947, 1947, ("British Empire", 1948), []),
    ("Federal Republic of Germany", 1949, 1949, ("Federal Republic of Germany", 1950), [US, UK, "French Fourth Republic"]),
    ("French Africa", 1900, 1957, [("French Indochina", 1950), (40, -25, 65, -5)], ["French Indochina"]), ("New Caledonia", 1900, 1957, [("French Indochina", 1950), (150, -30, 180, -10)], ["French Indochina"]),
    ("Republic of Vietnam", 1967, 1972, ("Republic of Vietnam", 1966), [US]), ("Republic of Afghanistan", 1979, 1986, ("Republic of Afghanistan", 1978), [USSR, "Afghanistan"]), ("Republic of Afghanistan", 1987, 1989, ("Republic of Afghanistan", 1978), [USSR, "Afghanistan Mujahideen"]),
    ("Republic of El Salvador", 1979, 1991, ("Republic of El Salvador", 1978), []), ("Lebanon", 1983, 1986, ("Lebanon", 1982), ["State of Israel"]), ("Iraqi Republic", 2006, 2012, ("Iraqi Republic", 2005), [US]),
    ("Palestinian territories", 1967, 2012, [("Kingdom of Jordan", 1966), "-", ("Kingdom of Jordan", 1968)], ["State of Israel"]), ("Palestinian territories", 1967, 2012, [("United Arab Republic", 1966), (34.2, 31.2, 34.6, 31.65)], ["State of Israel"]),
    ("Belize", 1982, 1982, ("Belize", 1983), [BCE]), ("Vanuatu", 1981, 1982, ("Vanuatu", 1983), ["New Hebrides"]), ("Sultanate of Brunei", 1985, 1986, ("Sultanate of Brunei", 1987), [BCE]),
    ("People's Republic of China", 1998, 1999, [("People's Republic of China", 2000), (113.8, 22, 114.6, 22.7)], [BCE]), ("East Timor", 2003, 2005, ("East Timor", 2006), ["Republic of Indonesia"]),
    ("Serbia-Montenegro", 2000, 2005, ("Kosovo", 2006), ["Kosovo"]), ("Republic of Serbia", 2006, 2007, ("Kosovo", 2006), ["Kosovo"]), ("South Sudan", 2012, 2012, ("South Sudan", 2014), ["Republic of Sudan"]),
]

# Wikipedia pages of names that the source does not have
WIKI = {"Kingdom of Odoacer": "Odoacer", "Zubayrid Caliphate": "Abd Allah ibn al-Zubayr", "Cossack Hetmanate": "Cossack Hetmanate", "Dalmatia": "Julius Nepos", "Comoros": "Comoros",
        "Dutch Guiana": "Surinam (Dutch colony)", "British West Africa": "British West Africa", "British Nigeria": "Colonial Nigeria", "Commonwealth of Liberia": "Commonwealth of Liberia",
        "French Santo Domingo": "Era de Francia", "Mandatory Iraq": "Mandatory Iraq", "Eastern Jin": "Eastern Jin dynasty", "Palestinian territories": "Palestinian territories"}


def km2(g):
    """area on the globe in km2"""
    import numpy as np
    import shapely
    t = 0
    for p in shapely.get_parts(g):
        if p.geom_type != "Polygon":
            continue
        for k, r in enumerate([p.exterior, *p.interiors]):
            c = np.radians(np.asarray(r.coords))
            a = abs(((c[1:, 0] - c[:-1, 0]) * (2 + np.sin(c[1:, 1]) + np.sin(c[:-1, 1]))).sum()) * 6371.0072 ** 2 / 2
            t += -a if k else a
    return t


def polygons(g):
    import shapely
    ps = [p for q in shapely.get_parts(shapely.make_valid(g)) for p in shapely.get_parts(q) if p.geom_type == "Polygon" and p.area > 1e-5]
    return shapely.union_all(ps) if ps else shapely.Polygon()


def apply(rows, last=2012):
    """rows: dicts with n, a, b (years), g (shapely geometry), w, m, s"""
    import shapely
    src = [dict(r) for r in rows]
    wiki = {r["n"]: r["w"] for r in src if r["w"]}

    def region(spec):
        if isinstance(spec, tuple) and isinstance(spec[0], str):
            hit = [r["g"] for r in src if r["n"] == spec[0] and r["a"] <= spec[1] <= r["b"]]
            if not hit:
                raise SystemExit(f"no land for {spec}: " + str(sorted((r["a"], r["b"]) for r in src if r["n"] == spec[0])[:40]))
            return shapely.union_all(hit)
        if isinstance(spec, tuple):
            return shapely.box(*spec)
        out, minus = None, False
        for s in spec:
            if s == "-":
                minus = True
                continue
            g = region(s)
            out = g if out is None else out.difference(g) if minus else out.intersection(g)
            minus = False
        return polygons(out)

    def cut(a, b, want):
        """split the records that `want` picks so that none crosses the edge of a..b"""
        for r in list(rows):
            if want(r) and r["a"] <= b and r["b"] >= a:
                if r["a"] < a:
                    rows.append({**r, "b": a - 1}); r["a"] = a
                if r["b"] > b:
                    rows.append({**r, "a": b + 1}); r["b"] = b

    def change(r, g):
        r["g"], r["s"] = g, km2(g)

    for old, a, b, new, *box in RENAME:
        cut(a, b, lambda r: r["n"] == old)
        n = 0
        for r in [r for r in rows if r["n"] == old and a <= r["a"] and r["b"] <= b]:
            if box:
                part = polygons(r["g"].intersection(shapely.box(*box[0])))
                if part.is_empty:
                    continue
                rest = polygons(r["g"].difference(shapely.box(*box[0])))
                if not rest.is_empty:
                    k = dict(r); change(k, rest); rows.append(k)
                change(r, part)
            r["n"], r["w"], r["m"] = new, wiki.get(new) or WIKI.get(new, ""), ""
            n += 1
        if not n:
            print("  RENAME did nothing:", old, a, b, new)

    for to, a, b, spec, frm in GIVE:
        R = region(spec)
        shapely.prepare(R)
        near = lambda r: r["n"] == to or R.intersects(r["g"])
        cut(a, b, near)
        now = [r for r in rows if r["a"] >= a and r["b"] <= b and near(r)]
        years = sorted({a, *(r["a"] for r in now), *(r["b"] + 1 for r in now)} - {b + 1})
        for y0, y1 in zip(years, years[1:] + [b + 1]):
            cut(y0, y1 - 1, near)
        now = [r for r in rows if r["a"] >= a and r["b"] <= b and near(r)]
        took = 0
        for y0, y1 in zip(years, years[1:] + [b + 1]):
            here = [r for r in now if r["a"] == y0]
            mine = [r for r in here if r["n"] == to]
            loses = [r for r in here if r["n"] != to and (frm == "*" or r["n"] in frm)]
            keep = [r["g"] for r in here if r["n"] != to and r not in loses]
            get = polygons(R.difference(shapely.union_all(keep))) if keep else R
            for r in loses:
                rest = polygons(r["g"].difference(get))
                old = r["g"].area
                parts = list(shapely.get_parts(rest))
                bits = [p for p in parts if p.area < .12 and p.distance(get) < .02 and old > 1 and not any(p.equals(q) for q in shapely.get_parts(r["g"]))]
                if bits:   # slivers between two slightly different versions of the same border
                    get = polygons(shapely.union_all([get, *bits]))
                    rest = shapely.union_all([p for p in parts if not any(p is q for q in bits)])
                if rest.area != old:
                    took += old - rest.area
                    if rest.is_empty:
                        rows.remove(r)
                    else:
                        change(r, rest)
            g = polygons(shapely.union_all([get, *(r["g"] for r in mine)]))
            if g.is_empty:
                continue
            for r in mine:
                rows.remove(r)
            k = {"n": to, "a": y0, "b": y1 - 1, "w": wiki.get(to) or WIKI.get(to, ""), "m": mine[0]["m"] if mine else "", "g": None, "s": 0}
            change(k, g); rows.append(k)
        if frm and took < .02:
            print("  GIVE took nothing:", to, a, b, spec, frm if frm != "*" else "")
    return rows
