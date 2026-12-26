// The envelope and the letter, drawn on canvases. Everything stands 5 units in front of the camera.
import * as THREE from "../vendor/three.module.min.js";
import { makePaper, HALF_W } from "./fold.js";
const HAND = 'Caveat, "Segoe Print", "Bradley Hand", cursive', INK = "#17478f";
export const EW = 1.62, EH = 1.08;

function canvas(w, h, draw) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const stripes = (g, w, h, b) => {   // airmail border, all in blues
  g.save(); g.beginPath(); g.rect(0, 0, w, h); g.rect(b, b, w - 2 * b, h - 2 * b); g.clip("evenodd");
  g.fillStyle = "#fff"; g.fillRect(0, 0, w, h);
  for (let i = -h, k = 0; i < w + h; i += b * 1.5, k++) { if (k % 2) continue; g.fillStyle = k % 4 ? "#7fb0f5" : "#1f5fc4"; g.beginPath(); g.moveTo(i, h); g.lineTo(i + b * 1.5, h); g.lineTo(i + b * 1.5 + h * .7, 0); g.lineTo(i + h * .7, 0); g.fill(); }
  g.restore();
};
const heart = (g, x, y, s) => { g.beginPath(); g.moveTo(x, y + s * .9); g.bezierCurveTo(x - s * 1.5, y - s * .1, x - s * .8, y - s * 1.1, x, y - s * .35); g.bezierCurveTo(x + s * .8, y - s * 1.1, x + s * 1.5, y - s * .1, x, y + s * .9); g.fill(); };

export function makeStage(name, lines, sign) {
  const front = canvas(1024, 683, (g, w, h) => {
    g.fillStyle = "#f4f8ff"; g.fillRect(0, 0, w, h); stripes(g, w, h, 30);
    g.fillStyle = INK; g.font = `700 150px ${HAND}`; g.textAlign = "center"; g.fillText(name, w * .47, h * .66);
    g.strokeStyle = "#a9c4ee"; g.lineWidth = 3; g.beginPath(); g.moveTo(w * .27, h * .72); g.lineTo(w * .67, h * .72); g.stroke();
    // stamp: a little globe with a paper plane
    const x = w - 230, y = 66, sw = 156, sh = 186;
    g.fillStyle = "#fff"; g.shadowColor = "rgba(20,50,110,.25)"; g.shadowBlur = 10; g.fillRect(x, y, sw, sh); g.shadowBlur = 0;
    g.fillStyle = "#f4f8ff"; for (let i = 0; i <= 12; i++) { for (const yy of [y, y + sh]) { g.beginPath(); g.arc(x + i * sw / 12, yy, 4.6, 0, 7); g.fill(); } } for (let i = 1; i < 14; i++) for (const xx of [x, x + sw]) { g.beginPath(); g.arc(xx, y + i * sh / 14, 4.6, 0, 7); g.fill(); }
    g.fillStyle = "#1f5fc4"; g.fillRect(x + 13, y + 13, sw - 26, sh - 26);
    g.strokeStyle = "#bcd6ff"; g.lineWidth = 3; const cx = x + sw / 2, cy = y + sh * .58; for (const r of [46, 22]) { g.beginPath(); g.ellipse(cx, cy, r, 46, 0, 0, 7); g.stroke(); } g.beginPath(); g.moveTo(cx - 46, cy); g.lineTo(cx + 46, cy); g.stroke();
    g.fillStyle = "#fff"; g.beginPath(); g.moveTo(cx + 44, cy - 66); g.lineTo(cx - 22, cy - 40); g.lineTo(cx - 2, cy - 32); g.lineTo(cx + 8, cy - 14); g.fill();
    // postmark
    g.strokeStyle = "rgba(23,71,143,.5)"; g.lineWidth = 4; for (const r of [62, 46]) { g.beginPath(); g.arc(x - 34, y + 98, r, 0, 7); g.stroke(); } for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(x - 260, y + 66 + i * 21); g.bezierCurveTo(x - 220, y + 50 + i * 21, x - 170, y + 84 + i * 21, x - 98, y + 66 + i * 21); g.stroke(); }
  });
  const inside = canvas(64, 64, (g, w, h) => { g.fillStyle = "#2b67c4"; g.fillRect(0, 0, w, h); g.fillStyle = "#4d86dc"; for (const [x, y] of [[16, 16], [48, 48]]) heart(g, x, y, 8); });
  inside.wrapS = inside.wrapT = THREE.RepeatWrapping; inside.repeat.set(9, 6);
  const basic = (o) => new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, ...o });
  const shape = pts => { const s = new THREE.Shape(); pts.forEach((p, i) => (i ? s.lineTo(...p) : s.moveTo(...p))); return new THREE.ShapeGeometry(s); };
  const env = new THREE.Group(), hw = EW / 2, hh = EH / 2;
  // seen from the back (after it turns): inner side, [letter], pocket, flap
  const address = new THREE.Mesh(new THREE.PlaneGeometry(EW, EH), new THREE.MeshBasicMaterial({ map: front, side: THREE.FrontSide }));
  address.rotation.y = Math.PI; address.position.z = -.012;
  const lining = new THREE.Mesh(new THREE.PlaneGeometry(EW, EH), new THREE.MeshBasicMaterial({ map: inside }));
  lining.position.z = -.006;
  const sides = new THREE.Group();
  [[[-hw, hh], [-.02, -.06], [-hw, -hh], "#dfeafb"], [[hw, hh], [.02, -.06], [hw, -hh], "#dfeafb"]].forEach(([a, b, c, col]) => { const m = new THREE.Mesh(shape([a, b, c]), basic({ color: col })); m.position.z = .02; sides.add(m); });
  const low = new THREE.Mesh(shape([[-hw, -hh], [hw, -hh], [.06, .0], [0, .02], [-.06, .0]]), basic({ color: "#f1f6ff" })); low.position.z = .024; sides.add(low);
  const hinge = new THREE.Group(); hinge.position.set(0, hh, .03);
  const flapGeo = shape([[-hw, 0], [hw, 0], [.07, -.64], [0, -.67], [-.07, -.64]]);
  hinge.add(new THREE.Mesh(flapGeo, new THREE.MeshBasicMaterial({ color: "#e8f0fd", side: THREE.FrontSide })), new THREE.Mesh(flapGeo, new THREE.MeshBasicMaterial({ color: "#2b67c4", side: THREE.BackSide })));
  const seal = new THREE.Mesh(new THREE.PlaneGeometry(.34, .34), new THREE.MeshBasicMaterial({ transparent: true, map: canvas(256, 256, (g, w) => {
    g.fillStyle = "#1a4fa6"; g.beginPath(); for (let a = 0; a < 6.3; a += .05) { const r = 108 + 7 * Math.sin(a * 5) + 4 * Math.sin(a * 9 + 1); g.lineTo(128 + r * Math.cos(a), 128 + r * Math.sin(a)); } g.fill();
    g.fillStyle = "#2f73dd"; g.beginPath(); g.arc(128, 128, 82, 0, 7); g.fill(); g.fillStyle = "#cfe1ff"; heart(g, 128, 126, 40);
  }) }));
  seal.position.set(0, -.6, .01); hinge.add(seal);
  env.add(address, lining, sides, hinge);

  const text = canvas(1024, 1448, (g, w, h) => {
    g.fillStyle = "#fbfdff"; g.fillRect(0, 0, w, h); stripes(g, w, h, 26);
    g.fillStyle = INK; g.textAlign = "left"; g.font = `700 118px ${HAND}`; g.fillText(`Dear ${name},`, 110, 250);
    g.font = `700 88px ${HAND}`; lines.forEach((l, i) => g.fillText(l, 110, 420 + i * 122));
    g.font = `700 112px ${HAND}`; g.textAlign = "right"; g.fillText(sign, w - 130, h - 150); g.fillStyle = "#2f73dd"; heart(g, w - 130 - g.measureText(sign).width - 62, h - 182, 26);
  });
  const back = canvas(512, 724, (g, w, h) => { g.fillStyle = "#eaf2ff"; g.fillRect(0, 0, w, h); g.strokeStyle = "#b9d2f7"; g.lineWidth = 2; for (let i = -h; i < w; i += 34) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + h, h); g.stroke(); g.beginPath(); g.moveTo(i + h, 0); g.lineTo(i, h); g.stroke(); } });
  const paper = makePaper(text, back);
  return { env, hinge, seal, paper, sheetW: 2 * HALF_W, sheetH: 2 };
}
