/* v0.14: "Explorers": famous journeys drawn on the map, from the Polynesian canoes to Amundsen. The routes are our own
   simplified lines through the main stops (well-known history, no data set); stops marked with a year say when they got there.
   Slide or play the years, point at a line (or tap it) for its story, or pick a journey in the legend. */
window.EXPLORERS = (() => {
  const esc = s => Card.esc(s);
  const ERAS = [[1400, "Before 1400", "#8a5a2b"], [1600, "1400 to 1600", "#c0392b"], [1800, "1600 to 1800", "#1f6f8b"], [9999, "After 1800", "#6c4aa3"]];
  // a stop is "lon,lat" or "lon,lat,year"; land: 1 = went over land. Several lines = the journey split
  const J = [
    { id: "polynesia", y: -900, when: "about 900 BC to AD 1250", who: "The Polynesians", from: "Tonga and Samoa", text: "In double canoes, steering by stars, swell and birds, they settled every island between Hawaii, Rapa Nui and New Zealand: the largest area any people had ever spread over.",
      lines: ["152.5,-4 160,-12 168.5,-16.5 178,-19.5 -175.2,-21.2,-900 -171.8,-14.6,-800", "-171.8,-14.6 -159.8,-20.6,1000 -149.5,-17.2,1000 -139.5,-9.5,1100 -155,18,1200", "-139.5,-9.5 -124,-20 -109.8,-27,1200", "-149.5,-17.2 -159.8,-21.8 -178,-33 178.5,-37,1250"] },
    { id: "pytheas", y: -325, when: "about 325 BC", who: "Pytheas of Massalia", from: "the Greek city of Marseille", text: "The first Mediterranean traveller to describe Britain, the midnight sun and frozen sea. At home almost nobody believed him.",
      lines: ["5.3,43.1,-325 3.5,40.5 0.8,38.3 -1.8,36.6 -5.4,35.95 -9.6,36.6 -10,42.5 -8.5,44.2 -5.4,48.2 -5.9,50 -5.4,52.2 -5.6,54.8 -7,57.3 -5,59 -2.5,60.5 -8,63 -14,64"] },
    { id: "zhangqian", y: -138, when: "138 to 126 BC", who: "Zhang Qian", from: "Han China", land: 1, text: "Sent west to find allies, he was held captive for ten years and came back with news of unknown lands. The Silk Road grew out of his journey.",
      lines: ["108.9,34.3,-138 103.8,36 100.5,38.9 95,42 87,42.5 80,41.2 74.5,40.4 71.8,40.4,-129 66.9,39.6 67,36.8,-128 72,37 77,38.4 83,37 92,37.8 101.8,36.6 108.9,34.3,-126"] },
    { id: "xuanzang", y: 629, when: "629 to 645", who: "Xuanzang", from: "Tang China", land: 1, text: "A monk who left without permission and walked to India for the original Buddhist texts. He returned with 657 of them, and his story became the novel Journey to the West.",
      lines: ["108.9,34.3,629 103.8,36 94.7,40.1 89.2,42.9 82.9,41.7 77,42.5 69.2,41.3 66.9,39.6 67,36.8,630 67.8,34.8 72.8,33.7 77,31 78,27.5 82.5,25.4 85.4,25.1,637 88.5,22.5 85.8,20.2 79.8,12.8 73.5,18 75,24 72.8,33.7 71,37 76,39.5 79.9,37.1,644 88,39 94.7,40.1 108.9,34.3,645"] },
    { id: "leif", y: 1000, when: "about 1000", who: "Leif Erikson", from: "Norse Greenland", text: "Reached North America almost 500 years before Columbus. The Norse houses at L'Anse aux Meadows in Newfoundland prove that they were there; wood found there was cut in 1021.",
      lines: ["-22.5,65.2 -28,64 -38,60.5 -43.5,59.3 -47.5,60.2,1000 -53,63.5 -58,66.5 -61,66 -62,61 -56,55.5 -55.3,51.8,1001"] },
    { id: "polo", y: 1271, when: "1271 to 1295", who: "Marco Polo", from: "Venice", land: 1, text: "Travelled to the court of Kublai Khan with his father and uncle and stayed for 17 years. His book, dictated in prison, gave Europe its picture of Asia.",
      lines: ["12.3,45.4,1271 18.5,41 25,35 35.1,32.9 36,37 41.3,39.9 46.3,38.1 54.4,31.9 56.5,27.1,1272 58,33 66.9,36.8 71.5,37.3 76,39.5,1274 79.9,37.1 88,39 94.7,40.1 100.5,38.9 106.3,38.5 116.2,42.4,1275 116.4,39.9 120.2,30.3 118.6,24.9,1292", "118.6,24.9 112,17 109.8,11.5 104.9,1.6 103,1.5 98.5,4.8 94.8,6 80.8,5.6 77.3,7.6 72.5,18 60,25 56.5,26.8,1293 49,35 46.3,38.1 39.7,41 29,41 26,39.5 23.5,36 19.5,39 12.3,45.4,1295"] },
    { id: "battuta", y: 1325, when: "1325 to 1354", who: "Ibn Battuta", from: "Tangier, Morocco", land: 1, text: "Set off on a pilgrimage to Mecca at 21 and came home 29 years later. He covered about 117,000 km, more than anyone before the steam age.",
      lines: ["-5.8,35.8,1325 3,36.7 10.2,36.8 20,32 31.2,30,1326 36.3,33.5 39.8,21.4,1326 44.4,33.3 51.7,32.6 45,12.8,1328 45.3,2 39.5,-8.9,1331 54,17 56.5,27.1 39.8,21.4,1332 32,37 29,41,1334 47,46.5 59.6,42.3 66.9,39.6 69.2,34.5 77.2,28.6,1334 72.5,22.5 75.8,11.2,1342 73.5,4.2,1343 80,7 91.8,22.3 97,5 105,3 110,14 118.6,24.9,1345", "118.6,24.9 97,5 75.8,11.2 55,17 44.4,33.3 31.2,30 9,39 -5.8,35.8,1349 -5,34 -4,31.3 -4,23 -7,15 -3,16.7,1353 0,16.3 5.5,22.8 -5,34,1354"] },
    { id: "zhenghe", y: 1405, when: "1405 to 1433", who: "Zheng He", from: "Nanjing, Ming China", text: "Seven voyages with up to 300 ships and 27,000 people, far larger than anything Europe sent out. The Swahili coast gave a giraffe for the emperor.",
      lines: ["122.3,31.3,1405 122.5,29 119.8,25.5 117.5,22 110,14.5 109.9,11.4 108,3 106.8,-3 107,-5.5,1406 112.7,-6.6 107,-5.3 107.3,-4 107,-0.8 104.8,1.4 103.3,1.3 101,2.7 98,5.5 94.8,6.2 81,5.5 79.8,5.6 79.4,6.9,1406 77,7.6 75.8,9.5 75.4,11.2,1407 71,19 66,24 59.5,24.9 57,25.2 56.7,26.4,1414 59,24.5 60.2,22.5 59,19.8 56.5,17 50,14 45,12.4,1417 51.7,12.5 51.9,10 50.4,7 48.9,4.3 46.2,1.7 42,-1.5 40.4,-3.3,1418"] },
    { id: "dias", y: 1487, when: "1487 to 1488", who: "Bartolomeu Dias", from: "Lisbon", text: "The first European to sail around the southern tip of Africa. A storm blew him past it, and he only noticed when the coast lay to the north.",
      lines: ["-9.5,38.6,1487 -12,33 -18,27 -18.3,20 -18.3,14 -14,8 -8,3.5 2,4 8.5,2 8,-3 11.5,-8 11.8,-13 11,-18 13.4,-25 14.8,-28 13,-34 17,-36.5 22,-34.6,1488 26.7,-33.95"] },
    { id: "columbus", y: 1492, when: "1492 to 1493", who: "Christopher Columbus", from: "Palos, Spain", text: "Looked for a western route to Asia and landed in the Bahamas after five weeks at sea. He always believed that he had reached the Indies. For the people living there it was the start of conquest.",
      lines: ["-7,37,1492 -10,33.5 -15.5,28.9 -18.5,28 -30,28 -50,27 -65,25 -74.2,24.1,1492 -75,22.5 -76.2,21.4 -74,20.4 -72.6,20.2 -69.5,20.2 -67.5,20 -50,33 -30,37.5 -25.5,36.6 -11,38.3 -9.3,36.6 -7,37,1493"] },
    { id: "cabot", y: 1497, when: "1497", who: "John Cabot", from: "Bristol, England", text: "A Venetian sailing for England. He reached Newfoundland and reported a sea so full of cod that it could be fished with baskets.",
      lines: ["-3.3,51.3,1497 -5.5,51.2 -11,51.2 -25,52 -40,51 -52.5,48.9,1497"] },
    { id: "gama", y: 1497, when: "1497 to 1499", who: "Vasco da Gama", from: "Lisbon", text: "Opened the sea route from Europe to India around Africa. Spices could now skip the land route, and Portugal grew rich.",
      lines: ["-9.5,38.6,1497 -13,32 -19,25 -23.4,15,1497 -20,8 -22,-5 -22,-20 -10,-31 10,-34 17.5,-34.9,1497 20.5,-35.6 26,-34.6 32,-30 36,-25 37,-20 41.2,-15,1498 40.7,-9 39.9,-4.2 41,-3 50,3 65,9 75.5,11.2,1498"] },
    { id: "vespucci", y: 1501, when: "1501 to 1502", who: "Amerigo Vespucci", from: "Lisbon", text: "Followed the coast of Brazil and concluded that this was no part of Asia but a new continent. A German mapmaker named it after him: America.",
      lines: ["-9.5,38.6,1501 -15,30 -18.5,22 -17.9,14.6,1501 -25,3 -34.4,-5.5,1501 -34.3,-9 -38,-13.5 -38.5,-18 -40.5,-22.5 -43.2,-23.3,1502 -47,-25.5 -48,-29 -52,-35"] },
    { id: "magellan", y: 1519, when: "1519 to 1522", who: "Magellan and Elcano", from: "Seville, Spain", text: "The first trip around the world. Magellan was killed in the Philippines. Elcano brought one of five ships home, with 18 of about 240 men.",
      lines: ["-6.7,36.6,1519 -10,33.5 -16.8,27.5 -20,18 -20,8 -28,-2 -34,-8.5 -37.5,-18 -41,-23.6 -43,-23.4,1519 -48,-29 -53,-35 -56.2,-37.5 -61.5,-40.5 -63,-43 -64.8,-47.6 -66.8,-49.7,1520 -68.4,-52.5 -69.6,-52.5 -70.5,-53 -71.2,-54 -73.5,-53.2 -75.5,-52.4,1520 -77,-45 -79,-35 -95,-25 -125,-15 -150,-8 180,3 160,10 144.6,13.2,1521 135,11 126,10.6 124.7,10,1521", "124.7,10 122,8.3 119,8 116.5,7.3 118,6.9 121,5.3 124.5,3.5 127.2,0.8,1521 126,-2.5 125.8,-6 125,-8 124.3,-9.9 122,-11.3 115,-18 95,-32 75,-38 50,-40 30,-38 18,-36.5,1522 5,-25 -8,-5 -18,5 -23.4,15,1522 -26,25 -28,34 -14,37 -6.7,36.6,1522"] },
    { id: "cartier", y: 1534, when: "1534 to 1536", who: "Jacques Cartier", from: "Saint-Malo, France", text: "Sailed up the Saint Lawrence to where Montreal stands today. He heard the word kanata, village, and put Canada on the map.",
      lines: ["-2.5,49,1534 -6,49.3 -25,50 -45,49.5 -52.6,49.2,1534 -55.2,52 -57.5,51 -60,49 -64,48.7,1534 -66,49.8 -69,48.5 -71.2,46.8,1535 -73.5,45.5,1535"] },
    { id: "orellana", y: 1541, when: "1541 to 1542", who: "Francisco de Orellana", from: "Quito", land: 1, text: "Went looking for food for a stranded expedition and ended up floating down the whole Amazon. He told of women warriors, which gave the river its name.",
      lines: ["-78.5,-0.2,1541 -76.5,-0.5 -73.2,-3.5,1542 -70,-4 -65,-3.3 -60,-3.1 -55,-2.3 -51.5,-1 -49.8,0.5,1542"] },
    { id: "drake", y: 1577, when: "1577 to 1580", who: "Francis Drake", from: "Plymouth, England", text: "The second trip around the world, and a pirate raid on the way. The queen's share of the loot was worth more than her yearly income.",
      lines: ["-4.2,50.1,1577 -6.5,48.8 -10,43 -13,33 -18.5,25 -23.4,15,1578 -28,0 -37,-20 -47,-32 -56,-39.5 -64.5,-47.6 -66.8,-49.7,1578 -68.4,-52.5 -69.6,-52.5 -70.5,-53 -71.2,-54 -73.5,-53.2 -76,-53 -75.5,-43 -72.5,-33,1578 -72,-20 -78,-12 -82,-5 -85,5 -95,13 -108,17.5 -117,27 -124.5,37.5,1579 -150,30 180,18 150,10 135,8 127,5.5 126.8,0.8,1579 125.5,-3 124,-7 127.4,-7.8 127.6,-9 123,-11.2 115,-11 107,-8.7,1580 80,-20 50,-32 30,-37 18,-36.5 5,-25 -8,-5 -14.5,7.5,1580 -20,14 -21,25 -17,38 -10,46 -5.5,49 -4.2,50.1,1580"] },
    { id: "barentsz", y: 1596, when: "1596 to 1597", who: "Willem Barentsz", from: "Amsterdam", text: "Discovered Spitsbergen, then his ship froze in at Novaya Zemlya. The crew survived the winter in a hut built from the wreck, the first Europeans to do so that far north.",
      lines: ["4.5,53,1596 4,58 4,63 11,70 18,74.4,1596 12,77 10,79.8,1596 13,76.5 25,74.5 45,75.5 60,77.4 68.8,76.8,1596"] },
    { id: "hudson", y: 1610, when: "1610 to 1611", who: "Henry Hudson", from: "London", text: "Found the huge bay that has his name while looking for a way to China. After a winter in the ice his crew put him in a small boat and sailed home without him.",
      lines: ["1.5,51.5,1610 2.5,53.5 0,58 -10,61 -20,62.8 -30,62 -42,59 -55,60 -64.5,60.8 -70,61.9 -75,62.8 -78.5,62.5 -79.5,58.5 -80,55.3 -80.3,52.5,1610"] },
    { id: "tasman", y: 1642, when: "1642 to 1643", who: "Abel Tasman", from: "Batavia (Jakarta)", text: "The first European to see Tasmania, New Zealand and Fiji. He sailed all the way around Australia and never saw the mainland.",
      lines: ["106.7,-5.7,1642 105.2,-6.3 95,-12 75,-18 59,-20.3,1642 65,-32 90,-46 120,-48 144,-43.5 147.5,-44 149,-43,1642 160,-42 171,-42.5 172,-40.3,1642 172.4,-37 172.3,-34 176,-30 -175.5,-21.5,1643 -179,-17 178,-15.7 165,-7 160,-5 154.5,-4 151.7,-1.7 147,-1.4 141,-1.3 134.5,0.3 131,0.3 128.9,-1.7 126.8,-2.3 125.3,-3.5 124.2,-6 120,-6.6 115,-5.8 106.7,-5.7,1643"] },
    { id: "bering", y: 1741, when: "1741", who: "Vitus Bering", from: "Kamchatka, Russia", text: "A Dane in Russian service who reached Alaska from Asia. He died on the way back on the island that has his name. His ship's doctor described the sea cow named after him, extinct 27 years later.",
      lines: ["158.9,52.8,1741 162,50 172,47 -175,46 -160,49 -148,55 -144.5,59.6,1741 -152.2,56 -158,54.5 -165,52.5 -178,51 172,52 167,54.6,1741"] },
    { id: "baret", y: 1766, when: "1766 to 1775", who: "Jeanne Baret", from: "France", text: "Sailed with Bougainville disguised as a man, as the assistant of the ship's botanist. She became the first woman known to have travelled around the world.",
      lines: ["-1.8,46.8,1766 -8,45 -13,40 -22,25 -28,5 -34,-10 -39,-22 -43,-23.4,1767 -48,-29 -54.5,-35.8 -56.5,-38 -63,-46 -68.4,-52.5 -69.6,-52.5 -70.5,-53 -71.2,-54 -73.5,-53.2 -76,-52 -90,-40 -115,-22 -149.2,-17.4,1768 -170,-15 169,-15.7 155,-13 154.8,-7 153.7,-5 152.8,-4.7,1768 150,-1.5 141,-1.3 134.5,0.3 131,0.3 128.9,-1.7 126.8,-2.3 125.3,-3.5 124.2,-6 120,-6.6 115,-5.8 106.7,-5.7 105.2,-6.3 90,-12 57.2,-20,1768", "57.2,-20 45,-30 30,-36.5 18,-36.5 5,-25 -8,-5 -20,5 -26,25 -20,40 -8,46 -1.8,46.8,1775"] },
    { id: "cook1", y: 1768, when: "1768 to 1771", who: "James Cook, first voyage", from: "Plymouth, England", text: "Watched Venus pass the sun from Tahiti, then mapped New Zealand and the east coast of Australia. He lost no one to scurvy, which was unheard of.",
      lines: ["-4.2,50.1,1768 -7,48 -14,38 -17.5,32.5 -21,20 -25,5 -34,-10 -39,-22 -43,-23.4,1768 -52,-35 -62,-48 -64.5,-55.2 -67.5,-56.4,1769 -80,-52 -110,-35 -140,-20 -149.6,-17.4,1769 -152,-25 -165,-38 178.8,-38.7,1769 179,-37 174,-34 172,-35 173.4,-39.9 174.2,-40.5 174.6,-41.3 175.2,-42 176.5,-42 174,-45 170.5,-47 167,-47.5 165.8,-45 169.5,-42.7 171.8,-40.3 160,-38 151.5,-34.0,1770 152.9,-31.5 154,-28 153.7,-24.5 151,-22.5 149,-20 146.5,-18.5 145.7,-15.4,1770 143.7,-13 142.6,-10.5 137,-8.8 128,-10.8 118,-11 106,-8 105.2,-6.3 106.7,-5.7,1770 105.2,-6.3 80,-18 50,-32 30,-37 18,-36.5,1771 5,-25 -8,-5 -20,5 -26,25 -20,40 -7,48.5 -4.2,50.1,1771"] },
    { id: "cook2", y: 1772, when: "1772 to 1775", who: "James Cook, second voyage", from: "Plymouth, England", text: "Crossed the Antarctic Circle for the first time and showed that there is no big green southern continent. He came within about 120 km of Antarctica without seeing it.",
      lines: ["-4.2,50.1,1772 -7,48 -17.5,32.5 -23.4,14.7 -15,-5 5,-28 17.5,-34.9,1772 25,-50 39,-66.6,1773 60,-60 100,-60 140,-52 165,-47 166,-46,1773 164,-42 172,-40.2 174.2,-40.5 174.6,-41.3 175.5,-42.2 -170,-42 -140,-40 -149.6,-17.4,1773 -175.2,-20.5 178,-32 179,-40 176,-42 -178,-55 -150,-64 -107,-71.2,1774 -105,-45 -109.8,-27.3,1774 -139.3,-10.2 -149.6,-17.4 169.8,-19.7,1774 163,-19.8 168,-24 172,-40.2 174.2,-40.5 174.6,-41.3 175.5,-42.2 -170,-52 -120,-55 -75,-55.8 -67.5,-56.4 -55,-55.8 -38,-54.9,1775 -26,-58 5,-50 17.5,-34.9,1775 -5,-16 -20,5 -28,38 -10,47 -4.2,50.1,1775"] },
    { id: "humboldt", y: 1799, when: "1799 to 1804", who: "Alexander von Humboldt", from: "Berlin", text: "Went up the Orinoco, climbed Chimborazo higher than anyone before him and measured everything on the way. He described nature as one connected web.", land: 1,
      lines: ["-8.4,43.4,1799 -16.5,28.3,1799 -64.2,10.5,1799 -66.9,10.5 -67.5,7.7,1800 -67.5,2 -66,3.5 -63.5,8.1 -64.6,10.1 -82.4,23.1,1800 -75.5,10.4,1801 -74.1,4.7,1801 -78.5,-0.2,1802 -78.8,-1.5,1802 -77,-12,1802 -79.9,-2.2 -99.9,16.8,1803 -99.1,19.4,1803 -96.1,19.2 -82.4,23.1,1804 -75.2,40,1804 -0.6,44.9,1804"] },
    { id: "lewis", y: 1804, when: "1804 to 1806", who: "Lewis and Clark", from: "St. Louis, USA", land: 1, text: "Crossed North America to the Pacific and back. Sacagawea, a Shoshone teenager with a baby on her back, translated and helped to win the trust they depended on.",
      lines: ["-90.2,38.6,1804 -94.6,39.1 -96,41.3 -100.3,44.4 -101.4,47.3,1804 -106.4,48 -111.3,47.5,1805 -113.4,45 -116,46.4 -119,46.2 -123.9,46.2,1805"] },
    { id: "beagle", y: 1831, when: "1831 to 1836", who: "Charles Darwin on the Beagle", from: "Plymouth, England", text: "He was 22, seasick for most of five years, and collected everything. The birds and tortoises of the Galápagos later pointed him to evolution.",
      lines: ["-4.2,50.1,1831 -7,48 -14,38 -19,25 -23.4,15,1832 -28,0 -34,-8 -37.5,-13.2,1832 -38,-20 -43,-23.4,1832 -48,-29 -54.5,-35.8,1832 -56.5,-38 -61,-41 -65,-49 -61,-51.2,1833 -64,-54 -67,-56.3 -74.5,-55 -77,-51.5 -76.5,-48 -75,-41 -72.2,-33,1834 -72,-22 -77.6,-12.2,1835 -84,-5 -90.4,-1.2,1835 -120,-10 -149.6,-17.4,1835 -175,-25 175,-33.5 174.7,-34.9,1835 160,-35 151.6,-34,1836 150.5,-38 148.3,-43 147.5,-44,1836 135,-40 117.9,-35.6,1836 113,-35.2 100,-20 96.9,-12.2,1836 57.2,-20,1836 45,-30 30,-36.5 18,-35.5,1836 -5.7,-16,1836 -14.4,-8 -38,-13.5,1836 -33.5,-7 -30,5 -25,30 -8,48 -5.2,50.0,1836"] },
    { id: "livingstone", y: 1853, when: "1853 to 1856", who: "David Livingstone", from: "Scotland", land: 1, text: "The first European to cross Africa from coast to coast. His companions, who knew the way and carried the loads, led him to the falls they called the Smoke that Thunders.",
      lines: ["24,-18.3,1853 23,-14 20,-11.5 13.2,-8.8,1854 20,-11.5 23,-14 24,-17.5 25.9,-17.9,1855 30,-15.8 33.6,-16.2 36.9,-17.9,1856"] },
    { id: "bly", y: 1889, when: "1889 to 1890", who: "Nellie Bly", from: "New York", text: "A reporter who wanted to beat Jules Verne's 80 days with one small bag. She needed 72 and travelled most of the way alone.", land: 1,
      lines: ["-74,40.7,1889 -50,43 -1.4,50.9 2.3,49.9 17.9,40.6,1889 32.3,31.3 32.6,29.9 38,20 43.2,12.7 45,12.5 60,11 79.8,6.9,1889 95,5.9 100.3,5.4 103.8,1.2,1889 110,12 114.2,22.3,1889 122,27 131,30.5 139.7,35.4,1890 180,42 -150,41 -122.4,37.8,1890 -119,35.4 -105,35.6 -94.6,39.1 -87.6,41.9 -80,40.4 -74,40.7,1890"] },
    { id: "nansen", y: 1893, when: "1893 to 1896", who: "Fridtjof Nansen and the Fram", from: "Oslo", text: "Let his ship freeze into the ice on purpose to drift towards the North Pole. It worked: the Fram came out near Spitsbergen three years later.",
      lines: ["10.6,59,1893 9,57.7 5,58.2 3.5,61 8,65 14,69.5 24,71.6 32,70.9 45,70.6 57.5,70.2 62,70.3 72,74 90,76.4 104,78.2 125,77.5 137,78.7,1893 110,82 100,84.1,1895 66,85.9,1895 30,84 12,83 10,80,1896 12,74 17,70.6"] },
    { id: "amundsen", y: 1903, when: "1903 to 1906", who: "Roald Amundsen, Northwest Passage", from: "Oslo", text: "The first to sail through the Arctic islands of Canada, a route people had searched for 400 years. He spent two winters with the Netsilik Inuit and learned from them how to live in the cold.",
      lines: ["10.6,59,1903 8,57.4 4,58.5 0,59.5 -20,59.5 -43,58.7 -52,62 -55,68 -60,73 -66,75.5 -75,74.1 -85,74.2 -92,74.5 -96.2,73.5 -96.4,71.5 -96,69.5 -95.9,68.5,1903 -98,68.5 -103,68.5 -108,68.4 -114,68.3 -116,69.5 -122,70.5 -130,70.8 -138,69.6,1905 -150,71 -157,71.7 -163,70.5 -167.5,68.7 -168.5,65.8 -167,64.2 -165.5,64.3,1906"] },
  ].sort((a, b) => a.y - b.y);
  const eraOf = j => ERAS.find(e => j.y < e[0]);
  J.forEach(j => {
    j.pts = j.lines.map(l => l.split(" ").map(s => s.split(",").map(Number)));
    j.stops = j.pts.flat();
    j.geo = { type: "MultiLineString", coordinates: j.pts.map(l => l.map(p => [p[0], p[1]])) };
    j.color = eraOf(j)[2];
    // how far along the whole journey each stop lies, 0 to 1 (for the growing line)
    let sum = 0; const at = j.pts.map(l => l.map((p, i) => (sum += i ? d3.geoDistance(l[i - 1], p) : 0)));
    j.far = at.map(l => l.map(v => v / sum));
  });
  const ylab = y => (y < 0 ? `${-y} BC` : String(y));
  const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { return null; } };

  const NOT_EUROPE = ["polynesia", "zhangqian", "xuanzang", "battuta", "zhenghe", "lewis", "bly"];

  // ---- state: at = the last journey shown (J.length = all of them), pick = one journey chosen in the legend
  let at = J.length, pick = null, g = null;
  const isOn = () => window.ACTIVE_MODE?.id === "explorers";
  const cur = () => J.find(j => j.id === pick) || (at < J.length ? J[at] : null);
  const shown = () => (pick ? J.filter(j => j.id === pick) : J.slice(0, at + 1));

  // which countries a journey stopped in (worked out once, when the map is opened)
  let byCountry = null;
  function visits() {
    if (byCountry) return byCountry;
    byCountry = {};
    const boxes = APP.shapes.filter(d => d.properties.id).map(d => [d, d3.geoBounds(d)]);
    for (const j of J) for (const p of j.stops) {
      const hit = boxes.find(([d, [[w, s], [e, n]]]) => p[1] >= s - .6 && p[1] <= n + .6 && (w <= e ? p[0] >= w - .6 && p[0] <= e + .6 : p[0] >= w || p[0] <= e) && [[0, 0], [.6, 0], [-.6, 0], [0, .6], [0, -.6]].some(([a, b]) => d3.geoContains(d, [p[0] + a, p[1] + b])));
      if (hit) (byCountry[hit[0].properties.id] ||= new Set()).add(j.who.replace(/,.*/, ""));
    }
    return byCountry;
  }

  // v0.14.2: the newest journey grows by drawing only the part travelled so far. It used to be one dashed line with a moving gap,
  // but dashes are measured on the screen and the line on the map, so zoomed in the end showed up before the middle.
  let growing = null, lastPath = null;   // growing = { id, t: 0..1, timer }
  const partOf = j => (growing?.id === j.id ? growing.t : 1);
  function geoUpTo(j, t) {
    if (t >= 1) return j.geo;
    const out = [];
    j.pts.forEach((l, n) => {
      const far = j.far[n]; if (far[0] > t) return;
      const c = [l[0].slice(0, 2)];
      for (let i = 1; i < l.length; i++) {
        if (far[i] <= t) { c.push(l[i].slice(0, 2)); continue; }
        c.push(d3.geoInterpolate(l[i - 1], l[i])((t - far[i - 1]) / (far[i] - far[i - 1])));
        break;
      }
      if (c.length > 1) out.push(c);
    });
    return { type: "MultiLineString", coordinates: out };
  }
  const reached = (j, p) => { const t = partOf(j); return t >= 1 || j.pts.some((l, n) => l.some((q, i) => q[0] === p[0] && q[1] === p[1] && j.far[n][i] <= t)); };
  function draw(sel, path) {
    g = sel; lastPath = path;
    const on = isOn();
    sel.attr("class", "journeys").style("display", on ? null : "none");
    if (!on) return;
    const list = shown(), c = cur();
    sel.selectAll("path.jr").data(list, j => j.id).join(e => e.append("path").attr("class", "jr").attr("fill", "none"))
      .attr("d", j => path(geoUpTo(j, partOf(j)))).attr("stroke", j => j.color).classed("back", j => c && j !== c).classed("front", j => j === c).classed("land", j => !!j.land);
    // where they got to, only for the journey in focus: a dot per dated stop
    const s = c ? c.stops.filter(p => p[2] != null).filter((p, i, a) => a.findIndex(q => q[0] === p[0] && q[1] === p[1]) === i) : list.map(j => j.pts[0][0]);
    const k = APP.globe ? 1 : 1 / APP.k;
    sel.selectAll("circle").data(s).join("circle").attr("r", (c ? 3.4 : 2.2) * k).attr("class", c ? "stop" : "stop start")
      .attr("transform", p => { const q = path.projection()(p); return q ? `translate(${q})` : null; })
      .style("display", p => (APP.project(p) && (!c || reached(c, p)) ? null : "none"));
    sel.select("path.front").raise(); sel.selectAll("circle").raise();
  }
  // let the journey in focus travel its route
  function halt() { growing?.timer?.stop(); growing = null; }
  function grow() {
    const j = cur(); halt();
    if (!j || !isOn() || matchMedia("(prefers-reduced-motion: reduce)").matches) { if (g) APP.redrawLayers(); return; }
    const me = growing = { id: j.id, t: 0 };
    me.timer = d3.timer(ms => {
      if (growing !== me || !isOn() || cur() !== j) { me.timer.stop(); if (growing === me) { growing = null; APP.redrawLayers(); } return; }
      me.t = d3.easeCubicInOut(Math.min(1, ms / 1700));
      g.select("path.front").attr("d", lastPath(geoUpTo(j, me.t)));
      g.selectAll("circle").style("display", p => (APP.project(p) && reached(j, p) ? null : "none"));
      if (ms >= 1700) { halt(); APP.redrawLayers(); }
    });
    APP.redrawLayers();
  }

  // ---- what is under the pointer: the nearest line on the screen --------------------------------------------------
  function near(ll) {
    if (!ll) return null;
    const q = APP.project(ll); if (!q) return null;
    const lim = matchMedia("(pointer: coarse)").matches ? 24 : 12;
    let best = null;
    for (const j of shown()) for (const l of j.pts) for (let i = 1; i < l.length; i++) {
      const a = l[i - 1], b = l[i], f = d3.geoInterpolate(a, b), n = Math.max(1, Math.ceil(d3.geoDistance(a, b) / .06));
      let p = APP.project(a);
      for (let s = 1; s <= n; s++) {
        const r = APP.project(f(s / n));
        if (p && r && Math.hypot(r[0] - p[0], r[1] - p[1]) < 400) {
          const dx = r[0] - p[0], dy = r[1] - p[1], t = Math.max(0, Math.min(1, ((q[0] - p[0]) * dx + (q[1] - p[1]) * dy) / (dx * dx + dy * dy || 1)));
          const dist = Math.hypot(q[0] - p[0] - t * dx, q[1] - p[1] - t * dy);
          if (dist < lim && (!best || dist < best.dist)) best = { j, l, i, dist };
        }
        p = r;
      }
    }
    return best;
  }
  function hover(ll) {
    const h = near(ll); if (!h) return null;
    // the year here: between the last and the next stop with a date
    const back = h.l.slice(0, h.i).reverse().find(p => p[2] != null), next = h.l.slice(h.i).find(p => p[2] != null);
    const a = back?.[2], b = next?.[2];
    const here = a != null && b != null ? (a === b ? `here in ${ylab(a)}` : `here between ${ylab(a)} and ${ylab(b)}`) : a != null ? `here after ${ylab(a)}` : b != null ? `here before ${ylab(b)}` : "";
    return `<strong><span class="tt-sw" style="background:${h.j.color}"></span>${esc(h.j.who)}</strong><br><span class="tt-value">${esc(h.j.when)}${h.j.y < 0 && !here ? "" : here ? ` · ${here}` : ""}</span><br><span class="tt-note">${esc(h.j.text)}</span>`;
  }

  MODES.push({
    id: "explorers", noRows: true, label: "Explorers", title: "Great journeys", filterable: false, showVisitedToggle: false, tapInfo: true, anywhere: true, noDataFill: "var(--jr-land)",
    legend: [], classify: () => null, hover,
    value: c => { const v = visits()[c.id]; return v ? `Stops here: ${[...v].join(", ")}` : "None of these journeys stopped here"; },
    get header() {
      const c = cur();
      const eu = J.filter(j => !NOT_EUROPE.includes(j.id)).length;
      return `<p class="jr-note"><b>A very Eurocentric list:</b> ${eu} of the ${J.length} journeys are by Europeans. Most places they “discovered” already had people living there.</p><div class="jr-list">${ERAS.map(([, name, color], i) => { const l = J.filter(j => eraOf(j) === ERAS[i]); return `<p class="jr-era"><span class="sw" style="background:${color}"></span>${name}</p>` +
        l.map(j => `<button type="button" class="jr-item${c === j ? " on" : ""}" data-journey="${j.id}"><span>${esc(j.who)}</span><small>${ylab(j.y)}</small></button>`).join(""); }).join("")}</div>` +
        (c ? `<div class="jr-story"><strong>${esc(c.who)}</strong><span class="small">${esc(c.when)}, from ${esc(c.from)}</span><p>${esc(c.text)}</p>${SHARE.button(SURPRISE.titleOf(c.id))}${pick ? `<button type="button" class="link" data-journey="">Show all journeys</button>` : ""}</div>` : "");
    },
    note: "Routes are simplified and drawn by us through the main stops. The choice is very Eurocentric, like most books about explorers: great travellers from Asia, Africa and the Americas are missing because far less was written down or passed on about them in Europe.",
  });
  if (window.MAP_INFO) MAP_INFO.explorers = { what: `${J.length} famous journeys from the Polynesian canoes to 1906.`, src: "Our own drawing from general history books and encyclopedias", ed: "" };

  // ---- year bar ---------------------------------------------------------------------------------------------------------
  const PLAY = `<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z"/></svg>`;
  const PAUSE = `<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M7 5.5h3.5v13H7zM13.5 5.5H17v13h-3.5z"/></svg>`;
  let bar = null, timer = 0;
  function sync() {
    if (!bar) return;
    const c = cur();
    bar.querySelector("input").value = pick ? J.findIndex(j => j.id === pick) : at;
    bar.querySelector(".yb-year").textContent = c ? ylab(c.y) : "All";
    bar.querySelector(".yb-era").textContent = c ? c.who : `${J.length} journeys`;
  }
  const stop = () => { clearTimeout(timer); timer = 0; if (bar) bar.querySelector(".yb-play").innerHTML = PLAY; };
  function set(i, { by } = {}) {
    if (by !== "play") stop();
    at = Math.max(0, Math.min(J.length, i)); pick = null;
    APP.paint(); sync(); if (by) { grow(); if (at < J.length) focus(J[at]); }
  }
  const step = () => { if (at >= J.length) return stop(); set(at + 1, { by: "play" }); timer = at < J.length ? setTimeout(step, 2300) : (stop(), 0); };
  function yearBar() {
    if (!bar) {
      bar = document.createElement("div"); bar.className = "year-bar jr-bar"; bar.hidden = true;
      bar.innerHTML = `<button type="button" class="yb-play" title="Play the journeys" aria-label="Play the journeys">${PLAY}</button><button type="button" class="yb-prev" aria-label="Earlier">‹</button>
        <div class="yb-mid"><output class="yb-year"></output><input type="range" min="0" max="${J.length}" step="1" aria-label="Journey"><div class="yb-ends"><span class="yb-era"></span></div></div>
        <button type="button" class="yb-next" aria-label="Later">›</button>`;
      document.querySelector(".map-wrap").appendChild(bar);
      const now = () => (pick ? J.findIndex(j => j.id === pick) : at);
      bar.querySelector("input").addEventListener("input", ev => set(Number(ev.target.value)));
      bar.querySelector("input").addEventListener("change", () => { grow(); if (at < J.length) focus(J[at]); });
      bar.querySelector(".yb-prev").onclick = () => set(now() - 1, { by: "step" });
      bar.querySelector(".yb-next").onclick = () => set(now() + 1, { by: "step" });
      bar.querySelector(".yb-play").onclick = () => { if (timer) return stop(); if (at >= J.length) at = -1; bar.querySelector(".yb-play").innerHTML = PAUSE; step(); };
    }
    return bar;
  }
  document.addEventListener("click", ev => {
    const b = ev.target.closest?.("[data-journey]"); if (!b) return;
    stop(); pick = b.dataset.journey && b.dataset.journey !== pick ? b.dataset.journey : null; at = J.length;
    APP.paint(); sync(); grow();
    if (pick) focus(J.find(j => j.id === pick));
  });
  function choose(id) { stop(); pick = id; at = J.length; APP.paint(); sync(); grow(); }   // js/surprise.js; it moves the map itself
  // move the map so the middle of the journey is in view
  function focus(j) { if (!APP.globe && !APP.phone) return; 
    const [[w, s], [e, n]] = d3.geoBounds(j.geo), span = Math.max((e - w + 360) % 360, (n - s) * 1.1), wide = span > 200, p = j.stops[Math.floor(j.stops.length / 2)];
    APP.flyTo(wide ? [p[0], p[1]] : [w + ((e - w + 360) % 360) / 2, (s + n) / 2], wide ? 1 : Math.max(1, Math.min(5, 110 / span)));
  }
  document.addEventListener("atlas:mode", ev => {
    const on = ev.detail === "explorers";
    if (on || bar) { yearBar().hidden = !on; if (on) { document.body.classList.add("has-year-bar"); sync(); } else stop(); }
  });
  const wait = () => { if (window.APP) APP.addLayer(draw); else setTimeout(wait, 60); };
  wait();
  return { J, choose, get at() { return at; } };
})();
