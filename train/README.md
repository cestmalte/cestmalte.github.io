# Maintal Ost board

A small always-on display for an old iPhone: the next trains from Maintal Ost with live delays, the time, temperature, rain for the next 12 hours and what to wear. The scene follows the real daylight and weather, and the trains move toward the platform during the last 30 minutes before departure. One static page, no build step, no keys.

| What | Source | How often |
| --- | --- | --- |
| Trains and delays | [Transitous](https://transitous.org/api/) (non-commercial, open-source projects only) | Every 1 to 4 minutes, every 5 at night |
| Weather | DWD through [Bright Sky](https://brightsky.dev/), with [Open-Meteo](https://open-meteo.com/) as backup | Every 10 minutes |

- **Dark mode:** the button at the top right switches between Auto, Dark and Light. Auto turns dark after sunset or when the phone itself is in dark mode. Between 22:00 and 06:00 the dark screen is dimmed.
- **Full screen:** upright, an iPhone always shows the time, Wi-Fi and battery above a web page. Turned sideways it hides them. Devices with a full-screen function get a button at the top right.
- **Screen on:** the page holds a screen wake lock. Safari grants it only after one tap and drops it on reload, so also set Auto-Lock to Never on the phone.
- **New versions:** the page compares itself with the published file once an hour and reloads only when it changed.
- **Another station:** change `STOP`, `LAT` and `LON` at the top of the script in `index.html`. Find the ID with `https://api.transitous.org/api/v1/geocode?text=Station+name`. The direction names (Frankfurt, Hanau) are in `drawTrains()`, the drawing is in `sceneArt()` and `frankfurt()`.
- **Clothes:** the temperature limits are in `outfit()`. It looks at the coldest "feels like" value of the next 9 hours.
- **Credit:** Transitous asks for a visible link to its sources. The line shows for 10 seconds after opening the page and after every tap, so please keep it.
- **Limit:** replacement buses are not shown. During construction work, check rmv.de.

Code: MIT (see `LICENSE`). Font: Barlow, SIL Open Font License (see `fonts/OFL.txt`).
