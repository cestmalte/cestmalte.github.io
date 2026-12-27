/* Runs before the map's own code, only in the iPhone app. The web code stays the same as on the website; what a web page can't do
   inside an app (share sheet, location, copy, vibration, saving files) goes to the app instead. */
(() => {
  const send = m => webkit.messageHandlers.atlas.postMessage(m);
  const put = (o, k, value) => Object.defineProperty(o, k, { value, configurable: true });
  const real = t => t && String(t).replaceAll("atlas://app/", "https://cestmalte.eu/");   // links that also work outside the app

  // ---- the user's data: put back from the app's copy if iOS cleared the web storage, and copied on every change ----
  try {
    if (window.__atlasSaved && localStorage.length === 0) for (const [k, v] of Object.entries(window.__atlasSaved)) localStorage.setItem(k, v);
  } catch { /* no storage */ }
  delete window.__atlasSaved;
  let timer = 0;
  const save = () => { clearTimeout(timer); timer = 0; send({ do: "save", data: { ...localStorage } }); };
  for (const f of ["setItem", "removeItem", "clear"]) {
    const old = Storage.prototype[f];
    Storage.prototype[f] = function (...a) { const r = old.apply(this, a); if (this === localStorage && !timer) timer = setTimeout(save, 300); return r; };
  }
  addEventListener("pagehide", () => { if (timer) save(); });
  document.addEventListener("visibilitychange", () => { if (document.hidden && timer) save(); });

  // ---- share, copy, save ----
  const base64 = async blob => {
    const url = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(blob); });
    return url.slice(url.indexOf(",") + 1);
  };
  put(navigator, "canShare", d => !d?.files || d.files.length === 1);
  put(navigator, "share", async ({ title, text, url, files } = {}) => {
    const f = files?.[0], m = { do: "share", text: real(text) || (url || f ? "" : title) || "", url: real(url) || "" };
    if (f) { m.file = await base64(f); m.name = f.name; }
    if (!await send(m)) throw new DOMException("cancelled", "AbortError");
  });
  put(navigator, "clipboard", { writeText: async t => { await send({ do: "copy", text: real(t) }); } });
  // "Save" buttons make a file and click a download link; in the app the share sheet offers "Save to Files" and "Save Image"
  const click = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    if (!this.download || !this.href.startsWith("blob:")) return click.call(this);
    const name = this.download;
    fetch(this.href).then(r => r.blob()).then(async b => send({ do: "share", file: await base64(b), name }));
  };

  // ---- location, vibration ----
  const locate = (ok, fail) => send({ do: "location" }).then(p =>
    p.code ? fail?.({ code: p.code, message: "" }) : ok({ coords: p, timestamp: Date.now() }), () => fail?.({ code: 2, message: "" }));
  put(navigator, "geolocation", { getCurrentPosition: locate });
  put(navigator, "permissions", { query: async () => ({ state: await send({ do: "locationStatus" }) }) });
  put(navigator, "vibrate", () => { send({ do: "tap" }); return true; });
  put(window, "isSecureContext", true);

  // ---- the status bar follows the map's light or dark mode ----
  const theme = () => { const t = document.documentElement?.dataset.theme; if (t) send({ do: "theme", dark: t === "dark" }); };
  new MutationObserver(theme).observe(document, { subtree: true, attributes: true, attributeFilter: ["data-theme"] });
  document.addEventListener("DOMContentLoaded", () => {
    theme();
    document.head.append(Object.assign(document.createElement("link"), { rel: "stylesheet", href: "ios-app.css" }));
  });

  // ---- opened from iPhone search, the widget or a long press on the icon ----
  const TOOLS = { surprise: () => EXPLORE.surprise(), travels: () => X2.visited(), compare: () => COMPARE.open(), quiz: () => QUIZ.open() };
  put(window, "atlasApp", {
    async open(command) {
      while (!document.documentElement.classList.contains("atlas-ready")) await new Promise(r => setTimeout(r, 100));
      document.querySelectorAll("dialog[open]").forEach(d => d.close());
      const p = new URLSearchParams(command);
      if (p.get("c")) APP.select(p.get("c"), { zoomIn: true });
      else TOOLS[p.get("do")]?.();
    },
  });
})();
