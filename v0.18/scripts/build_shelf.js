/* Builds data/shelf.webp and data/shelf.json: the small pictures of all maps on the map shelf (js/shelf.js).
   Usage: node scripts/build_shelf.js            run it again when a map is added or changes its colours; a map without a
                                                 picture gets stripes in its own colours until then
   Needs playwright (Chromium) and ImageMagick with WebP. It opens this folder, shows every map flat and takes a picture. */
const fs = require("fs"), os = require("os"), path = require("path"), http = require("http"), { execFileSync } = require("child_process");
const { chromium } = require("playwright");
const root = path.join(__dirname, ".."), COLS = 10, W = 284, H = 156, PAGES = 4;
const TYPE = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png" };
const HIDE = ".year-bar,.hbar,.hcard,.hstory,.wonder-note,#legend,.topbar,.zoom,.credit,.hold-tip,.atlas-toast,.tooltip{visibility:hidden!important}";
(async () => {
  const srv = http.createServer((q, r) => {
    const f = path.join(root, path.normalize(decodeURIComponent(new URL(q.url, "http://x").pathname)).replace(/\/$/, "/index.html"));
    if (!f.startsWith(root) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { "content-type": TYPE[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(r);
  }).listen(0, "127.0.0.1");
  await new Promise(r => srv.once("listening", r));
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "shelf-")), b = await chromium.launch();
  let ids;
  await Promise.all([...Array(PAGES).keys()].map(async n => {
    const cx = await b.newContext({ viewport: { width: 900, height: 560 }, serviceWorkers: "block" }), p = await cx.newPage();
    await p.addInitScript(() => { localStorage["worldmap.profile.v1"] = JSON.stringify({ passports: ["DEU"], home: "DEU", wonders: [], visited: ["FRA", "THA", "PER", "IND", "ITA", "BRA", "EGY", "VNM", "USA", "MAR", "AUS"] }); localStorage["atlas.theme"] = "light"; localStorage["atlas.names"] = "off"; localStorage["atlas.holdhint"] = "1"; });
    await p.goto(`http://127.0.0.1:${srv.address().port}/`); await p.waitForFunction(() => window.APP && window.COUNTRIES); await p.waitForTimeout(2500);
    if (await p.evaluate(() => document.querySelector("#map").classList.contains("globe"))) await p.evaluate(() => document.querySelector(".view-toggle").click());
    await p.addStyleTag({ content: HIDE }); await p.waitForTimeout(1200);
    const all = await p.evaluate(() => FAMILIES.entries().flatMap(e => e.maps.map(m => m[0]))); if (!n) ids = all;
    for (const id of all.filter((_, i) => i % PAGES === n)) {
      await p.evaluate(m => APP.setMode(m), id);
      await p.waitForTimeout(/^(plain|physical|night|earth|wind|quakes|storms|drift|migrations|history|explorers|climate)$/.test(id) ? 4500 : 900);
      // these two start as an animation: show the storms of one month and all earthquakes instead
      if (id === "storms") { await p.evaluate(() => { STORMS.setBy("month"); STORMS.setMonth(8); }); await p.waitForTimeout(2500); }
      if (id === "quakes") { await p.evaluate(() => QUAKES.at(null)); await p.waitForTimeout(2500); }
      await p.screenshot({ path: path.join(tmp, id + ".png"), clip: { x: 92, y: 58, width: 768, height: 422 } });
    }
  }));
  await b.close(); srv.close();
  execFileSync("montage", [...ids.map(id => path.join(tmp, id + ".png")), "-resize", `${W}x${H}!`, "-tile", `${COLS}x`, "-geometry", "+0+0", "-define", "webp:method=6", "-quality", "68", path.join(root, "data/shelf.webp")]);
  fs.writeFileSync(path.join(root, "data/shelf.json"), JSON.stringify({ cols: COLS, rows: Math.ceil(ids.length / COLS), ids: ids.map(id => (id === "visa-p0" ? "visa" : id)) }) + "\n");
  fs.rmSync(tmp, { recursive: true });
})();
