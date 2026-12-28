#!/bin/bash
# Starts the test build on simulated devices, checks it and takes pictures: try-out.sh <TravelAtlas.app> <folder for pictures>
set -uo pipefail
APP=$1; OUT=$2; ID=eu.cestmalte.travelatlas.test; mkdir -p "$OUT"; FAILED=0

# try <device> <name> <script> [-landscape]: a fresh start, runs the script in the map, takes a picture
try() {
  local log="$OUT/$2.txt"
  xcrun simctl terminate "$1" $ID 2>/dev/null
  : > "$log"
  xcrun simctl launch --stdout="$log" --stderr="$log.err" "$1" $ID -js "$3" ${4:-} >/dev/null
  for _ in $(seq 90); do grep -q "^RESULT" "$log" && break; sleep 1; done
  sleep 3
  xcrun simctl io "$1" screenshot "$OUT/$2.png" >/dev/null 2>&1
  echo "== $2: $(grep '^RESULT' "$log" || echo 'NO RESULT')"
  # the picture also goes into the log, small, so it can be looked at without downloading anything
  # App Store pictures go in at full size
  if [[ $2 == store-* ]]; then
    sips -s format jpeg -s formatOptions 88 "$OUT/$2.png" --out "$OUT/$2.jpg" >/dev/null 2>&1
    base64 -i "$OUT/$2.jpg" | fold -w 50000 | sed "s/^/STORE $2 /"; echo; return
  fi
  sips -Z 1000 -s format jpeg -s formatOptions 60 "$OUT/$2.png" --out "$OUT/$2.small.jpg" >/dev/null 2>&1
  echo "PICTURE $2 $(base64 -i "$OUT/$2.small.jpg")"; rm -f "$OUT/$2.small.jpg"
}
expect() { grep -q "$2" "$OUT/$1.txt" || { echo "FAILED: $1 should say $2"; FAILED=1; }; }

start() {
  local udid
  udid=$(xcrun simctl create "atlas-$2" "$1") || exit 1
  xcrun simctl boot "$udid"; xcrun simctl bootstatus "$udid" -b >/dev/null
  xcrun simctl status_bar "$udid" override --time 9:41 --batteryState charged --batteryLevel 100 --cellularBars 4 --wifiBars 3
  xcrun simctl install "$udid" "$APP"
  [ "$2" = check ] && xcrun simctl privacy "$udid" grant location $ID
  xcrun simctl location "$udid" set 50.11,8.68
  echo "$udid" > "$OUT/udid"
}

ME='localStorage.setItem("worldmap.profile.v1", JSON.stringify({passports:["DEU"],home:"DEU",plug:null,visited:["DEU","FRA","ITA","ESP","JPN","PRT","NLD","AUT","THA","USA"],wonders:[]}));localStorage.setItem("atlas.holdhint","1");'
WAIT='await new Promise(r => setTimeout(r, 1500));'

PHONE=$(xcrun simctl list devices available | sed -n "s/^ *\(iPhone [0-9]* Pro Max\) (.*/\1/p" | sort -V | tail -1)
start "$PHONE" check; P=$(cat "$OUT/udid")
try "$P" phone-first-start 'return "ready " + Object.keys(COUNTRIES).length'
expect phone-first-start "ready 19"
try "$P" phone-bridge "$ME"'
  const out = {};
  await navigator.clipboard.writeText("see " + location.href); out.copied = true;
  out.permission = (await navigator.permissions.query({ name: "geolocation" })).state;
  out.place = await new Promise(r => navigator.geolocation.getCurrentPosition(p => r(p.coords.latitude.toFixed(1) + "," + p.coords.longitude.toFixed(1)), e => r("error " + e.code)));
  out.share = navigator.canShare({ files: [new File(["x"], "x.png")] });
  out.missing = (await fetch("data/nothing.json")).status;
  out.history = (await (await fetch("data/borders.json")).text()).length > 9e6;
  await new Promise(r => setTimeout(r, 1000));
  return JSON.stringify(out);'
expect phone-bridge '"permission":"granted"'; expect phone-bridge '"place":"50.1,8.7"'; expect phone-bridge '"missing":404'; expect phone-bridge '"history":true'
echo "== copied: $(xcrun simctl pbpaste "$P")"
xcrun simctl pbpaste "$P" | grep -q "https://cestmalte.eu/explore/" || { echo "FAILED: a copied link should lead to the website"; FAILED=1; }
# the user's data survives when the web storage is lost
DATA=$(xcrun simctl get_app_container "$P" $ID data)
xcrun simctl terminate "$P" $ID; rm -rf "$DATA/Library/WebKit"
try "$P" phone-restored 'return localStorage.getItem("worldmap.profile.v1") || "lost"'
expect phone-restored '"JPN"'
echo "== fresh data: $(find "$DATA/Library/Application Support" -type f | sed "s#$DATA##" | tr '\n' ' ')"
try "$P" phone-country 'APP.setMode?.("visa"); location.hash = "mode=visa"; '"$WAIT"' window.atlasApp.open("c=JPN"); '"$WAIT"' return APP.state.selected'
expect phone-country JPN
try "$P" phone-travels 'window.atlasApp.open("do=travels"); '"$WAIT"' return !!document.querySelector("dialog[open]")'
expect phone-travels 1
try "$P" phone-share 'EXPLORE.share({ title: "Travel Atlas", url: location.href }); '"$WAIT"' return "asked"'
try "$P" phone-dark 'THEME.set("dark"); location.hash = "mode=budget"; '"$WAIT"' return document.documentElement.dataset.theme'
expect phone-dark dark
try "$P" phone-history 'THEME.set("auto"); location.hash = "mode=history"; await new Promise(r => setTimeout(r, 5000)); return APP.state.mode.id'
try "$P" phone-night 'location.hash = "mode=night"; await new Promise(r => setTimeout(r, 6000)); return APP.state.mode.id'
try "$P" phone-mountains 'location.hash = "mode=physical"; await new Promise(r => setTimeout(r, 6000)); return APP.state.mode.id'
for m in earth wind quakes storms drift migrations; do
  try "$P" "phone-$m" "location.hash = 'mode=$m'; await new Promise(r => setTimeout(r, 6000)); return APP.state.mode.id"
  expect "phone-$m" "$m"
done
# the closed legend: the map's name and "All maps" above the timeline
try "$P" phone-closed 'document.querySelector(".lg-hide").click(); location.hash = "mode=night"; await new Promise(r => setTimeout(r, 3000)); return document.querySelector(".lg-all2").offsetHeight + " high"'
expect phone-closed "44 high"
try "$P" phone-landscape-closed 'location.hash = "mode=night"; await new Promise(r => setTimeout(r, 3000)); return "ok"' -landscape
try "$P" phone-reopened 'document.querySelector(".lg-show").click(); await new Promise(r => setTimeout(r, 1000)); return document.querySelector("#legend").className'
try "$P" phone-landscape 'location.hash = "mode=visa&c=JPN"; await new Promise(r => setTimeout(r, 3000)); return innerWidth + "x" + innerHeight' -landscape
try "$P" phone-landscape-map 'APP.select(null); location.hash = "mode=budget"; await new Promise(r => setTimeout(r, 3000)); return "ok"' -landscape
xcrun simctl shutdown "$P"

# App Store pictures: a phone in the size Apple asks for (6.3") and the 13" iPad
SLOW='await new Promise(r => setTimeout(r, 2500));'
store() {
  try "$1" "$2-0" "$ME"' location.reload(); return "ok"'
  try "$1" "store-$2-1-visa" 'location.hash = "mode=visa"; '"$SLOW"' return "ok"'
  try "$1" "store-$2-2-country" 'location.hash = "mode=visa&c=JPN"; '"$SLOW"' return APP.state.selected'
  try "$1" "store-$2-3-budget" 'APP.select(null); location.hash = "mode=budget"; '"$SLOW"' return "ok"'
  try "$1" "store-$2-4-season" 'location.hash = "mode=season"; '"$WAIT"' const m = document.getElementById("month"); m.value = [...m.options].find(o => o.text.startsWith("May")).value; m.dispatchEvent(new Event("change", { bubbles: true })); '"$SLOW"' return APP.state.mode.id'
  try "$1" "store-$2-5-history" 'location.hash = "mode=history"; '"$SLOW$SLOW"' return APP.state.mode.id'
  try "$1" "store-$2-6-visited" 'location.hash = "mode=visited"; '"$SLOW"' return APP.state.mode.id'
}
start "iPhone 18 Pro" phone; S=$(cat "$OUT/udid"); store "$S" phone; xcrun simctl shutdown "$S"
start "iPad Pro 13-inch (M5)" tablet; T=$(cat "$OUT/udid"); store "$T" tablet
try "$T" tablet-maps 'document.querySelector(".mode-btn").click(); '"$WAIT"' return "ok"'
xcrun simctl shutdown "$T"
rm -f "$OUT/udid"
exit $FAILED
