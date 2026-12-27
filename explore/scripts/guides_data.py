"""Hand-written travel guides for Explore 2 (researched with AI from public sources, Dec 2026).
Short, practical, and marked as estimates on the card. Fields (all optional):
  cash   : (level, text)  level = "high" (carry cash) | "medium" | "low" (cards almost everywhere)
  atm    : typical fee for foreign cards / tips
  qr     : QR / wallet payments a visitor can actually use
  ride   : ride-hailing and taxi apps
  apps   : other local apps worth installing
  stay   : booking-site note (overrides the regional default)
  airport: (IATA code, how to get to the city)
  events : [(months, name, kind)]  kind = festival | nightlife | culture | sport
"""

G = {}
def g(id, **kw): G[id] = kw

# ---------------- Southeast Asia ----------------
g("THA", cash=("medium", "Cards work in malls, hotels and chains; markets, street food and songthaews are cash."),
  atm="Thai ATMs charge foreign cards THB 220–250 per withdrawal. Take out larger amounts at once.",
  qr="Thai QR (PromptPay) is everywhere but needs a Thai bank account. Visitors can use the TrueMoney Wallet (sign up with a passport, top up by card), or Alipay+ wallets and WeChat Pay where shops show the sign.",
  ride="Grab, Bolt (often cheaper), inDrive. Metered taxis in Bangkok: insist on the meter.",
  apps="LINE (chat, used by businesses), LINE MAN or Grab Food (food delivery), Bolt Food, 12Go (buses, trains, ferries).",
  airport=("BKK", "Airport Rail Link to Phaya Thai in 26 min (THB 45). Don Mueang (DMK): SRT Red Line or bus A1/A2 to the BTS."),
  events=[("Apr", "Songkran (water festival, Thai New Year)", "festival"), ("Nov", "Loy Krathong and Yi Peng lanterns", "festival"),
          ("monthly", "Full Moon Party, Koh Phangan", "nightlife")])
g("VNM", cash=("high", "Cash for street food, markets and small hotels; cards in cities, tourist restaurants and hotels."),
  atm="VND 20,000–110,000 per withdrawal depending on the bank; limits are often VND 3–5 million.",
  qr="VietQR is everywhere but needs a Vietnamese bank account. Visitors mostly pay cash or by card.",
  ride="Grab, Xanh SM (electric taxis and bikes), Be. Motorbike taxis on all three.",
  apps="Zalo (local chat), GrabFood or ShopeeFood, Vexere (buses), 12Go.",
  airport=("SGN", "Bus 109 to Ben Thanh (VND 20,000) or Grab (~VND 150,000). Hanoi (HAN): bus 86 to the Old Quarter or Grab."),
  events=[("Jan/Feb", "Tết (Lunar New Year)", "festival"), ("Sep", "Mid-Autumn Festival", "festival"), ("monthly", "Hoi An lantern full moon nights", "culture")])
g("KHM", cash=("high", "US dollars and riel are both used; prices often in USD, change in riel. Bring clean, untorn dollar notes."),
  atm="Most ATMs give US dollars and charge USD 4–6 per withdrawal.",
  qr="KHQR (Bakong) and ABA Pay are everywhere for locals; visitors need a Cambodian bank account, so carry cash.",
  ride="PassApp and Grab for tuk-tuks and cars.",
  apps="Telegram (widely used by businesses), Nham24 or foodpanda, BookMeBus.",
  airport=("KTI", "Phnom Penh's new Techo airport is far out: airport bus or taxi (~USD 30–35). Siem Reap (SAI): shuttle bus or taxi."),
  events=[("Apr", "Khmer New Year", "festival"), ("Oct/Nov", "Water Festival (Bon Om Touk)", "festival")])
g("LAO", cash=("high", "Cash country. Kip, but Thai baht and US dollars are accepted in tourist areas."),
  atm="LAK 20,000–40,000 per withdrawal; limits only LAK 1–2.5 million, so you may need several.",
  qr="BCEL OnePay QR is common; it needs a Lao account (some Thai bank apps work across the border).",
  ride="LOCA (Vientiane, Luang Prabang). Otherwise tuk-tuks, agree the price first.",
  apps="WhatsApp and LINE; 12Go for buses and the Laos-China railway (tickets sell out, book early).",
  airport=("VTE", "No train: taxi counter (~LAK 150,000) or LOCA."),
  events=[("Apr", "Pi Mai (Lao New Year)", "festival"), ("Oct", "Boun Ok Phansa and boat racing", "festival")])
g("MMR", cash=("high", "Cash, ideally crisp US dollar notes to exchange. Cards and ATMs are unreliable."),
  atm="ATMs exist in Yangon and Mandalay but often fail with foreign cards.",
  qr="KBZPay and Wave Money are for locals.",
  ride="Grab in Yangon. Check travel warnings before any trip.",
  airport=("RGN", "Taxi to downtown Yangon, 45–90 min."))
g("MYS", cash=("low", "Cards and contactless almost everywhere; small stalls and night markets prefer cash."),
  atm="Malaysian banks usually charge no local fee.",
  qr="DuitNow QR is everywhere. Visitors can sign up for Touch 'n Go eWallet with a passport (needs a Malaysian SIM). GrabPay also works.",
  ride="Grab, inDrive, AirAsia MOVE.",
  apps="Touch 'n Go (also tolls and transit), GrabFood or foodpanda, Moovit, easybook (buses).",
  airport=("KUL", "KLIA Ekspres train to KL Sentral in 28 min (MYR 55)."),
  events=[("Jan/Feb", "Thaipusam at Batu Caves", "festival"), ("Jan/Feb", "Chinese New Year in Penang", "festival")])
g("SGP", cash=("low", "Cards, phones and contactless everywhere, even most hawker centres."),
  atm="Usually no local fee.",
  qr="SGQR / PayNow need a local account; Alipay+ and WeChat Pay accepted widely. Tapping a card is easiest.",
  ride="Grab, Gojek, TADA, CDG Zig (taxis), Ryde.",
  apps="Tap a contactless Visa/Mastercard on MRT and buses (SimplyGo). SG Arrival Card app for entry.",
  airport=("SIN", "MRT from Changi to the city in ~35 min, or taxi ~SGD 25–35."),
  events=[("Sep/Oct", "Formula 1 Singapore Grand Prix", "sport"), ("Jan/Feb", "Chinese New Year, Chinatown", "festival")])
g("IDN", cash=("medium", "Cash for warungs and small shops; cards in hotels, malls and tourist Bali."),
  atm="Usually no or a small local fee; limits IDR 2.5–5 million. Use bank ATMs (BCA, Mandiri, BNI) to avoid skimmers.",
  qr="QRIS is everywhere. Some foreign wallets now pay QRIS (Alipay+ partners, Thai, Malaysian, Singapore and Japanese bank apps); otherwise cash.",
  ride="Gojek, Grab, Maxim, inDrive. Bluebird taxis are reliable.",
  apps="WhatsApp (everyone), GoFood or GrabFood, Traveloka (flights, trains, ferries).",
  stay="Agoda and Traveloka are usually cheapest; Booking is strong in Bali.",
  airport=("DPS", "Bali: no train; Grab or Gojek pickup zone, or airport taxi (~IDR 200,000 to Kuta). Jakarta (CGK): Soekarno-Hatta airport train to the city."),
  events=[("Mar", "Nyepi (Bali day of silence: airport closes)", "culture"), ("Aug", "Independence Day (17 Aug)", "festival")])
g("PHL", cash=("high", "Cash outside malls, hotels and big restaurants. Small notes are hard to change."),
  atm="Most banks charge PHP 250 per withdrawal; limits PHP 10,000–20,000.",
  qr="GCash and Maya need a Philippine SIM; passport verification is possible but often fiddly.",
  ride="Grab, JoyRide, Angkas and JoyRide motorbike taxis (Manila, Cebu).",
  apps="GCash, Klook (island hopping), 12Go (ferries).",
  airport=("MNL", "No train: Grab or yellow airport taxis; allow 1–2 hours for traffic."),
  events=[("Jan", "Sinulog (Cebu) and Ati-Atihan (Kalibo)", "festival"), ("Dec", "Christmas season (from September)", "culture")])
g("BRN", cash=("medium", "Cards in malls and hotels; cash elsewhere. Singapore dollars are accepted 1:1."),
  ride="Dart (local ride app).", airport=("BWN", "Taxi or Dart, ~15 min to Bandar Seri Begawan."))
g("TLS", cash=("high", "US dollars in cash. Very few card terminals."), atm="Few ATMs, mostly in Dili.",
  airport=("DIL", "Taxi to Dili, 10–15 min."))

# ---------------- East Asia ----------------
g("CHN", cash=("low", "Phones run everything. Keep some cash anyway: many shops still accept it."),
  atm="Bank of China and ICBC ATMs take foreign cards; fees vary.",
  qr="Alipay and WeChat Pay both accept foreign Visa/Mastercard after passport verification. No fee under CNY 200; ~3% above.",
  ride="DiDi (inside Alipay and WeChat, in English); Amap also books taxis.",
  apps="WeChat (chat, payments, mini-apps), Alipay, Amap or Apple Maps (Google is blocked), Trip.com (trains, hotels), 12306 (official trains). Google, WhatsApp and Instagram need roaming data or a VPN.",
  stay="Trip.com covers the most hotels; some hotels can't take foreign guests.",
  airport=("PEK", "Airport Express to Dongzhimen in 20 min. Shanghai (PVG): Maglev to Longyang Road in 8 min."),
  events=[("Jan/Feb", "Spring Festival (Chinese New Year)", "festival"), ("Jan/Feb", "Harbin Ice Festival", "festival"), ("Oct", "Golden Week (very crowded)", "culture")])
g("JPN", cash=("medium", "Cards now widely accepted; small restaurants, shrines and rural places can be cash only."),
  atm="7-Eleven (Seven Bank) and Japan Post ATMs take foreign cards; a small fee per withdrawal.",
  qr="PayPay needs a Japanese bank card. Suica or PASMO (iPhone/Apple Wallet or Welcome Suica) pay transit and convenience stores.",
  ride="GO (taxis), Uber (mostly taxis), DiDi, S.RIDE.",
  apps="Google Maps works well, LINE (chat), Japan Transit Planner, SmartEX (shinkansen booking), Visit Japan Web (arrival).",
  stay="Booking and Agoda for hotels; Rakuten Travel and Jalan have more ryokan.",
  airport=("HND", "Haneda: Keikyu line or Tokyo Monorail, 15–30 min. Narita (NRT): Narita Express or Skyliner, ~40–60 min."),
  events=[("Mar/Apr", "Cherry blossom season", "culture"), ("Jul", "Gion Matsuri, Kyoto", "festival"), ("Aug", "Obon and summer fireworks", "festival")])
g("KOR", cash=("low", "Cards and phones almost everywhere; markets and street food may want cash."),
  atm="ATMs marked 'Global' take foreign cards; KRW 3,000–4,000 per withdrawal is common.",
  qr="Local apps need a Korean ID. Tap a card; get a T-money or WOWPASS card for transit.",
  ride="Kakao T (taxis, takes foreign cards), Uber (UT, mostly taxis), TADA.",
  apps="Naver Map or KakaoMap (Google gives no walking or driving directions), KakaoTalk, Papago (translation), Korail Talk.",
  stay="Agoda and Booking; Yanolja and Yeogi for local motels.",
  airport=("ICN", "AREX train to Seoul Station in 43–60 min, or airport limousine buses."),
  events=[("Sep/Oct", "Chuseok (harvest holiday)", "culture"), ("Apr", "Cherry blossoms, Jinhae", "festival"), ("Jul", "Boryeong Mud Festival", "festival")])
g("TWN", cash=("medium", "Night markets and small eateries are cash; cards in shops and hotels."),
  atm="Usually small or no local fee at 7-Eleven / bank ATMs.",
  qr="LINE Pay and JKOPAY need a Taiwanese account. EasyCard pays MRT, buses and 7-Eleven.",
  ride="Uber, 55688 (Taiwan Taxi), LINE GO.",
  apps="Google Maps works; LINE (chat), Taiwan Railway and THSR apps.",
  airport=("TPE", "Taoyuan Airport MRT to Taipei Main Station in 35–50 min."),
  events=[("Feb/Mar", "Lantern Festival (Pingxi sky lanterns)", "festival"), ("Jun", "Dragon Boat Festival", "festival")])
g("MNG", cash=("medium", "Cards in Ulaanbaatar; cash everywhere outside the capital."),
  ride="UBCab in Ulaanbaatar.", airport=("UBN", "New airport is 50 km out: taxi or shuttle bus, ~1 hour."),
  events=[("Jul", "Naadam (wrestling, archery, horse racing)", "festival")])

# ---------------- South Asia ----------------
g("IND", cash=("medium", "UPI phone payments everywhere; cards in cities; cash for small vendors and rickshaws."),
  atm="Most banks charge INR 0–250 per withdrawal; limits often INR 10,000.",
  qr="UPI is everywhere. Visitors from some countries can use UPI One World (passport + top-up wallet) or Cheq; otherwise cash.",
  ride="Uber, Ola, Rapido (bikes and autos), inDrive, Namma Yatri (Bengaluru).",
  apps="WhatsApp, Zomato or Swiggy (food), IRCTC (trains), MakeMyTrip, redBus.",
  stay="MakeMyTrip and Agoda are strong; Booking in big cities.",
  airport=("DEL", "Delhi: Airport Express metro to New Delhi in 20 min. Mumbai (BOM): taxi, Uber or Ola."),
  events=[("Mar", "Holi", "festival"), ("Oct/Nov", "Diwali", "festival"), ("Dec", "New Year in Goa", "nightlife")])
g("LKA", cash=("medium", "Cash for tuk-tuks, small shops and guesthouses; cards in hotels."),
  atm="About LKR 800–1,000 per withdrawal at many banks.",
  ride="PickMe (best for tuk-tuks), Uber.",
  apps="WhatsApp, PickMe Food or Uber Eats, ETA app or website before arrival.",
  airport=("CMB", "Taxi or PickMe to Colombo, ~1 hour on the expressway."),
  events=[("Jul/Aug", "Esala Perahera, Kandy", "festival"), ("Apr", "Sinhala and Tamil New Year", "festival")])
g("NPL", cash=("high", "Cash country outside Thamel hotels and shops."),
  atm="About NPR 500 per withdrawal, limits NPR 25,000–35,000.",
  ride="Pathao, inDrive.",
  airport=("KTM", "Taxi or Pathao to Thamel, 20–40 min."),
  events=[("Oct", "Dashain", "festival"), ("Oct/Nov", "Tihar", "festival")])
g("MDV", cash=("low", "Resorts bill cards in US dollars; local islands use rufiyaa or dollars."),
  airport=("MLE", "Ferries to Malé every 10 min; resorts arrange speedboats or seaplanes."))

# ---------------- Middle East & North Africa ----------------
g("ARE", cash=("low", "Cards and phones everywhere."), atm="Usually no local fee.",
  ride="Careem, Uber (both also book RTA taxis), Yango.",
  apps="Careem (rides, food), Talabat (food), RTA Dubai (Nol card for metro).",
  airport=("DXB", "Dubai Metro red line from Terminals 1 and 3 to the city, or taxi."),
  events=[("Dec–Feb", "Dubai Shopping Festival", "culture"), ("Nov/Dec", "Abu Dhabi Formula 1", "sport")])
g("SAU", cash=("low", "Cards and phones almost everywhere."), ride="Uber, Careem, Jeeny, Bolt.",
  apps="Nusuk (Umrah/Islamic sites), Absher (visitors' e-services), Jahez or HungerStation (food).",
  airport=("RUH", "Riyadh Metro to the city, or taxi."),
  events=[("Oct–Mar", "Riyadh Season", "culture"), ("Dec", "MDLBEAST Soundstorm", "nightlife")])
g("TUR", cash=("medium", "Cards widely accepted; cash for bazaars, dolmuş and small cafés."),
  atm="Fees vary a lot; state banks (Ziraat, Vakıf, Halkbank) are usually cheapest. Avoid Euronet.",
  ride="BiTaksi, Uber (books yellow taxis in Istanbul).",
  apps="Istanbulkart for transit, Yemeksepeti or Getir (food), Obilet (buses).",
  airport=("IST", "M11 metro to Gayrettepe, Havaist buses, or taxi. Sabiha Gökçen (SAW): M4 metro."),
  events=[("Apr", "Istanbul Tulip Festival", "culture"), ("Jun–Sep", "Bodrum beach clubs", "nightlife")])
g("EGY", cash=("high", "Cash for most things; cards in hotels and chains. Tips (baksheesh) expected."),
  atm="Usually small fees; use bank ATMs.", ride="Uber, Careem, inDrive, DiDi.",
  apps="Talabat (food), Go Bus.", airport=("CAI", "Uber or Careem from the pick-up zone, or the hotel's transfer."),
  events=[("Feb and Oct", "Sun Festival, Abu Simbel (22 Feb, 22 Oct)", "culture")])
g("MAR", cash=("high", "Cash for medinas, taxis and souks; cards in hotels and bigger restaurants."),
  atm="Usually no local fee at big banks.", ride="inDrive, Heetch, Yango. Petit taxis: insist on the meter.",
  apps="ONCF (trains), CTM (buses), Glovo (food).",
  airport=("RAK", "Bus 19 to Jemaa el-Fnaa, or taxi (agree the price). Casablanca (CMN): train to the city."),
  events=[("Jun", "Gnaoua World Music Festival, Essaouira", "festival")])
g("JOR", cash=("medium", "Cash for taxis and small shops; cards in hotels."), ride="Uber, Careem, Jeeny.",
  apps="Jordan Pass (visa and sights in one)", airport=("AMM", "Airport Express bus to Amman, or taxi (~JOD 22)."))
g("ISR", cash=("low", "Cards everywhere."), ride="Gett, Yango.", apps="Moovit, Rav-Kav card for transit, Wolt (food).",
  airport=("TLV", "Train to Tel Aviv in ~20 min (not on Shabbat)."))
g("QAT", cash=("low", "Cards everywhere."), ride="Uber, Careem, Karwa taxis.",
  airport=("DOH", "Doha Metro red line from the airport."))
g("TUN", cash=("high", "Cash; the dinar can't be taken out of the country, so change only what you need."),
  ride="Bolt, inDrive.", airport=("TUN", "Taxi to the centre of Tunis (agree or use the meter), ~20 min."))

# ---------------- Europe ----------------
EU_ATM = "Bank ATMs usually charge nothing locally. Avoid Euronet and other private ATMs, and always decline their conversion."
g("FRA", cash=("low", "Cards and contactless everywhere, even for small amounts."), atm=EU_ATM,
  ride="Uber, Bolt, Heetch, G7 (taxis), FreeNow.", apps="SNCF Connect (trains), Citymapper, Bonjour RATP.",
  airport=("CDG", "RER B to central Paris in 35 min, or the 'Roissybus'. Taxis have a fixed fare to the city."),
  events=[("Jun", "Fête de la Musique (21 Jun)", "festival"), ("Jul", "Bastille Day (14 Jul)", "festival"), ("May", "Cannes Film Festival", "culture")])
g("ESP", cash=("low", "Cards and contactless everywhere."), atm=EU_ATM,
  ride="Uber, Cabify, Bolt, FreeNow.", apps="Renfe (trains), Citymapper, Bizum is local only.",
  airport=("MAD", "Metro line 8 or Cercanías C1 to the centre. Barcelona (BCN): Aerobús or R2 Nord train."),
  events=[("Mar", "Las Fallas, Valencia", "festival"), ("Apr", "Semana Santa, Seville", "culture"), ("Jul", "San Fermín, Pamplona", "festival"), ("Jun–Sep", "Ibiza club season", "nightlife")])
g("ITA", cash=("low", "Cards almost everywhere; some bars and small shops prefer cash."), atm=EU_ATM,
  ride="FreeNow, itTaxi, Uber (mostly taxis and black cars).", apps="Trenitalia and Italo (trains), Moovit.",
  airport=("FCO", "Leonardo Express to Roma Termini in 32 min. Milan (MXP): Malpensa Express."),
  events=[("Feb", "Venice Carnival", "festival"), ("Jul/Aug", "Palio di Siena", "festival")])
g("GBR", cash=("low", "Contactless everywhere; some places no longer take cash."), atm="Free bank ATMs everywhere ('free cash withdrawals').",
  ride="Uber, Bolt, FreeNow, Addison Lee.", apps="Citymapper, Trainline, TfL Go. Tap a contactless card on the Tube.",
  airport=("LHR", "Elizabeth line or Piccadilly line to central London; Heathrow Express to Paddington in 15 min."),
  events=[("Aug", "Edinburgh Festival Fringe", "culture"), ("Aug", "Notting Hill Carnival", "festival"), ("Jun", "Glastonbury", "festival")])
g("DEU", cash=("medium", "Germany still loves cash: some cafés, bakeries and bars take no cards."), atm=EU_ATM,
  ride="Uber, Bolt, FreeNow.", apps="DB Navigator (trains, Deutschlandticket), Too Good To Go.",
  airport=("FRA", "S-Bahn S8/S9 to Frankfurt centre in 15 min. Berlin (BER): FEX or S-Bahn."),
  events=[("Sep/Oct", "Oktoberfest, Munich", "festival"), ("Nov/Dec", "Christmas markets", "culture"), ("year-round", "Berlin club scene", "nightlife")])
g("GRC", cash=("medium", "Cards in towns; cash for islands, tavernas and kiosks."), atm=EU_ATM,
  ride="FreeNow, Uber (taxis), Bolt.", apps="Ferryhopper (ferries).",
  airport=("ATH", "Metro line 3 to Syntagma in ~40 min, or X95 bus."),
  events=[("Apr/May", "Orthodox Easter", "culture"), ("Jun–Sep", "Mykonos and Ios beach parties", "nightlife")])
g("AUT", cash=("medium", "Cards widely accepted; some cafés and huts are cash only."), atm=EU_ATM,
  ride="Uber, Bolt, FreeNow.", apps="ÖBB (trains), Wiener Linien.",
  airport=("VIE", "S-Bahn S7 or City Airport Train to Vienna."),
  events=[("Jan/Feb", "Vienna ball season", "culture"), ("Jul/Aug", "Salzburg Festival", "culture")])
g("NLD", cash=("low", "Cards everywhere; some shops are card only. Maestro/V Pay is fading, credit cards fine."), atm=EU_ATM,
  ride="Uber, Bolt.", apps="NS (trains), 9292 (transit). Tap your card in and out (OVpay).",
  airport=("AMS", "Train to Amsterdam Centraal in 15 min."),
  events=[("Apr", "King's Day (27 Apr)", "festival"), ("Oct", "Amsterdam Dance Event", "nightlife")])
g("PRT", cash=("low", "Cards widely accepted; MB Way is local only."), atm=EU_ATM + " Euronet charges are common in Lisbon.",
  ride="Uber, Bolt, FreeNow.", apps="CP (trains), Carris Metropolitana.",
  airport=("LIS", "Metro red line to the centre in ~20 min."),
  events=[("Jun", "Santo António (Lisbon) and São João (Porto)", "festival")])
g("HRV", cash=("low", "Croatia uses the euro; cards almost everywhere."), atm=EU_ATM,
  ride="Uber, Bolt.", apps="Jadrolinija (ferries), FlixBus.",
  airport=("ZAG", "Airport bus to Zagreb bus station. Split (SPU): shuttle bus."),
  events=[("Jul", "Ultra Europe, Split", "nightlife"), ("Jul/Aug", "Dubrovnik Summer Festival", "culture")])
g("POL", cash=("low", "Cards and BLIK everywhere."), atm="Bank ATMs (PKO, Pekao) are usually free. Avoid Euronet, decline conversion.",
  ride="Uber, Bolt, FreeNow, iTaxi.", apps="Jakdojade (transit), PKP Intercity, koleo (trains).",
  airport=("WAW", "Train S2/S3 to Warszawa Centralna in 25 min. Kraków (KRK): train to the main station."),
  events=[("Jul", "Open'er Festival, Gdynia", "festival"), ("Dec", "Kraków Christmas market", "culture")])
g("CZE", cash=("low", "Cards everywhere; Czech koruna, not the euro."), atm=EU_ATM,
  ride="Bolt, Uber, Liftago.", apps="PID Lítačka (Prague transit), IDOS (connections).",
  airport=("PRG", "Airport Express bus or bus 119 + metro to Prague."),
  events=[("May", "Prague Spring music festival", "culture"), ("Jul", "Colours of Ostrava", "festival")])
g("HUN", cash=("low", "Cards everywhere; forint, not the euro."), atm=EU_ATM,
  ride="Bolt, Főtaxi (Uber isn't in Hungary).", apps="BudapestGO (transit).",
  airport=("BUD", "Bus 100E to the centre in ~40 min."),
  events=[("Aug", "Sziget Festival, Budapest", "festival"), ("year-round", "Budapest ruin bars", "nightlife")])
g("CHE", cash=("low", "Cards and TWINT everywhere; Swiss francs, euros sometimes accepted at a poor rate."), atm="Usually no local fee.",
  ride="Uber, Go! taxi.", apps="SBB Mobile (trains), MeteoSwiss.",
  airport=("ZRH", "Train to Zürich HB in 10 min."),
  events=[("Feb/Mar", "Basel Fasnacht", "festival"), ("Jul", "Montreux Jazz Festival", "culture")])
g("DNK", cash=("low", "Card country; some shops take no cash."), atm="Usually no local fee.",
  ride="Dantaxi, Viggo, Uber (limited).", apps="DOT Tickets, Rejseplanen.",
  airport=("CPH", "Metro M2 to the centre in 15 min."), events=[("Jun/Jul", "Roskilde Festival", "festival")])
g("IRL", cash=("low", "Contactless everywhere."), atm=EU_ATM,
  ride="FreeNow, Uber (taxis), Bolt.", apps="TFI Live, Leap card.",
  airport=("DUB", "Aircoach or Dublin Express buses to the city in ~30 min."), events=[("Mar", "St Patrick's Day (17 Mar)", "festival")])
g("SWE", cash=("low", "Practically cashless; many places refuse cash."), atm="Few ATMs, usually no local fee.",
  ride="Uber, Bolt.", apps="SL (Stockholm), SJ (trains).",
  airport=("ARN", "Arlanda Express to Stockholm in 20 min, or commuter train."), events=[("Jun", "Midsummer", "festival")])
g("BEL", cash=("low", "Cards everywhere."), atm=EU_ATM, ride="Uber, Bolt, Heetch.", apps="SNCB (trains), STIB.",
  airport=("BRU", "Train to Brussels Central in 17 min."), events=[("Jul", "Tomorrowland", "nightlife")])
g("GEO", cash=("medium", "Cards in Tbilisi and Batumi; cash in the regions."), atm="Usually a small fee; Bank of Georgia and TBC ATMs everywhere.",
  ride="Bolt, Yandex Go, Maxim.", apps="Glovo or Wolt (food).",
  airport=("TBS", "Bus 337 or Bolt to Tbilisi, ~30 min."), events=[("year-round", "Tbilisi techno clubs (Bassiani)", "nightlife")])
g("RUS", cash=("high", "Visa and Mastercard cards from abroad do not work in Russia (sanctions): bring cash (euros or dollars) to exchange."),
  atm="Foreign cards don't work.", ride="Yandex Go.", apps="Yandex Maps, Yandex Go.",
  stay="Booking and Airbnb left in 2022; local sites only.",
  airport=("SVO", "Aeroexpress train to Moscow in ~35 min."))

# ---------------- Americas ----------------
g("USA", cash=("low", "Cards everywhere; tip 18–20% in restaurants."), atm="USD 3–5 per withdrawal plus your bank's fee.",
  ride="Uber, Lyft, Waymo (driverless, some cities).", apps="Transit, OpenTable, Yelp. ESTA before travel (visa-waiver passports).",
  stay="Booking, Expedia and Airbnb; hotel prices exclude tax.",
  airport=("JFK", "AirTrain + subway or LIRR to Manhattan, or yellow cab (flat fare)."),
  events=[("Jan–Feb", "Super Bowl", "sport"), ("Mar", "SXSW, Austin", "culture"), ("Aug/Sep", "Burning Man", "festival")])
g("MEX", cash=("medium", "Cash for markets, street food and taxis; cards in restaurants and hotels."),
  atm="MXN 30–150 per withdrawal; use bank ATMs inside branches.", ride="Uber, DiDi, inDrive.",
  apps="DiDi Food or Rappi, ADO (buses), WhatsApp.",
  airport=("MEX", "Authorised airport taxi (pay at the booth) or Uber from the pick-up zone."),
  events=[("Oct/Nov", "Día de Muertos", "festival"), ("Feb/Mar", "Carnival, Mazatlán and Veracruz", "festival")])
g("CAN", cash=("low", "Cards and contactless everywhere."), atm="CAD 2–5 at bank ATMs.",
  ride="Uber, Lyft.", apps="Transit, VIA Rail. eTA before flying in (visa-exempt passports).",
  airport=("YYZ", "UP Express train to Toronto Union in 25 min."), events=[("Jul", "Calgary Stampede", "festival"), ("Feb", "Québec Winter Carnival", "festival")])
g("BRA", cash=("low", "Cards and Pix everywhere; Pix needs a Brazilian account."), atm="Banco24Horas and bank ATMs charge ~BRL 20–25.",
  ride="Uber, 99, inDrive.", apps="iFood (food), Moovit, WhatsApp (everyone).",
  airport=("GRU", "Airport Express train + metro, or Uber, to São Paulo."), events=[("Feb/Mar", "Carnival (Rio, Salvador, Recife)", "festival"), ("Dec", "Réveillon (New Year), Copacabana", "nightlife")])
g("ARG", cash=("medium", "Foreign cards now get a fair rate; cash still common. Pay in pesos."),
  atm="ATMs are expensive (high fees, low limits). Cards or Western Union are usually better.",
  ride="Uber, Cabify, DiDi.", apps="Mercado Pago (local), Cabify.",
  airport=("EZE", "Tienda León bus or Uber to Buenos Aires, 45–60 min."), events=[("Feb/Mar", "Carnival, Gualeguaychú", "festival"), ("Nov", "Buenos Aires tango festivals", "culture")])
g("DOM", cash=("medium", "Cards in resorts; cash (pesos or dollars) elsewhere."), atm="About DOP 200–300 per withdrawal.",
  ride="Uber, inDrive.", apps="eTicket (entry form).", airport=("PUJ", "Resort transfer or taxi (fixed prices)."), events=[("Feb", "Carnival", "festival")])
g("COL", cash=("medium", "Cards in cities; cash for taxis and markets."), atm="COP 15,000–35,000 per withdrawal.",
  ride="Uber, DiDi, inDrive, Cabify.", apps="Rappi (food and more).",
  airport=("BOG", "Uber or the official taxi line, 30–60 min to central Bogotá."),
  events=[("Feb/Mar", "Barranquilla Carnival", "festival"), ("Aug", "Feria de las Flores, Medellín", "festival")])
g("PER", cash=("medium", "Cash in small towns and markets; cards in Lima and Cusco."), atm="Many banks charge PEN 15–20; BBVA and Interbank vary.",
  ride="Uber, Cabify, inDrive, DiDi.", apps="Machu Picchu tickets (official site), PeruRail and Inca Rail.",
  airport=("LIM", "Airport Express Lima bus or official taxi to Miraflores, ~45 min."), events=[("Jun", "Inti Raymi, Cusco (24 Jun)", "festival")])

# ---------------- Oceania & Africa ----------------
g("AUS", cash=("low", "Card country; surcharges of 1–2% on card payments are common."), atm="AUD 2–3 at many ATMs.",
  ride="Uber, DiDi, 13cabs.", apps="Opal (Sydney), Myki (Melbourne). ETA or eVisitor before travel.",
  airport=("SYD", "Airport Link train to Central in 13 min."), events=[("Dec", "New Year's Eve fireworks, Sydney", "festival"), ("Jan", "Australian Open", "sport")])
g("NZL", cash=("low", "Card country."), atm="Usually no local fee.", ride="Uber, Zoomy.",
  apps="NZeTA before travel; AT (Auckland transit).", airport=("AKL", "SkyDrive bus to the city, ~45 min."),
  events=[("Feb", "Waitangi Day (6 Feb)", "culture")])
g("ZAF", cash=("low", "Cards everywhere; keep small cash for car guards and tips."), atm="Use ATMs inside malls and banks.",
  ride="Uber, Bolt.", apps="Mr D or Uber Eats (food), Gautrain (Johannesburg).",
  airport=("JNB", "Gautrain to Sandton in 15 min. Cape Town (CPT): Uber or MyCiTi bus."), events=[("Apr/May", "Cape Town Jazz festival", "culture"), ("Apr", "AfrikaBurn, Tankwa Karoo", "festival")])
g("KEN", cash=("medium", "M-Pesa (mobile money) everywhere; visitors can get a Safaricom SIM with M-Pesa Global or Visitor's wallet."),
  ride="Uber, Bolt, Little.", apps="M-Pesa, Glovo (food). eTA before travel.",
  airport=("NBO", "Uber or taxi to Nairobi, 30–60 min."), events=[("Jul–Oct", "Great Migration, Maasai Mara", "culture")])
