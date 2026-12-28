/* Visitor counting with GoatCounter (https://www.goatcounter.com), without cookies and without its script.
   Sent: "the atlas was opened", the site that linked here, and which maps were looked at. Never sent: passports, home,
   visited countries, searches, places, the screen or anything else from the device. Off in Settings → Your data,
   and off by itself when the browser asks sites not to track. */
window.STATS = (() => {
  const CODE = "";   // the name of the account, as in https://CODE.goatcounter.com; empty = nothing is counted
  const HOST = "cestmalte.eu", KEY = "atlas.count";
  const asked = navigator.doNotTrack === "1" || navigator.globalPrivacyControl === true;
  const read = () => { try { return localStorage.getItem(KEY) !== "off"; } catch { return true; } };
  const active = () => !!CODE && location.hostname === HOST && !asked && !navigator.webdriver && read();
  const seen = new Set();
  let timer;

  function send(path, title, more = {}) {
    if (!active() || seen.has(path)) return;
    seen.add(path);
    const q = new URLSearchParams({ p: path, t: title, ...more, rnd: Math.random().toString(36).slice(2, 7) });
    fetch(`https://${CODE}.goatcounter.com/count?${q}`, { mode: "no-cors", credentials: "omit", referrerPolicy: "no-referrer", keepalive: true }).catch(() => {});
  }
  // only the address of the other site, not the page on it
  function from() { try { const u = new URL(document.referrer); return u.hostname === location.hostname ? {} : { r: u.origin }; } catch { return {}; } }

  return {
    get on() { return read(); }, get asked() { return asked; }, get ready() { return !!CODE; },
    set(on) { try { on ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, "off"); } catch { /* private mode */ } },
    open() { send("/explore/", "Travel Atlas", from()); },
    // a map counts once per visit, after three seconds, so skipping through the maps doesn't count
    // the visa maps are called after the visitor's passports, so all of them count as "visa"
    map(id) {
      const [path, title] = id.startsWith("visa") ? ["visa", "Visa"] : [id, FAMILIES.nameOf(id)];
      clearTimeout(timer); timer = setTimeout(() => send("map-" + path, title, { e: "true" }), 3000);
    },
  };
})();
STATS.open();
document.addEventListener("atlas:mode", ev => STATS.map(ev.detail));
if (window.ACTIVE_MODE) STATS.map(ACTIVE_MODE.id);
