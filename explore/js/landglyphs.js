/* v0.16: the landmarks of the Landscape map, cut from paper like the map itself. Every picture lives in a 32 x 32 box as a list of
   [colour, path] from back to front; a white edge and a small shadow make it a sticker that can be read on any ground. */
window.LANDGLYPHS = (() => {
  const R = "#7a5f52", RL = "#b0917d", RD = "#54403a", W = "#fff", SKY = "#8ec9d6", SEA = "#2f7f95", GR = "#4c8a55", GD = "#2c6048", SA = "#eaa659", SD = "#c97a3c", RED = "#c04a36", RR = "#93332a", ICE = "#cfe9f1", ID = "#8fc0d2";
  const G = {
    peak: [[R, "M2 27L14 7l5 8 3-3 8 15z"], [RL, "M14 7L2 27h11l4-8-2-4z"], [W, "M14 7l-5 8.400 2.600-1 2 2.600 2-3 2.900.600z"]],
    horn: [[R, "M4 27l9-13 4-9 3 9 8 13z"], [RL, "M17 5l-4 9-9 13h11l3-11z"], [W, "M17 5l-3.300 7.500 2.600-.900 1.500 2.400 1.500-2.300z"]],
    volcano: [[R, "M1 27c7-3 9-12 12-19h6c3 7 5 16 12 19z"], [RL, "M13 8C10 15 8 24 1 27h12l3-12-1-7z"], [W, "M13 8c-1 2.600-1.900 4.900-2.800 7l2.600-1.500 1.800 2.500 2-2.600 2.100 2.200 3.100-.800C20.800 12.600 19.900 10.200 19 8z"]],
    kili: [[R, "M0 27c5-2 8-9 11-15 3-1.500 8-1.500 11 0 3 5 5 12 10 15z"], [RL, "M11 12C8 18 5 25 0 27h13l3-15z"], [W, "M11 12c-1 2-1.800 3.600-2.600 5.200l3-1.200 1.600 1.800 2.500-2.200 2.500 2 2.200-1.800 3.900 1.400c-.700-1.700-1.400-3.500-2.100-5.200-3-1.500-8-1.500-11 0z"]],
    fire: [["#b9b2ad", "M15 12c-4-1-4-5-1-6 0-3 5-4 7-2 4-1 6 3 3 5 0 3-5 4-9 3z"], [RD, "M2 27c6-3 8-9 10-14h7c2 5 5 11 11 14z"], [R, "M12 13C10 18 8 24 2 27h11l2-14z"], [RED, "M12 13h7l1 3-2 1 .5 4-1.800 1.500L16 18l-2 1.500z"], ["#f4a340", "M13.500 13h4l-1 3-1 1z"]],
    uluru: [[RR, "M1 26c0-6 2-11 6-12 5-1.600 13-1.600 18 0 4 1.200 5 7 6 12z"], [RED, "M1 26c0-6 2-11 6-12 4-1.300 9-1.500 13-1.100-3 3-4 8-4 13.100z"], ["#d9714f", "M7 14c-3 3-3.500 8-3.500 12h2.500c0-5 1-9 3-12.500zM13 13.100c-1.600 3.500-2.500 8-2.500 12.900h2c0-5 1-9 2.500-13z"], [SA, "M0 26h32v2H0z"]],
    mesa: [[GD, "M1 27l6-7h18l6 7z"], [R, "M6 21l1.500-12h17L26 21z"], [RL, "M6 21l1.500-12H15l-1 12z"], [GR, "M7 10.500L8 8h16l1 2.500z"]],
    dome: [[GD, "M1 27c3-4 7-5 10-4 5-2 14-2 20 4z"], [R, "M8 26C8 13 12 5 17 5s8 9 8 21z"], [RL, "M17 5C12 5 8 13 8 26h6c0-9 1-16 3-21z"]],
    towers: [[RD, "M2 27l4-13 3 3 3-13 4 9 3-8 4 10 3-3 4 15z"], [RL, "M12 4L9 17l-3-3-4 13h9l3-13zM19 5l-3 8 1 14h2zM26 12l-3 3 1 12h2z"], [W, "M1 27c4-3 8-2 11-1 5-2 12-2 19 1z"]],
    buttes: [[RR, "M3 26l2-5 .800-11h6L13 21l2 5zM17 26l2-4 .500-14 1.500-1.500h3l1.500 1.500.500 14 3 4z"], [RED, "M3 26l2-5 .800-11H9L8.500 26zM17 26l2-4 .500-14 1.500-1.500h1L21.500 26z"], [SA, "M0 25.500h32V28H0z"]],
    karst: [[GD, "M14 25C14 14 17 6 21 6s7 8 7 19z"], [GR, "M3 25C3 15 6 10 9.500 10S16 16 16 25z"], ["#74ad6b", "M3 25C3 15 6 10 9.500 10 7 14 7 20 7 25zM21 6c-3 4-3 12-3 19h-3C15 14 17 6 21 6z"], [SEA, "M0 24h32v4H0z"], [SKY, "M4 25.500h7v1H4zM17 26h9v1h-9z"]],
    hoodoo: [[SD, "M4 27l1.500-12h5L12 27zM12.500 27L14 11h5l1.500 16zM21 27l1-10h5l1.500 10z"], ["#f3d3a4", "M4 27l1.500-12H8L7.500 27zM12.500 27L14 11h2.500L16 27zM21 27l1-10h2l-.500 10z"], [RD, "M4 15.500L8 9l4 6.500zM12.500 11.500L16.500 4l4 7.500zM20.500 17.500l4-6 4 6z"]],
    canyon: [["#e9b27c", "M1 9h11l2 6h-3l2 6h-2v6H1zM31 9H20l-2 6h3l-2 6h2v6h10z"], [RED, "M1 14h12.600l.400 1h-3l1.600 5H1zM31 14H18.400l-.400 1h3l-1.600 5H31z"], [RR, "M1 20h11.600l.400 1h-2v6H1zM31 20H19.400l-.400 1h2v6h10z"], [SEA, "M11 27v-4c3 1.500 7 1.500 10 0v4z"]],
    falls: [[GD, "M1 27V9c4-2 7-1 9 0l1 18zM31 27V9c-4-2-7-1-9 0l-1 18z"], [RD, "M8 11h16v16H8z"], [SKY, "M9 9h14v15H9z"], [W, "M10 10h2v14h-2zM14 9.500h1.800V24H14zM18 10h2.400v14H18z"], [W, "M5 27c0-3 3-4 5-3 1-2 4-2 5.500-.500C17 22 20 22 21.500 24c2-1 5 0 5.500 3z"]],
    salt: [["#d8e6e6", "M1 18l6-5h18l6 5-6 8H7z"], [W, "M8 14.500h6l2 2.500-2.500 3h-6L5 17.500zM17 14.500h7l2.500 2.500-2 3H18l-2-3zM8.500 21h6l2 2-1.500 2H8zM17.500 21H24l-1 4h-5.500z"], [SKY, "M10 8h12v2H10zM13 5.500h9v1.500h-9z"]],
    dune: [[SD, "M0 27C8 25 13 15 17 9c5 7 8 15 15 18z"], [SA, "M17 9C13 15 8 25 0 27h15c5-4 0-10 2-18z"], ["#f7cd8c", "M0 27c5-1 8-5 11-9-1 4-2 7-5 9z"]],
    arch: [[RR, "M2 27V13c2-6 8-8 14-8s12 2 14 8v14h-7c1-9-2-14-7-14S8 18 9 27z"], [RED, "M2 27V13c2-6 8-8 14-8-5 3-10 6-10 22z"], [SA, "M0 26h32v2H0z"]],
    geyser: [["#dfeaec", "M12 21c-1-6-5-5-5-9 0-3 3-4 5-3 0-5 8-6 9-1 4-1 6 4 3 6-2 2-4 2-4 7z"], [W, "M14.500 24c0-6-1-9 1.500-16 2.500 7 1.500 10 1.500 16z"], [SD, "M3 27c3-3 7-4 13-4s10 1 13 4z"], [SKY, "M9 25.500c4-1.500 10-1.500 14 0-4 1-10 1-14 0z"]],
    reef: [[SKY, "M1 10c4-2 7 2 11 0s7 2 10 0 6 1 9 0v17H1z"], [RED, "M7 27c0-5-4-5-4-10h2c0 3 2 3 2.500 5C8 19 7 17 8 14h2c0 4-.500 6 0 8 1-2 2-2 2-5h2c0 5-4 5-4 10z"], ["#f2a65a", "M20 27c-4-3-4-9 0-11 5-2 9 3 7 7-1 2-2 3-3 4z"], [W, "M16 14l3-2 3 2-3 2zM15 12.500v3l1.500-1.500z"]],
    tortoise: [["#8b9a55", "M22 20c1-6 3-8 6-7 2 1 2 4 0 5-2 0-3 1-3 4zM6 22h4v5H6zM19 22h4v5h-4z"], [GD, "M3 23c0-8 5-13 11.500-13S25 15 25 23z"], ["#7fa35a", "M8 21l2-5h4l1 5zM16 21l1-5h3l2 5zM11 14.500l3-3 3 3z"]],
    fjord: [[GD, "M0 26V9l6-4 7 21zM32 26V7l-6-3-7 22z"], ["#74ad6b", "M0 26V9l6-4 1 21zM32 26V7l-6-3-1 22z"], [W, "M6 5L3 7l1.500 2L6 8l1.700 2zM26 4l-2 6 2-2 1.500 2L29 5.500z"], [SEA, "M8 27c2-4 4-6 8-6s6 2 8 6z"], [SKY, "M12 24.500h8v1h-8z"]],
    ice: [[SEA, "M0 20h32v8H0z"], [ID, "M4 21l4-11 5 2 4-7 6 6 5 10z"], [W, "M4 21l4-11 5 2-2 9zM17 5l-4 7 1 9h4z"], [ICE, "M7 21l4 5 6-1 5 1 4-5z"]],
    water: [[GD, "M1 18c1-7 8-10 15-10s14 3 15 10-6 9-15 9S0 25 1 18z"], [SEA, "M4 18c1-5 6-7 12-7s11 2 12 7-5 6.500-12 6.500S3 23 4 18z"], [SKY, "M8 16c2-1 3 1 5 0s3 1 5 0 3 1 5 0v1.200c-2 1-3-1-5 0s-3-1-5 0-3-1-5 0zM11 20c2-1 3 1 5 0s3 1 5 0v1.200c-2 1-3-1-5 0s-3-1-5 0z"]],
    forest: [[RD, "M9 20h2v7H9zM21 20h2v7h-2zM15 18h2v9h-2z"], [GD, "M3 18c0-4 3-7 7-7s7 3 7 7-3 5-7 5-7-1-7-5zM15 18c0-4 3-7 7-7s7 3 7 7-3 5-7 5-7-1-7-5z"], [GR, "M9 12c0-4 3-7 7-7s7 3 7 7-3 5.500-7 5.500S9 16 9 12z"], ["#74ad6b", "M10.500 10c1-3 3-4 5-4-1 2-2 4-5 4z"]],
    baobab: [[R, "M12 27c1-6 1-10-1-13l-5-3 1-1 6 2 1-5h2l1 5 6-3 1 1-5 5c-1 3-1 6 1 12z"], [RL, "M12 27c1-6 1-10-1-13l3 1 1 12z"], [GR, "M2 10c0-3 3-4 5-3s4 1 4 3-3 3-5 2-4 0-4-2zM11 6c0-3 3-3 5-3s5 1 5 3-3 2-5 2-5 0-5-2zM20 9c1-2 4-3 6-2s4 1 4 3-3 3-5 2-5 0-5-3z"]],
    conifer: [[RD, "M9 23h3v5H9zM21 22h3v6h-3z"], [GD, "M22.500 3l4 8h-2l4 7h-2l4 6h-16l4-6h-2l4-7h-2z"], [GR, "M10.500 7l3.500 7h-2l3.500 5h-2l3 5h-12l3-5h-2L9 14H7z"]],
    acacia: [[RD, "M15 27c.500-6-.500-9-5-12l1-1c3 1.500 4.500 3 5 5 .500-3 2-4 6-5l.500 1c-4 2-5.500 5-5 12z"], [GD, "M2 14c2-5 8-7 14-7s13 2 14 7c-5 2-9 0-14 1-5-1-9 1-14-1z"], [GR, "M2 14c2-5 8-7 14-7-4 2-6 5-6 7.300-3 .400-5 .600-8-.300z"], [SA, "M0 26.500h32V28H0z"]],
    hex: [[RD, "M3 27V15l4-2 4 2v12zM11 27V9l4.500-2L20 9v18zM20 27V13l4.500-2 4.500 2v14z"], [RL, "M3 15l4-2 4 2-4 2zM11 9l4.500-2L20 9l-4.500 2zM20 13l4.500-2 4.500 2-4.500 2z"], [R, "M3 15l4 2v10H3zM11 9l4.500 2v16H11zM20 13l4.500 2v12H20z"]],
    deep: [[SKY, "M1 6h30v21H1z"], ["#2f7f95", "M1 11h30v16H1z"], ["#17506a", "M1 16h9l6 9 6-9h9v11H1z"], ["#0d2c44", "M1 20h9l6 6.500 6-6.500h9v7H1z"], [W, "M15.400 7h1.200v14h2L16 24.500 13.400 21h2z"]],
  };
  const cache = new Map();
  // the picture as a small canvas, drawn once per size
  function sprite(kind, size, dpr, night) {
    const key = [kind, size, dpr, night].join();
    if (cache.has(key)) return cache.get(key);
    const c = document.createElement("canvas"), pad = 5, w = size + pad * 2; c.width = c.height = Math.ceil(w * dpr);
    const g = c.getContext("2d"), list = G[kind] || G.peak, s = size / 32, P = list.map(([col, d]) => [col, new Path2D(d)]);
    const under = document.createElement("canvas"); under.width = under.height = c.width; const u = under.getContext("2d");
    for (const x of [u, g]) x.setTransform(dpr * s, 0, 0, dpr * s, pad * dpr, pad * dpr);
    u.lineJoin = "round"; u.lineWidth = 3.6 / s * .95; u.strokeStyle = u.fillStyle = night ? "#e9dfcd" : "#fffdf6"; P.forEach(([, p]) => { u.stroke(p); u.fill(p); });
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.shadowColor = "rgba(25,18,12,.5)"; g.shadowBlur = 2.2 * dpr; g.shadowOffsetX = .9 * dpr; g.shadowOffsetY = 1.5 * dpr; g.drawImage(under, 0, 0); g.restore();
    P.forEach(([col, p]) => { g.save(); g.shadowColor = "rgba(25,18,12,.28)"; g.shadowBlur = .8 * dpr; g.shadowOffsetX = .3 * dpr; g.shadowOffsetY = .5 * dpr; g.fillStyle = col; g.fill(p, "evenodd"); g.restore(); });
    if (night) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "source-atop"; g.fillStyle = "rgba(20,24,40,.22)"; g.fillRect(0, 0, c.width, c.height); }
    c.pad = pad; cache.set(key, c); return c;
  }
  const svg = kind => `<svg viewBox="0 0 32 32" aria-hidden="true">${(G[kind] || G.peak).map(([c, d]) => `<path fill="${c}" fill-rule="evenodd" d="${d}"/>`).join("")}</svg>`;
  return { sprite, svg };
})();
