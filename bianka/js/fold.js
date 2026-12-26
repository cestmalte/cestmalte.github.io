// A sheet of paper that really folds into a dart. The sheet is cut along its creases into flat pieces; every fold turns the
// pieces beyond one crease around that crease. Sheet: x -0.707..0.707, y -1..1 (A4), nose at the top, writing on the +z side.
import * as THREE from "../vendor/three.module.min.js";

export const HALF_W = Math.SQRT1_2;
const KEEL = .13, T1 = Math.PI / 4, T2 = Math.PI / 8;
// creases of the right half, as a point and a direction; "beyond" is the side away from the middle line
const C1 = { p: [0, 1], d: [Math.sin(T1), -Math.cos(T1)] }, C2 = { p: [0, 1], d: [Math.sin(T2), -Math.cos(T2)] }, C3 = { p: [KEEL, 0], d: [0, -1] };
const side = (c, [x, y]) => -((x - c.p[0]) * c.d[1] - (y - c.p[1]) * c.d[0]);   // > 0 beyond
const mirror = (c, [x, y]) => { const s = side(c, [x, y]), n = [-c.d[1], c.d[0]]; return [x - 2 * s * n[0], y - 2 * s * n[1]]; };

function split(face, crease, flag) {
  const n = face.pts.length, near = [], far = [];
  for (let i = 0; i < n; i++) {
    const a = face.pts[i], b = face.pts[(i + 1) % n], sa = side(crease, a.now), sb = side(crease, b.now);
    if (sa <= 1e-9) near.push(a);
    if (sa >= -1e-9) far.push(a);
    if ((sa > 1e-9 && sb < -1e-9) || (sa < -1e-9 && sb > 1e-9)) {
      const t = sa / (sa - sb), mix = (p, q) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
      const m = { sheet: mix(a.sheet, b.sheet), now: mix(a.now, b.now) };
      near.push(m); far.push(m);
    }
  }
  const out = [];
  if (near.length > 2) out.push({ ...face, pts: near });
  if (far.length > 2) out.push({ ...face, [flag]: true, pts: far.map(p => ({ sheet: p.sheet, now: flag === "wing" ? p.now : mirror(crease, p.now) })) });
  return out;
}

export function makePaper(front, back) {
  const corner = [[0, 1], [HALF_W, 1], [HALF_W, -1], [0, -1]];
  let faces = [{ pts: corner.map(p => ({ sheet: p, now: p })) }];
  faces = faces.flatMap(f => split(f, C1, "f1")).flatMap(f => split(f, C2, "f2")).flatMap(f => split(f, C3, "wing"));

  const verts = [], uv = [];
  for (const m of [1, -1]) for (const f of faces) for (let i = 1; i + 1 < f.pts.length; i++) {
    const tri = m > 0 ? [0, i + 1, i] : [0, i, i + 1];
    for (const k of tri) { const [x, y] = f.pts[k].sheet; verts.push({ x, y, m, f }); uv.push((x * m + HALF_W) / (2 * HALF_W), (y + 1) / 2); }
  }
  // the pieces of the right half run clockwise; make sure the writing faces +z
  const pos = new Float32Array(verts.length * 3), geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uv), 2));
  const group = new THREE.Group();
  group.add(new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: front, side: THREE.FrontSide, flatShading: true })),
    new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: back, side: THREE.BackSide, flatShading: true })));
  group.children.forEach(c => { c.frustumCulled = false; });

  const turn = (v, c, a) => {   // rotate around a crease lying in the plane z = 0, lifting towards +z
    const s = side(c, [v[0], v[1]]), n = [-c.d[1], c.d[0]], co = Math.cos(a), si = Math.sin(a), h = v[2];
    const s2 = s * co - h * si, h2 = s * si + h * co;
    return [v[0] + (s2 - s) * n[0], v[1] + (s2 - s) * n[1], h2];
  };
  // a, b: the two nose folds, c: down the middle, d: the wings; each 0..1
  function fold(a, b, c, d) {
    verts.forEach(({ x, y, m, f }, i) => {
      let v = [x, y, 0];
      if (f.f1) { v = turn(v, C1, Math.PI * a); v[2] += .004 * a; }
      if (f.f2) { v = turn(v, C2, Math.PI * b); v[2] += .008 * b; }
      const body = 1.42 * c;
      if (f.wing) v = turn(v, C3, -(body - .16 * d) * d);
      const co = Math.cos(body), si = Math.sin(body);
      pos[i * 3] = m * (v[0] * co - v[2] * si + .004 * c); pos[i * 3 + 1] = v[1]; pos[i * 3 + 2] = v[0] * si + v[2] * co - KEEL * .8 * c;
    });
    geo.attributes.position.needsUpdate = true;
  }
  fold(0, 0, 0, 0);
  return { group, fold };
}
