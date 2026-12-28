/* v0.7 easter egg: Rapa Nui (Easter Island). Click the island (zoom in to find it) or type "moai".
   A moai rises from the Pacific, looks at your cursor, and tells you something true. */
(() => {
  const ISLAND = [-109.35, -27.12];
  const FACTS = [
    "Iorana! You found the Easter egg on Easter Island.",
    "There are almost 900 of us. Most of us face inland, watching over the villages, not the sea.",
    "The nearest inhabited island, Pitcairn, is about 2,000 km away. We like the quiet.",
    "We were carved from volcanic tuff at the Rano Raraku quarry, then 'walked' upright to our platforms, rocking side to side.",
    "Our real name for the island is Rapa Nui. 'Easter Island' is because a Dutch ship arrived on Easter Sunday 1722.",
    "Some of us wear red stone topknots called pukao. They weigh up to 12 tonnes.",
    "Fly from Santiago (about 5 h) or Tahiti. Chilean entry rules apply, and you need a park ticket to visit us.",
  ];
  let el, i = 0;
  const svgMoai = `<svg viewBox="0 0 120 200" width="120" height="200" aria-hidden="true">
    <defs><linearGradient id="mstone" x1="0" x2="1"><stop offset="0" stop-color="#5d554c"/><stop offset=".55" stop-color="#7d7368"/><stop offset="1" stop-color="#4b443d"/></linearGradient></defs>
    <ellipse cx="60" cy="14" rx="30" ry="10" fill="#9c3b22"/>
    <path d="M30 20 Q60 6 90 20 L96 80 Q98 100 92 112 L88 196 L32 196 L28 112 Q22 100 24 80 Z" fill="url(#mstone)"/>
    <path d="M36 44 Q48 38 58 44" stroke="#2f2a25" stroke-width="5" fill="none" stroke-linecap="round"/>
    <path d="M62 44 Q72 38 84 44" stroke="#2f2a25" stroke-width="5" fill="none" stroke-linecap="round"/>
    <g class="eyes"><circle cx="47" cy="52" r="3.2" fill="#f4efe6"/><circle cx="73" cy="52" r="3.2" fill="#f4efe6"/>
      <circle class="pupil" cx="47" cy="52" r="1.6" fill="#1d1a17"/><circle class="pupil" cx="73" cy="52" r="1.6" fill="#1d1a17"/></g>
    <path d="M56 50 L52 86 Q60 92 68 86 L64 50" fill="#4b443d"/>
    <path d="M44 100 Q60 96 76 100" stroke="#2f2a25" stroke-width="4" fill="none" stroke-linecap="round"/>
    <path d="M26 70 Q16 80 22 104" stroke="#4b443d" stroke-width="7" fill="none"/><path d="M94 70 Q104 80 98 104" stroke="#4b443d" stroke-width="7" fill="none"/>
    <path d="M40 150 Q60 158 80 150" stroke="#4b443d" stroke-width="5" fill="none"/>
  </svg>`;
  function show() {
    if (el) { say(); return; }
    el = document.createElement("div");
    el.className = "moai-egg";
    el.innerHTML = `<div class="moai-bubble" role="status"></div><button type="button" class="moai-body" title="Tap me again">${svgMoai}</button><div class="moai-sea"></div>`;
    document.body.appendChild(el);
    el.querySelector(".moai-body").onclick = say;
    requestAnimationFrame(() => el.classList.add("up"));
    setTimeout(say, 900);
    document.addEventListener("pointermove", look);
    document.addEventListener("keydown", bye);
  }
  function say() {
    const b = el.querySelector(".moai-bubble");
    b.innerHTML = `${FACTS[i % FACTS.length]}<button type="button" class="moai-x" aria-label="Close">×</button>`;
    b.querySelector(".moai-x").onclick = hide;
    b.classList.add("on");
    i++;
  }
  function look(ev) {
    const r = el.querySelector(".moai-body").getBoundingClientRect();
    const dx = Math.max(-1, Math.min(1, (ev.clientX - (r.left + r.width / 2)) / 300));
    const dy = Math.max(-1, Math.min(1, (ev.clientY - (r.top + 50)) / 300));
    el.querySelectorAll(".pupil").forEach(p => p.setAttribute("transform", `translate(${dx * 1.5} ${dy * 1.3})`));
  }
  function bye(ev) { if (ev.key === "Escape") hide(); }
  function hide() {
    if (!el) return;
    el.classList.remove("up");
    document.removeEventListener("pointermove", look);
    document.removeEventListener("keydown", bye);
    const e = el; el = null;
    setTimeout(() => e.remove(), 900);
  }
  // click near the island (within ~80 km)
  document.addEventListener("click", ev => {
    const map = document.getElementById("map");
    if (!window.APP?.invert || !map?.contains(ev.target)) return;
    const box = map.getBoundingClientRect();
    const ll = APP.invert(ev.clientX - box.left, ev.clientY - box.top);
    if (ll && d3.geoDistance(ll, ISLAND) < 80 / 6371) show();
  });
  // or type "moai"
  let typed = "";
  document.addEventListener("keydown", ev => {
    if (ev.target.closest?.("input, select, textarea")) return;
    typed = (typed + ev.key.toLowerCase()).slice(-4);
    if (typed === "moai") show();
  });
  window.MOAI = { show, hide };
})();
