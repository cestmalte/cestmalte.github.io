# Maintal Ost board

A small always-on display for an old iPhone: the next trains from Maintal Ost with live delays, the time, temperature, rain for the next 12 hours and what to wear. One static page, no build step, no keys.

| What | Source | How often |
| --- | --- | --- |
| Trains and delays | [Transitous](https://transitous.org/api/) (non-commercial, open-source projects only) | Every 1 to 2 minutes, every 5 at night |
| Weather | DWD through [Bright Sky](https://brightsky.dev/), with [Open-Meteo](https://open-meteo.com/) as backup | Every 10 minutes |

- **Another station:** change `STOP`, `LAT` and `LON` at the top of the script in `index.html`. Find the ID with `https://api.transitous.org/api/v1/geocode?text=Station+name`. The direction names (Frankfurt, Hanau) are in the two buttons.
- **Clothes:** the temperature limits are in `outfit()`. It looks at the coldest "feels like" value of the next 9 hours.
- **Limit:** replacement buses are not shown. During construction work, check rmv.de.

Code: MIT (see `LICENSE`). Font: Barlow, SIL Open Font License (see `fonts/OFL.txt`).
