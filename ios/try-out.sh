#!/bin/bash
# Starts the test build on simulated devices, checks it and takes pictures: try-out.sh <TravelAtlas.app> <folder for pictures>
set -uo pipefail
APP=$1; OUT=$2; ID=eu.cestmalte.travelatlas.test; mkdir -p "$OUT"; FAILED=0

# try <device> <name> <script>: a fresh start, runs the script in the map, takes a picture
try() {
  local log="$OUT/$2.txt"
  xcrun simctl terminate "$1" $ID 2>/dev/null
  xcrun simctl launch --console-pty "$1" $ID -js "$3" > "$log" 2>&1 &
  local pid=$!
  for _ in $(seq 90); do grep -q "^RESULT" "$log" && break; sleep 1; done
  sleep 3
  xcrun simctl io "$1" screenshot "$OUT/$2.png" >/dev/null 2>&1
  kill $pid 2>/dev/null; wait $pid 2>/dev/null
  echo "== $2: $(grep '^RESULT' "$log" || echo 'NO RESULT')"
  # the picture also goes into the log, small, so it can be looked at without downloading anything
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
  xcrun simctl privacy "$udid" grant location $ID
  xcrun simctl location "$udid" set 50.11,8.68
  echo "$udid" > "$OUT/udid"
}

ME='localStorage.setItem("worldmap.profile.v1", JSON.stringify({passports:["DEU"],home:"DEU",plug:null,visited:["DEU","FRA","ITA","ESP","JPN","PRT","NLD","AUT","THA","USA"],wonders:[]}));localStorage.setItem("atlas.holdhint","1");'
WAIT='await new Promise(r => setTimeout(r, 1500));'

PHONE=$(xcrun simctl list devices available | sed -n "s/^ *\(iPhone [0-9]* Pro Max\) (.*/\1/p" | sort -V | tail -1)
start "$PHONE" phone; P=$(cat "$OUT/udid")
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
xcrun simctl shutdown "$P"

start "iPad Pro 13-inch (M5)" tablet; T=$(cat "$OUT/udid")
try "$T" tablet-start "$ME"' location.hash = "mode=visa"; '"$WAIT"' return "ok"'
try "$T" tablet-country 'window.atlasApp.open("c=ITA"); '"$WAIT"' return APP.state.selected'
expect tablet-country ITA
xcrun simctl shutdown "$T"
rm -f "$OUT/udid"
exit $FAILED
