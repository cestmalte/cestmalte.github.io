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
  let pref = "auto";
  try { pref = localStorage.getItem(KEY) || "auto"; } catch (e) {}

  function apply() {
    const dark = pref === "dark" || (pref === "auto" && media.matches);
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    if (meta) meta.content = getComputedStyle(document.documentElement).getPropertyValue("--panel").trim() || (dark ? "#211e1b" : "#f7f4ed");
    if (btn) {
      const t = "Appearance: " + LABEL[pref] + ". Click to change.";
      btn.title = t; btn.setAttribute("aria-label", t);
      btn.innerHTML = `<svg class="ico" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICON[pref]}</svg>`;
    }
  }
  if (btn) btn.addEventListener("click", () => {
    pref = ORDER[(ORDER.indexOf(pref) + 1) % ORDER.length];
    try { pref === "auto" ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, pref); } catch (e) {}
    apply(); window.APP?.paint();
  });
  media.addEventListener("change", () => { if (pref === "auto") apply(); });
  apply();
})();
