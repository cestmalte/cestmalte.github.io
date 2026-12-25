#!/usr/bin/env python3
"""Checks data/borders.json against well known facts: who held a place in a year?   python3 -I check_borders.py DATA_DIR"""
import json, re, sys

FACTS = """
Prague 14.5 50 | 1920-1937 Czechoslovakia | 1945-1992 Czechoslovakia | 1993-2012 Czech | 1530-1805 Habsburg | 1806-1867 Austrian Empire
Bratislava 17.3 48.3 | 1920-1937 Czechoslovakia | 1945-1992 Czechoslovakia | 1993-2012 Slovakia
Warsaw 21 52.2 | 1580-1793 Polish-Lith | 1832-1914 Russian | 1920-1938 Polish | 1945-2012 Poland
Budapest 19.2 47.4 | 1000-1540 Hungary | 1550-1685 Ottoman | 1868-1918 Austria-Hungary | 1945-2012 Hungar
Bucharest 26.1 44.5 | 1320-1858 Wallachia | 1880-1947 Romania | 1948-2012 Romania
Sofia 23.3 42.7 | 1400-1877 Ottoman | 1878-2012 Bulgaria
Berlin 13.4 52.5 | 1702-1867 Prussia | 1871-1918 German Empire | 1920-1935 Weimar | 1950-1990 German Democratic | 1991-2012 Germany
Munich 11.6 48.1 | 1352-1870 Bavaria | 1920-1935 Weimar | 1949-2012 Germany
Cologne 7 50.9 | 1815-1867 Prussia | 1871-1918 German Empire | 1949-2012 Germany
Hanover 9.7 52.4 | 1815-1865 Hanover | 1871-1918 German Empire
Dresden 13.7 51 | 1500-1870 Saxony | 1949-1990 German Democratic
Konigsberg 20.6 54.6 | 1702-1867 Prussia | 1946-1991 Soviet | 1992-2012 Russian
Vienna 16.2 48.2 | 1300-1486 Habsburg | 1516-1805 Habsburg | 1806-1867 Austrian Empire | 1868-1918 Austria-Hungary | 1919-1937 Austria | 1945-2012 Austria
Brussels 4.4 50.8 | 1815-1829 Netherlands | 1831-1939 Belgium | 1945-2012 Belgium
Amsterdam 5 52.3 | 1582-1795 Dutch | 1815-1939 Netherlands | 1945-2012 Netherlands
Paris 2.3 48.8 | 510-720 Franks | 740-840 Franks | 990-1420 France | 1440-1791 France | 1805-1814 First French | 1815-1939 Franc|French | 1945-2012 French
Madrid -3.7 40.4 | 1520-1580 Spain | 1640-1931 Spain|Spanish | 1939-2012 Spain
Lisbon -9 39 | 1147-1580 Portugal | 1640-1925 Portug | 1976-2012 Portugal
Edinburgh -3.5 55.85 | 1050-1652 Alba|Scotland | 1662-1706 Scotland | 1707-1800 Great Britain | 1801-2012 United Kingdom
London -.2 51.6 | 1210-1644 England | 1662-1706 England | 1707-1800 Great Britain | 1801-2012 United Kingdom
Dublin -6.5 53.3 | 1801-1921 United Kingdom | 1922-2012 Irish|Éire
Rome 12.7 41.9 | -330--32 Roman Republic | -31-394 Roman Empire | 476-492 Odoacer | 493-535 Ostrogothic | 760-1798 Papal | 1814-1870 Papal | 1871-2012 Italy
Florence 11.3 43.8 | 1300-1571 Florence | 1572-1802 Tuscany | 1814-1858 Tuscany | 1861-1943 Italy
Naples 14.5 41 | 1300-1449 Naples | 1734-1805 Naples | 1815-1860 Two Sicilies | 1861-2012 Italy
Athens 23.7 38.15 | -31-394 Roman Empire | 1459-1821 Ottoman | 1830-1940 Hellenic|Greece | 1945-2012 Greece|Greek|Hellenic
Istanbul 28.6 41.2 | 400-1204 Roman|Byzantine | 1279-1452 Byzantine | 1453-1923 Ottoman | 1924-2012 Turkey
Belgrade 20.5 44.6 | 1460-1717 Ottoman | 1880-1918 Serbia | 1919-1940 Yugoslavia | 1946-1991 Yugoslavia | 1992-2012 Serbia
Pristina 21.1 42.6 | 1992-2007 Serbia | 2008-2012 Kosovo
Moscow 37.6 55.7 | 1330-1546 Moscow | 1547-1720 Russia | 1721-1916 Russian Empire | 1922-1991 Soviet | 1992-2012 Russian
Kiev 31.3 50.5 | 1600-1652 Polish-Lith | 1653-1661 Hetmanate | 1721-1916 Russian Empire | 1945-1991 Soviet | 1992-2012 Ukraine
Tallinn 25 59.2 | 1721-1916 Russian Empire | 1919-1939 Estonia | 1945-1991 Soviet | 1992-2012 Estonia
Helsinki 25 60.5 | 1530-1808 Swed | 1809-1916 Russian Empire | 1918-2012 Finland
Reykjavik -21 64.2 | 1918-1943 Iceland | 1944-2012 Iceland
Cairo 31.2 30 | -1500--1101 Egypt | -500--400 Achaemenid | -330--309 Macedonian | -300--171 Ptolemaic | -160--31 Ptolemaic | -29-260 Roman Empire | 682-691 Zubayrid | 1520-1798 Ottoman | 1922-1952 Egypt | 1973-2012 Egypt
Baghdad 44.4 33.3 | -330--310 Macedonian | 250-280 Sasanian | 300-630 Sasanian | 751-940 Abbasid | 1640-1917 Ottoman | 1920-1931 Iraq | 1932-1957 Iraq | 1960-2012 Iraq
Ramallah 35.2 31.95 | 1950-1957 Jordan | 1967-2012 Palestinian
Tehran 51.4 35.6 | -540--331 Achaemenid | -326--310 Macedonian | 250-640 Sasanian | 1510-1726 Safavid | 1788-1923 Qajar | 1924-1978 Pahlavi | 1979-2012 Iran
Jakarta 106.8 -6.4 | 1814-1942 Dutch | 1950-2012 Indonesia
Kabul 69.2 34.5 | 1926-2012 Afghan|Taliban
Delhi 77.1 28.6 | 1560-1771 Mughal | 1810-1858 East India | 1860-1946 Raj | 1947-2012 India
Lahore 74.3 31.5 | -326--303 Macedonian | 1560-1760 Mughal | 1947-2012 Pakistan
Beijing 116.4 40 | 1220-1293 Mongol | 1300-1360 Yuan | 1380-1640 Ming | 1650-1911 Qing | 1917-1937 Republic of China | 1950-2012 People's
Nanjing 118.8 32 | 317-420 Eastern Jin | 421-479 Liu Song | 1917-1937 Republic of China
Harbin 126.6 45.7 | 1650-1911 Qing | 1917-1931 Republic of China | 1946-1947 Republic of China | 1950-2012 People's
Seoul 127 37.5 | 940-1390 Goryeo | 1395-1897 Joseon | 1911-1945 Japan | 1948-2012 Republic of Korea
Tokyo 139.5 35.8 | 1602-1869 Tokugawa | 1870-1945 Empire of Japan | 1946-2012 Japan
Naha 128.1 26.55 | 1430-1871 Ryukyu | 1946-1972 United States | 1973-2012 Japan
HongKong 114.15 22.42 | 1946-1997 British | 1998-2012 People's
Saigon 106.7 11 | 1860-1940 Indochina | 1956-1975 Republic of Vietnam | 1976-2012 Vietnam
Hanoi 105.8 21 | 1956-1975 Democratic Republic of Vietnam | 1976-2012 Vietnam
Lagos 3.5 6.8 | 1900-1960 British Nigeria | 1961-2012 Nigeria
Juba 31.6 5 | 1956-2011 Republic of Sudan | 2012-2012 South Sudan
Moroni 43.35 -11.7 | 1976-2012 Comoros
Havana -82.3 22.9 | 1530-1870 Spanish | 1903-1959 Republic of Cuba | 1960-2012 Cuba
PortAuPrince -72.2 18.7 | 1807-1848 Haiti | 1859-2012 Haiti
MexicoCity -99.1 19.4 | 1460-1519 Aztec | 1522-1820 Spanish | 1822-2012 Mexic
Lima -76.8 -12 | 1545-1820 Spanish | 1840-2012 Peru
SaoPaulo -46.7 -23.5 | 1560-1821 Portug | 1822-2012 Brazil
Asuncion -57.3 -25.5 | 1811-2012 Paraguay
NewYork -74 41 | 1710-1775 British | 1776-2012 United States
SanSalvador -89.2 13.8 | 1920-2012 El Salvador
Sydney 150.8 -33.8 | 1800-1900 British | 1901-2012 Australia
"""

d = json.load(open(f"{sys.argv[1]}/borders.json"))
(sx, sy), (tx, ty) = d["scale"], d["translate"]
arcs = []
for a in d["arcs"]:
    x = y = 0
    o = []
    for dx, dy in a:
        x += dx; y += dy
        o.append((x * sx + tx, y * sy + ty))
    arcs.append(o)
boxes = {}


def inside(i, x, y):
    if i not in boxes:
        rs = [[p for k in ring for p in (arcs[k] if k >= 0 else arcs[~k][::-1])] for po in d["shapes"][i] for ring in po]
        boxes[i] = rs, [(min(p[1] for p in r), max(p[1] for p in r)) for r in rs]
    c = False
    for r, (lo, hi) in zip(*boxes[i]):
        if lo <= y <= hi:
            for (ax, ay), (bx, by) in zip(r, r[1:]):
                if (ay > y) != (by > y) and x < (bx - ax) * (y - ay) / (by - ay) + ax:
                    c = not c
    return c


bad = n = 0
for line in FACTS.strip().splitlines():
    head, *facts = re.split(r" \| ", line)
    name, x, y = head.split()
    held = [r for r in d["recs"] if inside(r[3], float(x), float(y))]
    for f in facts:
        a, b, want = re.match(r"(-?\d+)-(-?\d+) (.*)", f).groups()
        wrong = {}
        for yr in range(int(a), int(b) + 1):
            n += 1
            on = [r for r in held if r[1] <= yr <= r[2]]
            who = d["states"][min(on, key=lambda r: r[4])[0]][0] if on else "nobody"
            if not re.search(want, who):
                wrong.setdefault(who, []).append(yr)
        for who, ys in wrong.items():
            bad += len(ys)
            print(f"{name}: {who} {ys[0]} to {ys[-1]}, expected {want}")
print(f"{n} place-years checked, {bad} wrong")
sys.exit(bad > 0)
