/* The small pages behind the links of the fun facts: /fact/<name>/ shows WhatsApp, iMessage and others the title, the text and a
   picture of its own, and leads people on to /explore/#fact=<name>. Also writes js/factpages.js.
   Also the pages of the quiz games, /play/<kind>/, which hand on what stands behind the ? (region, level, seed, score).
   Run after adding or changing a story (js/surprise.js, nightsights.js, sunclock.js, migrations.js, explorers.js, history-content.js):
       node explore/scripts/build_facts_pages.js            new stories get a picture, all pages get today's text
       node explore/scripts/build_facts_pages.js --all      all pictures again (about 10 minutes)
       node explore/scripts/build_facts_pages.js name ...   these pictures again
   A page is never deleted, because its link may be out there: a story with a new title gets a new page, the old one leads to the atlas.
   Needs Playwright with Chromium. */
const fs = require("fs"), path = require("path"), http = require("http"), { chromium } = require("playwright");
const ROOT = path.resolve(__dirname, "../.."), OUT = path.join(ROOT, "fact"), args = process.argv.slice(2), WORKERS = 4;
const TYPE = { html: "text/html", js: "text/javascript", css: "text/css", json: "application/json", svg: "image/svg+xml", webp: "image/webp", png: "image/png", jpg: "image/jpeg" };
const server = http.createServer((q, r) => {
  let f = path.join(ROOT, decodeURIComponent(new URL(q.url, "http://x").pathname)); if (f.endsWith("/")) f += "index.html";
  fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { "Content-Type": TYPE[f.split(".").pop()] || "application/octet-stream" }); r.end(b); });
});
const esc = s => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
const page = (s, dir = "fact", go = `location.replace("/explore/#fact=${s.id}");`) => `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(s.t)} · Travel Atlas</title>
  <meta name="description" content="${esc(s.d)}">
  <meta name="robots" content="noindex">
  <meta property="og:type" content="article">
  <meta property="og:site_name" content="Travel Atlas">
  <meta property="og:title" content="${esc(s.t)}">
  <meta property="og:description" content="${esc(s.sub ? `${s.sub}. ${s.d}` : s.d)}">
  <meta property="og:url" content="https://cestmalte.eu/${dir}/${s.id}/">
  <meta property="og:image" content="https://cestmalte.eu/${dir}/${s.id}/map.jpg">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  <script>${go}</script>
</head>
<body>
  <h1>${esc(s.t)}</h1>
  <p>${esc(s.d)}</p>
  <p><a href="/explore/#${dir === "fact" ? "fact" : "quiz"}=${s.id}">Open it in Travel Atlas</a></p>
</body>
</html>
`;
(async () => {
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  const url = `http://127.0.0.1:${server.address().port}/explore/#mode=plain`;
  const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"] });
  const start = async () => {
    const c = await browser.newContext({ viewport: { width: 1700, height: 750 }, deviceScaleFactor: 1, colorScheme: "light", reducedMotion: "reduce", serviceWorkers: "block" }), p = await c.newPage();
    await p.goto(url); await p.waitForFunction(() => window.APP && window.HIST && document.documentElement.classList.contains("atlas-ready")); await p.waitForTimeout(1500);
    await p.evaluate(() => { document.querySelectorAll("dialog[open]").forEach(d => d.close()); APP.stopSpin(); });
    return p;
  };
  const first = await start();
  const all = await first.evaluate(() => SURPRISE.every.map(s => ({ id: SHARE.slug(s.t), t: s.t, sub: s.sub, d: s.d, m: s.m })));
  if (new Set(all.map(s => s.id)).size !== all.length) throw new Error("two stories have the same title");
  for (const s of all) { fs.mkdirSync(path.join(OUT, s.id), { recursive: true }); fs.writeFileSync(path.join(OUT, s.id, "index.html"), page(s)); }
  // the quiz games
  for (const s of await first.evaluate(() => Object.entries(QUIZ.KINDS).map(([id, [t, d]]) => ({ id, t: `Quiz: ${t}`, d: `${d}. Ten questions. How well do you know the world?` })))) {
    const dir = path.join(ROOT, "play", s.id); fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "index.html"), page(s, "play", `location.replace("/explore/#quiz=${s.id}" + location.search.replace("?", "&"));`));
    if (args.includes("--all") || args.includes("play") || !fs.existsSync(path.join(dir, "map.jpg"))) {
      const b64 = await first.evaluate(async id => (await QUIZ.art({ kind: id })(1200, 630)).toDataURL("image/jpeg", .8).split(",")[1], s.id);
      fs.writeFileSync(path.join(dir, "map.jpg"), Buffer.from(b64, "base64")); console.log("play/" + s.id);
    }
  }
  const file = s => path.join(OUT, s.id, "map.jpg");
  const todo = all.filter(s => args.includes("--all") || args.includes(s.id) || !fs.existsSync(file(s)));
  console.log(`${all.length} stories, ${todo.length} pictures to make`);
  await Promise.all(Array.from({ length: Math.min(WORKERS, todo.length) }, async (_, i) => {
    const p = i ? await start() : first;
    for (let s; (s = todo.shift());) {
      try {
        await p.evaluate(id => SURPRISE.open(SURPRISE.find(id)), s.id);
        await p.waitForTimeout(["night", "history", "migrations", "storms", "physical", "drift"].includes(s.m) ? 5000 : 2500);
        const b64 = await p.evaluate(async t => {
          const cv = await SHARE.snap(1200, 630), g = cv.getContext("2d"), serif = getComputedStyle(document.documentElement).getPropertyValue("--serif");
          // the title on a dark edge at the bottom, so the picture also works alone
          let px = 60; do g.font = `400 ${px}px ${serif}`; while (g.measureText(t).width > 1110 && (px -= 2) > 30);
          const q = g.createLinearGradient(0, 400, 0, 630); q.addColorStop(0, "rgba(20,17,15,0)"); q.addColorStop(.6, "rgba(20,17,15,.78)"); q.addColorStop(1, "rgba(20,17,15,.92)"); g.fillStyle = q; g.fillRect(0, 400, 1200, 230);
          g.fillStyle = "#fffdf8"; g.fillText(t, 44, 566); g.font = "400 24px system-ui, sans-serif"; g.fillStyle = "rgba(255,253,248,.8)"; g.fillText("Travel Atlas", 46, 603);
          return cv.toDataURL("image/jpeg", .74).split(",")[1];
        }, s.t);
        fs.writeFileSync(file(s), Buffer.from(b64, "base64")); console.log(s.id);
      } catch (e) { console.log("FAILED", s.id, e.message.split("\n")[0]); process.exitCode = 1; }
    }
  }));
  await browser.close(); server.close();
  const done = all.filter(s => fs.existsSync(file(s))).map(s => s.id);
  fs.writeFileSync(path.join(ROOT, "explore/js/factpages.js"), `/* Made by scripts/build_facts_pages.js: the stories that have a page at /fact/<name>/ */\nwindow.FACT_PAGES = ${JSON.stringify(done, null, 0).replace(/","/g, '",\n"')};\n`);
})();
