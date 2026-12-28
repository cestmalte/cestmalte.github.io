/* v0.8 dark mode toggle: automatic (follows the system) -> dark -> light -> automatic.
   The choice is kept in localStorage ("atlas.theme"); the inline script in index.html applies it before paint. */
(function () {
  const KEY = "atlas.theme";
  const ORDER = ["auto", "dark", "light"];
  const LABEL = { auto: "automatic (follows your device)", dark: "dark", light: "light" };
  const ICON = {
    auto: '<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/>',
    dark: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
    light: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  };
  const media = matchMedia("(prefers-color-scheme: dark)");
  const btn = document.getElementById("theme");
  const meta = document.querySelector('meta[name="theme-color"]');
  let pref = "auto", nightMap = false; const darkMaps = new Set();
  try { pref = localStorage.getItem(KEY) || "auto"; } catch (e) {}

  function apply() {
    const dark = nightMap || pref === "dark" || (pref === "auto" && media.matches);
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    if (meta) meta.content = getComputedStyle(document.documentElement).getPropertyValue("--panel").trim() || (dark ? "#211e1b" : "#f7f4ed");
    if (btn) {
      const t = "Appearance: " + LABEL[pref] + ". Click to change, or press D (dark) or L (light).";
      btn.title = t; btn.setAttribute("aria-label", t);
      btn.innerHTML = `<svg class="ico" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICON[pref]}</svg>`;
    }
  }
  function set(p) {
    pref = p;
    try { pref === "auto" ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, pref); } catch (e) {}
    apply(); window.APP?.paint();
  }
  if (btn) btn.addEventListener("click", () => set(ORDER[(ORDER.indexOf(pref) + 1) % ORDER.length]));
  // v0.13.1: D = dark, L = light (not while typing in a field, and not as part of the hidden words "pride" and "malte")
  let typed = "", at = 0;
  document.addEventListener("keydown", ev => {
    if (ev.metaKey || ev.ctrlKey || ev.altKey || ev.repeat || ev.target.closest?.("input, select, textarea, [contenteditable]")) return;
    const k = ev.key.toLowerCase(), now = Date.now();
    if (now - at > 1500) typed = "";
    at = now;
    const word = (k === "d" && typed.endsWith("pri")) || (k === "l" && typed.endsWith("ma"));
    typed = (typed + k).slice(-5);
    if (!word && (k === "d" || k === "l")) set(k === "d" ? "dark" : "light");
  });
  window.THEME = { set, get: () => pref, night(v, who = "night") { darkMaps[v ? "add" : "delete"](who); nightMap = darkMaps.size > 0; apply(); } };   // night: the Night map is dark for everyone (js/night.js)
  if (window.NIGHT?.on) window.THEME.night(true);
  for (const [id, l] of window.LIVING?.layers || []) if (l.on && l.o.dark) window.THEME.night(true, id);   // the moving maps (js/living.js)
  // v0.14: also in Settings
  media.addEventListener("change", () => { if (pref === "auto") apply(); });
  apply();
})();
