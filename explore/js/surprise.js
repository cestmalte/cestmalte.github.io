/* v0.18.10: "Surprise me": a surprising place or story on the map it belongs to, instead of a random country with its best
   months. It opens the map, flies there and tells the story in the box the Night map's things to see use (css/history.css).
   Some stories come from the maps themselves (night, migrations, explorers, strange clocks), the others are in LIST.
   Nothing comes twice until you have seen everything (localStorage atlas.surprise.2 = what is still to come).
   Loaded after nightsights.js, migrations.js, explorers.js and history.js, before app.js.
   Facts checked 2026-12-28: Wikipedia and our own data (data/facts.json, data/landscape.json); figures of a story come from there.
   The stories added in v0.19.7 were each checked against two independent sources. */
window.SURPRISE = (() => {
  const esc = s => Card.esc(s);
  // m: the map, id: the country behind the button, ll + w: where to look and how many degrees fit into the free part of the map,
  // pin: a ring around a place that is hard to see, on: the countries with an outline (otherwise the one of the button), circle: degrees, globe: 1 = not on the flat map of phones, run: what the map has to do first
  // the earthquake map starts with an empty 1900: go to today as soon as it has loaded
  const allQuakes = (n = 0) => { if (cur?.m !== "quakes" || n > 60) return; if (QUAKES.state === "ready") QUAKES.at(null); else setTimeout(allQuakes, 150, n + 1); };
  const LIST = [
    // ---- borders ----
    { t: "Yesterday and tomorrow", sub: "The Diomede Islands", m: "timezone", ll: [-168.98, 65.77], w: 16, pin: 1, d: "Two islands in the Bering Strait, less than 4 km apart. One is American, the other Russian, and the date line runs between them. From one shore you look across at the next day: the clocks are 21 hours apart in winter." },
    { t: "The land nobody wants", sub: "Bir Tawil, between Egypt and Sudan", m: "plain", on: ["EGY", "SDN"], ll: [33.75, 21.87], w: 12, pin: 1, d: "There are two old border lines, from 1899 and 1902. Each country insists on the one that gives it a bigger piece of land by the sea, and that line leaves Bir Tawil to the other. So 2,060 km² of desert belong to no one." },
    { t: "A border through the front door", sub: "Baarle, Belgium and the Netherlands", m: "plain", id: "BEL", on: ["BEL", "NLD"], ll: [4.93, 51.44], w: 5, pin: 1, d: "22 pieces of Belgium lie inside the Netherlands here, and 7 pieces of the Netherlands lie inside or next to those. The border cuts through houses, shops and cafés." },
    { t: "An island that changes country", sub: "Pheasant Island, France and Spain", m: "plain", on: ["ESP", "FRA"], ll: [-1.77, 43.34], w: 7, pin: 1, d: "From February to July this small island in the Bidasoa river is Spanish, from August to January French. It has gone back and forth like that since the 17th century. Nobody lives on it." },
    { t: "Two borders from the sea", sub: "Uzbekistan and Liechtenstein", m: "plain", id: "UZB", on: ["UZB", "LIE"], ll: [64, 41.5], w: 34, d: "Many countries have no coast. Only two have nothing but neighbours without a coast: Uzbekistan and tiny Liechtenstein. From there you always cross at least two borders to reach the ocean." },
    { t: "Invaded by mistake", sub: "Liechtenstein, 2007", m: "service", id: "LIE", ll: [9.55, 47.15], w: 5, pin: 1, d: "In March 2007 about 170 Swiss soldiers got lost in the dark and the rain and marched more than a kilometre into Liechtenstein. Nobody there noticed, and there is no army since 1868. The Swiss reported it themselves and said sorry." },
    { t: "A navy without a sea", sub: "Bolivia", m: "service", id: "BOL", ll: [-66, -17], w: 26, d: "Bolivia lost its coast to Chile in the War of the Pacific in the 1880s. It still has a navy with about 5,000 people, who patrol the rivers and Lake Titicaca." },
    // ---- time ----
    { t: "The day that never was", sub: "Samoa, 30 December 2011", m: "timezone", id: "WSM", ll: [-172.1, -13.8], w: 30, pin: 1, d: "People in Samoa went to bed on Thursday and woke up on Saturday. The country had jumped over the date line, to share its working week with Australia and New Zealand. Friday was left out." },
    { t: "Quarter to", sub: "Nepal", m: "timezone", id: "NPL", ll: [84.1, 28.3], w: 18, d: "Nepal is 5 hours and 45 minutes ahead of London, and 15 minutes ahead of India. Hardly any other place in the world has a clock that is a quarter of an hour off." },
    { t: "First into the new year", sub: "Kiribati", m: "timezone", id: "KIR", ll: [-157.4, 1.9], w: 60, pin: 1, d: "The Line Islands are south of Hawaii and have the same time of day, but a different date: they are a full day ahead. Nowhere does a new year begin earlier. Kiribati is also the only country with land in all four hemispheres." },
    // ---- roads, laws, states ----
    { t: "The country that changed sides", sub: "Samoa, 2009", m: "drive", id: "WSM", ll: [-172.1, -13.8], w: 50, pin: 1, d: "On 7 September 2009 all of Samoa switched from driving on the right to driving on the left. The reason was cheap used cars: Australia and New Zealand drive on the left, and that is where most relatives live." },
    { t: "Ruled by a bishop and a president", sub: "Andorra", m: "gov", id: "AND", ll: [1.55, 42.55], w: 7, pin: 1, d: "Andorra has two heads of state, and neither is from Andorra: the bishop of Urgell in Spain and the president of France. The idea goes back to a treaty of 1278. It makes the French president a prince as well." },
    { t: "The country that gave up its army", sub: "Costa Rica", m: "service", id: "CRI", ll: [-84.1, 9.9], w: 18, d: "After a short civil war Costa Rica abolished its army on 1 December 1948 and wrote that into the constitution. It has managed without one ever since." },
    { t: "Most seats go to women", sub: "Rwanda", m: "wparl", id: "RWA", ll: [29.9, -1.95], w: 22, pin: 1, d: "Women hold 64 of 100 seats in Rwanda’s parliament. No other parliament on this map has a higher share." },
    { t: "The year beer became legal", sub: "Iceland, 1989", m: "beer", id: "ISL", ll: [-18.8, 64.9], w: 16, d: "Wine and spirits were allowed again long before, but strong beer stayed forbidden in Iceland until 1 March 1989. The day is still celebrated as Beer Day." },
    // ---- people ----
    { t: "55 visitors for every local", sub: "San Marino", m: "crowd", id: "SMR", ll: [12.46, 43.94], w: 8, pin: 1, d: "No other country on this map is as crowded compared with its size: in 2019 San Marino had 1.9 million visitors, most of them just for the day. About 34,000 people live there." },
    { t: "A language that crossed the ocean", sub: "Madagascar", m: "langfamily", id: "MDG", ll: [75, -10], w: 88, d: "Madagascar lies next to Africa, but its language comes from Borneo, about 7,000 km away. People sailed across the Indian Ocean well over a thousand years ago. The closest relative of Malagasy is still spoken by a river in southern Borneo." },
    { t: "A language without relatives", sub: "The Basque Country", m: "langfamily", id: "ESP", ll: [-2.2, 43.1], w: 12, pin: 1, d: "All the languages around it belong to one big family. Basque doesn’t, and nobody has found another language it is related to. It was probably there before the others came." },
    { t: "Over 800 languages", sub: "Papua New Guinea", m: "langfamily", id: "PNG", ll: [145.5, -6.3], w: 24, d: "No country has more languages. Mountains and rainforest kept the valleys apart for thousands of years, so in many of them people speak a language of their own." },
    { t: "Half of all people live here", sub: "Around a small town in Myanmar", m: "population", ll: [99.9, 21.7], w: 68, circle: 29.7, d: "Draw a circle with a radius of 3,300 km around Mong Khet, a town in the hills of Myanmar. More people live inside it than outside, although a good part of it is sea, desert and the Himalayas. The economist Danny Quah worked it out." },
    { t: "Emptiest and still crowded", sub: "Mongolia", m: "capital", id: "MNG", ll: [104, 46.8], w: 34, d: "Mongolia has 2.3 people per square kilometre, fewer than any other country. Yet its capital Ulaanbaatar is famous for traffic jams, because almost half of all Mongolians live there." },
    { t: "Three out of four are from abroad", sub: "Qatar", m: "migrants", id: "QAT", ll: [51.2, 25.3], w: 16, pin: 1, d: "77 of 100 people in Qatar were born in another country. Most came to work, many of them from India, Nepal and Bangladesh." },
    // ---- money ----
    { t: "Half an economy from abroad", sub: "Tajikistan", m: "remit", id: "TJK", ll: [71, 38.8], w: 24, d: "Money sent home by people who work abroad, mostly in Russia, is worth 58 percent of what Tajikistan’s own economy makes. That is more than anywhere else." },
    { t: "Almost five hours for a coffee", sub: "Liberia", m: "coffee", id: "LBR", ll: [-9.4, 6.4], w: 30, d: "Somebody with an average wage in Liberia works close to five hours for a cappuccino in a café. In Singapore it takes about 4 minutes. Both are our own estimate from prices and wages." },
    // ---- mountains and depths ----
    { t: "The mountain nobody may climb", sub: "Gangkhar Puensum, Bhutan", m: "peak", id: "BTN", ll: [90.46, 28.05], w: 12, pin: 1, d: "At 7,570 metres it is the highest mountain in the world that nobody has ever stood on. Bhutan closed its high peaks out of respect for local beliefs, and has forbidden mountaineering altogether since 2003." },
    { t: "The highest point is on a golf course", sub: "Maldives", m: "peak", id: "MDV", ll: [73.1, .5], w: 14, pin: 1, d: "The highest natural point of the Maldives is about 5 metres above the sea, at the eighth tee of a golf course on the island of Villingi. No country is flatter." },
    { t: "The Dutch mountain is in the Caribbean", sub: "Mount Scenery, Saba", m: "peak", id: "NLD", ll: [-63.24, 17.63], w: 16, pin: 1, d: "The highest point of the Netherlands is a volcano with a cloud forest on top. Since 2010 the small island of Saba has been a part of the country, and its peak of more than 850 metres beats the 322-metre hill in Limburg." },
    { t: "Kingdom in the sky", sub: "Lesotho", m: "peak", id: "LSO", ll: [28.3, -29.6], w: 11, d: "The lowest point of Lesotho is about 1,400 metres up. It is the only country in the world that lies above 1,000 metres everywhere. It is also completely surrounded by one other country, South Africa." },
    { t: "Higher than Everest, in a way", sub: "Chimborazo, Ecuador", m: "physical", id: "ECU", ll: [-78.82, -1.47], w: 10, pin: 1, d: "The Earth is a little fatter at the equator. So the summit of Chimborazo, 6,263 metres above the sea, is further from the middle of the Earth than that of Everest. Everest only wins if you measure from the sea." },
    { t: "Seashells on the summit", sub: "Mount Everest", m: "physical", id: "NPL", ll: [86.93, 27.99], w: 12, pin: 1, d: "The rock near the top of Everest is limestone with the remains of sea animals in it. It was the floor of an ocean, until India ran into Asia and pushed it up." },
    { t: "Heard almost 5,000 km away", sub: "Krakatoa, 1883", m: "physical", id: "IDN", ll: [105.42, -6.1], w: 14, pin: 1, d: "When the volcano blew up, people on an island near Mauritius heard it and took it for the guns of a ship. A new island has been growing out of the sea here since 1927: Anak Krakatau, the child of Krakatoa." },
    { t: "A fifth of all fresh water", sub: "Lake Baikal, Russia", m: "physical", id: "RUS", ll: [107.7, 53.4], w: 14, d: "The deepest lake in the world is 1,642 metres deep and holds about a fifth of the fresh water that isn’t frozen. It even has its own seals, hundreds of kilometres from any sea. Nobody is sure how they got there." },
    { t: "A river that never reaches the sea", sub: "Okavango, Botswana", m: "physical", id: "BWA", ll: [22.9, -19.3], w: 14, pin: 1, d: "The Okavango comes down from Angola, spreads out in the Kalahari desert and disappears. On the way it turns the sand into one of the best places on Earth to see wild animals." },
    { t: "As far from land as you can get", sub: "Point Nemo, South Pacific", m: "physical", ll: [-123.4, -48.88], w: 70, pin: 1, d: "The nearest land is 2,688 km away, in three directions. When the International Space Station passes overhead, its crew are often the closest people. Old spacecraft are steered into the sea around here." },
    { t: "A lake as pink as chewing gum", sub: "Lake Hillier, Western Australia", m: "physical", id: "AUS", ll: [123.2, -34.09], w: 14, pin: 1, d: "The water stays pink even in a bottle. Tiny algae and microbes that like salt are thought to make the colour. After heavy rain it has faded lately, and researchers expect it to come back." },
    // ---- nature and energy ----
    { t: "The army lost to the birds", sub: "Western Australia, 1932", m: "farm", id: "AUS", ll: [118.5, -31], w: 22, pin: 1, d: "Emus were eating the wheat, so soldiers with machine guns were sent after them. The birds split up into small groups and ran. After about a month the army gave up. Australians call it the Great Emu War." },
    { t: "Nine tenths forest", sub: "Suriname", m: "forest", id: "SUR", ll: [-56, 4.1], w: 14, d: "More than 91 percent of Suriname is forest, more than in any other country in the Americas. Nearly everyone lives in a narrow strip along the coast." },
    { t: "Two thirds nuclear", sub: "France", m: "nuclear", id: "FRA", ll: [2.5, 46.7], w: 18, d: "67 percent of the electricity in France comes from nuclear power, the highest share in the world. Next door in Germany the last reactor was switched off in April 2023." },
    // ---- weather, sea and earthquakes ----
    { t: "The ice that breathes", sub: "Around Antarctica", m: "earth", ll: [0, -66], w: 90, globe: 1, run: () => EARTH.set(8), d: "Every winter the sea around Antarctica freezes. The ice grows from about 3 million km² in February to 18 or 19 million in September. That is more ice than the continent has land, and most of it melts again by summer." },
    { t: "The current that turns around", sub: "Off the coast of Somalia", m: "wind", id: "SOM", ll: [52, 6], w: 34, run: () => { const m = window.MONTH, sel = document.getElementById("month"); document.querySelector("[data-wind=sea]")?.click(); WIND.set(6); window.MONTH = m; sel.value = m; }, d: "In summer the monsoon wind pushes the sea north along the coast of Somalia. In winter the wind turns, and the current turns with it and flows south. Switch between July and January to see it." },
    { t: "The strongest earthquake ever measured", sub: "Valdivia, Chile, 1960", m: "quakes", id: "CHL", ll: [-73.4, -38.1], w: 40, run: allQuakes, d: "On 22 May 1960 an earthquake with a magnitude of 9.5 hit southern Chile. The tsunami crossed the whole Pacific. About 15 hours later it reached Hawaii, more than 10,000 km away, in waves of up to 10.7 metres." },
    { t: "Over 100 degrees between winter and summer", sub: "Verkhoyansk, Russia", m: "climate", id: "RUS", ll: [133.39, 67.55], w: 50, pin: 1, d: "This small town in Siberia has had −67.8 °C, and on 20 June 2020 it had 38 °C. No other place on Earth is known to have a bigger difference between its coldest and its hottest day." },
    { t: "Fourteen years without rain", sub: "Arica, Chile", m: "rain", id: "CHL", ll: [-70.31, -18.48], w: 30, pin: 1, d: "From October 1903 to January 1918 not a drop of rain was measured in Arica, at the edge of the Atacama desert. It is the longest dry spell on record. In a normal year the city gets less than 1 mm." },
    { t: "Almost 12 metres of rain", sub: "Mawsynram, India", m: "rain", id: "IND", ll: [91.58, 25.3], w: 30, pin: 1, d: "This village in the hills above Bangladesh is called the wettest place on Earth. It gets about 11,870 mm of rain in an average year, most of it during the monsoon." },
    { t: "Snow in the Sahara", sub: "Aïn Séfra, Algeria", m: "weather", id: "DZA", ll: [-0.58, 32.75], w: 34, pin: 1, d: "Sometimes the orange dunes near this desert town turn white. It snowed there in 1979, and again in December 2016, January 2017 and January 2018. The snow does not stay long." },
    { t: "The town that borrows the sun", sub: "Rjukan, Norway", m: "sun", id: "NOR", ll: [8.59, 59.88], w: 26, pin: 1, d: "A mountain keeps this town in the shade from late September to March. Since 2013 three big mirrors on the slope above follow the sun and send its light down to the town square." },
    // ---- money ----
    { t: "Euro without permission", sub: "Montenegro and Kosovo", m: "currency", id: "MNE", on: ["MNE", "XKX"], ll: [20.1, 42.6], w: 12, d: "Neither country is in the European Union, and neither has an agreement to use the euro. They pay with it anyway. Before 2002 both used the German mark, and they simply went along when Germany changed." },
    { t: "A currency without banknotes", sub: "Panama", m: "usdeur", id: "PAN", ll: [-80.1, 8.5], w: 20, d: "Panama’s money is called the balboa, but it only exists as coins. The notes are US dollars, since 1904. In 1941 the country printed its own notes. The president was overthrown days later and most of the notes were destroyed." },
    { t: "One hundred trillion dollars", sub: "Zimbabwe, 2009", m: "inflation", id: "ZWE", ll: [29.9, -19], w: 24, d: "In January 2009 Zimbabwe brought out a banknote with 14 zeros. Three months later the country stopped using its own dollar. Today collectors pay far more for the note than it was worth in the end." },
    { t: "Paying by text message", sub: "Kenya, 2007", m: "pay", id: "KEN", ll: [37.9, 0.4], w: 26, d: "In March 2007 a phone company in Kenya started M-Pesa. Pesa is Swahili for money. You send it with a text message, from any simple phone and without a bank account. Eight years later almost 20 million people used it." },
    { t: "Please take your tip back", sub: "Japan", m: "tipping", id: "JPN", ll: [137.5, 37], w: 32, d: "In Japan good service is part of the price. If you leave coins on the table, the staff will probably think you forgot them, and a waiter may even run after you to give them back." },
    { t: "Paid off after 61 years", sub: "United Kingdom, 2006", m: "debt", id: "GBR", ll: [-2.8, 54.3], w: 24, d: "In 1945 Britain agreed to borrow 3,750 million US dollars from the United States, because the war had left it almost without money. The last payment left London on 29 December 2006." },
    { t: "Rich from bird droppings", sub: "Nauru", m: "gdp", id: "NRU", ll: [166.93, -0.53], w: 40, pin: 1, d: "This tiny island was covered in phosphate, which formed from bird droppings and makes good fertiliser. In the 1970s its people were among the richest in the world. Then it was dug up and sold, and most of the island was left as bare rock." },
    { t: "The economy that grew by 62%", sub: "Guyana, 2022", m: "growth", id: "GUY", ll: [-58.9, 5], w: 24, d: "In December 2019 the first oil came out of the sea off Guyana. In 2022 the country’s economy grew by about 62% in a single year. Around 3% is normal for the world." },
    // ---- people ----
    { t: "Half the country is under 16", sub: "Niger", m: "age", id: "NER", ll: [9.4, 17.4], w: 28, d: "No country is younger than Niger: line up everyone by age and the person in the middle is about 15. In Monaco the person in the middle is over 50." },
    { t: "Almost two thirds are men", sub: "United Arab Emirates", m: "sex", id: "ARE", ll: [54.3, 24], w: 16, d: "About 64% of the people here are men. Most people in the Emirates come from abroad, and many more men than women come to work." },
    { t: "More pets than children", sub: "Taiwan", m: "fert", id: "TWN", ll: [120.9, 23.7], w: 14, d: "In 2025 Taiwan had about 3.2 million pet cats and dogs, but only 2.7 million children under 15. Women there have fewer than 0.8 children on average, fewer than in South Korea and in any other country." },
    { t: "More people than anywhere, on 2 km²", sub: "Monaco", m: "density", id: "MCO", ll: [7.42, 43.74], w: 8, pin: 1, d: "No country is as tightly packed as Monaco: almost 39,000 people on about 2 km². The whole country would fit into Central Park in New York, with room to spare." },
    { t: "122 years old", sub: "Jeanne Calment, Arles, France", m: "life", id: "FRA", ll: [4.63, 43.68], w: 20, pin: 1, d: "Jeanne Calment was born in 1875 and died in 1997, at 122 years and 164 days. Nobody is proven to have lived longer. She said she met Vincent van Gogh as a girl and did not find him nice at all." },
    { t: "The most doctors", sub: "Cuba", m: "doctors", id: "CUB", ll: [-79.5, 21.7], w: 22, d: "Cuba has more than 9 doctors for every 1,000 people, more than any other country. It also sends many of them abroad. In 2016 and in 2019 Cuban medical staff worked in 67 countries." },
    { t: "The last case of smallpox", sub: "Merca, Somalia, 1977", m: "vaccines", id: "SOM", ll: [44.77, 1.72], w: 30, pin: 1, d: "In October 1977 a hospital cook called Ali Maow Maalin was the last person to catch smallpox in the wild. He got well, and later helped to vaccinate children against polio. Smallpox is still the only human disease we have wiped out." },
    { t: "A drink against malaria", sub: "India, 19th century", m: "malaria", id: "IND", ll: [79, 22.5], w: 44, d: "Quinine helps against malaria, but it is very bitter. British soldiers in India got it in tonic water, and the story goes that they added gin to make it taste better. Tonic water still has a little quinine in it." },
    { t: "From the drain back to the tap", sub: "Singapore", m: "water", id: "SGP", ll: [103.82, 1.35], w: 14, pin: 1, d: "Singapore has very little fresh water of its own. So it cleans used water until it is pure again and calls it NEWater. It can cover up to 40% of what the country needs. Most of it goes to factories." },
    // ---- states and rights ----
    { t: "A parliament from the year 930", sub: "Þingvellir, Iceland", m: "democracy", id: "ISL", ll: [-21.13, 64.26], w: 22, pin: 1, d: "Icelanders began to meet here in the open air in 930, to make laws and settle arguments. They kept coming for more than 800 years. After a break the Althing came back in Reykjavík, and it is still Iceland’s parliament." },
    { t: "The day the women stopped working", sub: "Iceland, 24 October 1975", m: "women", id: "ISL", ll: [-18.8, 64.9], w: 24, d: "About 90% of the women in Iceland did no work that day, neither in their jobs nor at home. Schools and theatres closed, flights were cancelled, and fathers took their children to the office. A year later there was a law on equal rights." },
    { t: "Women could vote here in 1991", sub: "Appenzell Innerrhoden, Switzerland", m: "vote", id: "CHE", ll: [9.41, 47.33], w: 10, pin: 1, d: "Swiss women got the vote in national elections in 1971. In this small canton the men still said no to local votes. In November 1990 the highest court forced them, and since 1991 women vote there too." },
    { t: "Married at midnight", sub: "Amsterdam, 1 April 2001", m: "lgbt", id: "NLD", ll: [4.9, 52.37], w: 12, pin: 1, d: "The Netherlands was the first country in the world to open marriage to same-sex couples. The law began at midnight, and at that moment the mayor of Amsterdam married four couples." },
    { t: "The country that banned religion", sub: "Albania, 1967", m: "religion", id: "ALB", ll: [20.1, 41.1], w: 12, d: "In 1967 the communist government closed all mosques and churches, more than 2,000 buildings, and called Albania the first atheist state in the world. The ban lasted until 1990." },
    { t: "A village everyone knows by name", sub: "Schengen, Luxembourg", m: "unions", id: "LUX", ll: [6.37, 49.47], w: 12, pin: 1, d: "In June 1985 five countries agreed to stop checking passports at their borders. They signed on a ship on the river Moselle, next to the village of Schengen, where Luxembourg, France and Germany meet." },
    { t: "A whole country of World Heritage", sub: "Vatican City", m: "unesco", id: "VAT", ll: [12.45, 41.9], w: 12, pin: 1, d: "All 44 hectares of Vatican City are on the UNESCO list. Some churches it owns across Rome are on it too. So its World Heritage is bigger than the country itself." },
    // ---- everyday life ----
    { t: "Internet off, with a spade", sub: "Georgia and Armenia, 2011", m: "internet", id: "ARM", on: ["GEO", "ARM"], ll: [44.3, 41.6], w: 14, d: "In March 2011 a 75-year-old woman in Georgia was digging for copper to sell. Her spade cut a cable, and most of Armenia, the country next door, was without internet for hours." },
    { t: "The plug for the whole world", sub: "Brazil and South Africa", m: "plugs", id: "BRA", on: ["BRA", "ZAF"], ll: [-15, -20], w: 90, d: "Engineers once designed one plug for everyone, so that nobody would need an adapter again. Almost no country joined in. South Africa took it over, and Brazil uses its own version, which is a little different." },
    { t: "A ball that was once a duck", sub: "Argentina", m: "sport", id: "ARG", ll: [-64.5, -37], w: 36, d: "Argentina’s national sport is not football but pato, which means duck. Two teams on horses once fought for a live duck in a basket. Today it is a leather ball, and you score by throwing it through a ring. It is official since 1953." },
    { t: "Polo without a ball", sub: "Afghanistan", m: "sport", id: "AFG", ll: [66.2, 33.8], w: 22, d: "The national sport is buzkashi, or goat grabbing. Riders fight over a headless goat or calf, carry it around a flag and drop it into a circle. Matches are played in winter." },
    { t: "Wine for 8,000 years", sub: "Georgia", m: "drink", id: "GEO", ll: [43.6, 42.1], w: 14, d: "In 2017 scientists found traces of wine in clay jars from about 6000 BC, south of Tbilisi. No older wine from grapes was known. Georgians still make some of their wine in big clay jars in the ground." },
    { t: "It takes in more than it gives off", sub: "Bhutan", m: "co2", id: "BTN", ll: [90.4, 27.4], w: 14, d: "About 70% of Bhutan is forest, and by law it must never be less than 60%. By the country’s own count its trees take in almost three times as much CO₂ as its people produce. It also sells clean electricity from its rivers to India." },
    { t: "The largest national park", sub: "Northeast Greenland", m: "protected", id: "DNK", on: [], ll: [-30, 76], w: 60, pin: 1, d: "This park covers 972,000 km², more than twice the size of Germany. It was set up in 1974 and made bigger in 1988. If it were a country, it would be one of the 35 largest." },
    // ---- moving maps ----
    { t: "The hurricane that shouldn’t exist", sub: "Brazil, March 2004", m: "storms", id: "BRA", ll: [-44, -27], w: 44, d: "The South Atlantic is too cool and too windy for hurricanes, so it has almost none. Then, in March 2004, one hit the coast of Brazil. Nobody had a list of names ready, so it was called Catarina, after the state where it landed.", run: () => { STORMS.setBy("year"); STORMS.setYear(2004); } },
    { t: "India was an island", sub: "71 million years ago", m: "drift", ll: [66, -8], w: 100, d: "Here India is alone in the ocean and moves north faster than almost any continent today. Later it crashes into Asia and pushes up the Himalayas. It is still pushing: the mountains keep growing.", before: () => DRIFT.show(71) },
    // ---- history ----
    { t: "The country that vanished", sub: "Poland, 1800", m: "history", id: "POL", ll: [21, 52], w: 22, d: "Look for Poland: it isn’t there. Russia, Prussia and Austria had divided it among themselves by 1795. It came back 123 years later, in 1918.", run: () => HIST.set(1800) },
    { t: "One in four people on Earth", sub: "The Mongol Empire, 1279", m: "history", id: "MNG", ll: [82, 46], w: 88, d: "Seventy years earlier the Mongols were a handful of tribes on the steppe. Now about a quarter of all people live under their rule, from Korea to the edge of Europe. No empire had ever covered more connected land.", run: () => HIST.set(1279) },
    { t: "Two countries left", sub: "Africa, 1914", m: "history", id: "ETH", ll: [18, 3], w: 78, d: "In about thirty years Europe had taken almost the whole continent. Only Ethiopia and Liberia were still independent. Ethiopia had beaten an Italian army at Adwa in 1896.", run: () => HIST.set(1914) },
  ];

  // ---- stories the maps tell themselves -----------------------------------------------------------------------------------
  const pickAnimal = id => { MIGRATIONS.choose(null); MIGRATIONS.choose(id); };
  const ANIMALS = { godwit: "A week in the air without landing", tern: "Two summers a year", crane: "Over the Himalayas twice a year", cuckoo: "It never met its parents", petrel: "55,000 km a year", albatross: "Around Antarctica on the wind", leatherback: "Carried off by a current" };
  const TRAVELLERS = { polynesia: "Across the Pacific by the stars", battuta: "He left at 21 and came back 29 years later", zhenghe: "A giraffe for the emperor", baret: "Around the world in disguise", bly: "Faster than Jules Verne", nansen: "Frozen in on purpose", pytheas: "Nobody believed him", tasman: "He sailed around Australia and missed it" };
  const all = () => [
    ...LIST.filter(s => !s.globe || !APP.phone || APP.globe),   // the flat map of phones ends before Antarctica
    ...NIGHTSIGHTS.LIST.map(s => ({ ...s, m: "night", run: () => NIGHT.run(s.from, s.y) })),
    ...(window.SUNCLOCK?.LIST || []).map(s => ({ ...s, m: "sunclock", pin: 1 })),
    ...Object.entries(ANIMALS).map(([id, t]) => { const k = MIGRATIONS.KINDS.find(q => q.id === id); return { t, sub: `${k.n} · ${k.d.charAt(0).toLowerCase()}${k.d.slice(1)}`, d: k.t, m: "migrations", ll: k.at, w: 100 / k.zoom, run: () => pickAnimal(id) }; }),
    ...Object.entries(TRAVELLERS).map(([id, t]) => { const j = EXPLORERS.J.find(q => q.id === id); return { t, sub: `${j.who}, ${j.when}`, d: j.text, m: "explorers", route: j.geo, run: () => EXPLORERS.choose(id) }; }),
  ].filter(s => MODES.some(m => m.id === s.m));

  // v0.20: everything with a link of its own (js/share.js): also the animals, journeys and history stories that never come up by themselves
  let extra = null;
  const others = () => extra ||= [
    ...MIGRATIONS.KINDS.filter(k => !ANIMALS[k.id]).map(k => ({ t: k.n, sub: k.d || "Migrations", d: k.t, m: "migrations", ll: k.at || [10, 25], w: 100 / (k.zoom || 1), run: () => pickAnimal(k.id) })),
    ...EXPLORERS.J.filter(j => !TRAVELLERS[j.id]).map(j => ({ t: j.who, sub: j.when, d: j.text, m: "explorers", route: j.geo, run: () => EXPLORERS.choose(j.id) })),
    ...HIST.STORIES.flatMap(q => q.steps.map((s, i) => ({ t: `${q.title}: ${s.t}`, sub: HIST.ylab(s.y), d: s.d, m: "history", tell: () => HIST.tell(q.id, i) }))),
  ];
  // LIST again: a link also opens the stories that are left out on phones
  const find = id => (id ? [...all(), ...LIST, ...others()].find(s => SHARE.slug(s.t) === id) : null);
  const titleOf = id => ANIMALS[id] || TRAVELLERS[id] || MIGRATIONS.KINDS.find(k => k.id === id)?.n || EXPLORERS.J.find(j => j.id === id)?.who;
  // from a link; the history stories have a box of their own and need the borders first
  function open(s) {
    if (!s.tell) return show(s);
    end(); if (window.ACTIVE_MODE?.id !== s.m) APP.setMode(s.m);
    const go = n => { if (HIST.ready) s.tell(); else if (n && window.ACTIVE_MODE?.id === s.m) setTimeout(() => go(n - 1), 100); };
    go(200);
  }

  // ---- which one is next: a shuffled pile, and never the same map twice in a row --------------------------------------------------
  const KEY = "atlas.surprise.2";   // a new number shuffles again, so new stories come up at once
  let pile = null, lastMap = null;
  try { pile = JSON.parse(localStorage.getItem(KEY)); } catch { /* private mode or a broken entry */ }
  function next() {
    const l = all(), of = t => l.find(s => s.t === t);
    pile = (Array.isArray(pile) ? pile : []).filter(of);
    if (!pile.length) pile = d3.shuffle(l.map(s => s.t));
    const i = Math.max(0, pile.findIndex(t => of(t).m !== lastMap)), s = of(pile.splice(i, 1)[0]);
    try { localStorage.setItem(KEY, JSON.stringify(pile)); } catch { /* private mode */ }
    return s;
  }

  // ---- the box -----------------------------------------------------------------------------------------------------------------
  const DICE = `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3.5"/><path d="M8.500 8.500v.1M15.500 8.500v.1M12 12v.1M8.500 15.500v.1M15.500 15.500v.1"/></svg>`;
  const box = document.createElement("section"); box.className = "hstory night-sight surprise"; box.hidden = true; box.setAttribute("aria-label", "Surprise"); box.setAttribute("aria-live", "polite");
  let cur = null, busy = false, ring = null, timer = 0;

  // a whole journey: its middle and how many degrees it spans
  function around(geo) {
    const [[w, s], [e, n]] = d3.geoBounds(geo), wide = (e - w + 360) % 360 || 360;
    return { ll: [((w + wide / 2 + 540) % 360) - 180, (s + n) / 2], w: Math.min(150, Math.max(12, wide * 1.15, (n - s) * 1.3)) };
  }
  function show(s = next()) {
    clearTimeout(timer);
    // whatever else is open on that side goes first
    if (!document.getElementById("card").hidden) APP.select(null);
    NIGHTSIGHTS.end(); window.SUNCLOCK?.end?.();
    document.querySelector(".hcard:not([hidden]) [data-h=close]")?.click(); document.querySelector(".hstory:not([hidden]) [data-h=endstory]")?.click();
    document.querySelector("[data-drift=close]")?.click();
    cur = s; lastMap = s.m; busy = true;
    s.before?.();
    if (window.ACTIVE_MODE?.id !== s.m) APP.setMode(s.m);
    if (APP.state.highlight != null) { APP.state.highlight = null; APP.paint(); }
    busy = false;
    const c = COUNTRIES[s.id];
    box.innerHTML = `<button type="button" class="card-close" data-surprise="end" aria-label="Close">×</button><h2><small>${esc(s.sub)}</small>${esc(s.t)}</h2><p>${esc(s.d)}</p>
      <div class="hs-nav">${c ? `<button type="button" class="sp-more" data-surprise="country">${esc(c.name)}</button>` : ""}<button type="button" class="next" data-surprise="next">${DICE}Another one</button>${SHARE.button(s.t)}</div>`;
    box.hidden = false; box.scrollTop = 0; document.body.classList.add("hstory-open", "surprise-on"); document.getElementById("legend").classList.remove("open");
    s.run?.();
    APP.redrawLayers(); APP.writeHash();
    // a moment later: some maps move to their own start first
    const at = s.route ? around(s.route) : s;
    timer = setTimeout(() => { if (cur === s) NIGHTSIGHTS.fly(box, at.ll, at.w); }, 120);
  }
  function end() {
    if (!cur) return;
    clearTimeout(timer); cur = null; box.hidden = true; document.body.classList.remove("hstory-open", "surprise-on");
    APP.redrawLayers(); APP.flyInto(null); APP.writeHash();
  }

  document.addEventListener("click", ev => {
    const a = ev.target.closest?.("[data-surprise]")?.dataset.surprise;
    if (a === "next") show();
    else if (a === "end") { end(); document.dispatchEvent(new Event("atlas:story-closed")); }
    else if (a === "country") { const id = cur.id; end(); APP.select(id, { zoomIn: true }); }
  });
  // the stories of the other maps take the same place
  document.addEventListener("click", ev => { if (cur && ev.isTrusted && ev.target.closest?.("[data-sight], [data-clock], [data-h=stories], [data-h=state]")) end(); }, true);
  document.addEventListener("keydown", ev => { if (cur && ev.key === "Escape" && !ev.target.closest?.("input, select, textarea, dialog, [contenteditable]")) end(); });
  document.addEventListener("atlas:mode", () => { if (!busy) end(); });
  (function ready() {
    if (!window.APP) { setTimeout(ready, 40); return; }
    document.querySelector(".map-wrap").append(box);
    const card = document.getElementById("card");
    new MutationObserver(() => { if (!card.hidden) end(); }).observe(card, { attributes: true, attributeFilter: ["hidden"] });
    APP.addLayer((sel, path) => {
      ring = ring || sel.attr("class", "surprise-ring").append("circle");
      if (cur && sel.node().nextSibling) sel.raise();   // above the states and provinces
      // maps with a picture of their own (living, night, landscape, history) keep their look
      const own = cur && ["physical", "storms", "drift", "history", "night", "migrations", "earth", "wind", "quakes"].includes(cur.m), ids = !cur || own ? [] : cur.on || (cur.id ? [cur.id] : []);
      const shapes = ids.flatMap(id => APP.featuresOf(id)).concat(cur?.circle ? { type: "LineString", coordinates: d3.geoCircle().center(cur.ll).radius(cur.circle).precision(1)().coordinates[0] } : []);
      sel.selectAll("path").data(shapes).join("path").attr("d", path).attr("class", d => (d.type === "LineString" ? "wide" : cur.m === "plain" ? "fill" : ""));
      const q = cur?.pin && APP.project(cur.ll) && path.projection()(cur.ll);
      ring.style("display", q ? null : "none"); if (q) ring.attr("transform", `translate(${q})`);
    });
  })();
  return { show, end, open, find, titleOf, get every() { return [...all(), ...others()]; }, get list() { return all(); }, get current() { return cur; } };
})();
