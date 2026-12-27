// The two places of the story: the globe of dots, and the platform on Rapa Nui with its seven moai.
import * as THREE from "../../bianka/vendor/three.module.min.js";
export { THREE };
export const ISLAND = [-109.35, -27.12];
const rad = Math.PI / 180, { sin, cos, random, PI, max, min, abs, exp } = Math;
export const onBall = (lon, lat, r = 1) => new THREE.Vector3(r * cos(lat * rad) * sin(lon * rad), r * sin(lat * rad), r * cos(lat * rad) * cos(lon * rad));
const NOISE = `
  float hash(vec3 p){ p = fract(p * .3183 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float noise(vec3 x){ x = mat3(.00,.80,.60,-.80,.36,-.48,-.60,-.48,.64) * x; vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f);
    return mix(mix(mix(hash(i), hash(i+vec3(1,0,0)), f.x), mix(hash(i+vec3(0,1,0)), hash(i+vec3(1,1,0)), f.x), f.y),
               mix(mix(hash(i+vec3(0,0,1)), hash(i+vec3(1,0,1)), f.x), mix(hash(i+vec3(0,1,1)), hash(i+vec3(1,1,1)), f.x), f.y), f.z); }
  float fbm(vec3 p){ return .5*noise(p) + .25*noise(p*2.03) + .125*noise(p*4.1) + .0625*noise(p*8.2); }`;

// ---- stars, used behind the globe and above the island ----
function stars(n, u) {
  const p = new Float32Array(n * 3), r = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { const y = random() * 2 - 1, a = random() * 2 * PI, q = Math.sqrt(1 - y * y); p.set([q * cos(a) * 400, y * 400, q * sin(a) * 400], 3 * i); r.set([random() ** 5, random()], 2 * i); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3)); g.setAttribute("aR", new THREE.BufferAttribute(r, 2));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec2 aR; uniform float uTime, uDpr, uStars; varying float vA; void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_PointSize = (1.7 + aR.x * 3.2) * uDpr; vA = uStars * (.6 + .4 * aR.x) * (.75 + .25 * sin(uTime * (1. + 2. * aR.y) + aR.y * 40.)); }`,
    fragmentShader: `varying float vA; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(vec3(.86,.91,1.) * vA * smoothstep(.5, .1, d), 1.); }` }));
  m.frustumCulled = false; return m;
}

// ---- the globe ----
export async function makeGlobe(u) {
  const dots = new Int16Array(await fetch("data/dots.bin").then(r => { if (!r.ok) throw new Error("dots.bin " + r.status); return r.arrayBuffer(); }));
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x03050f); const ball = new THREE.Group(); scene.add(stars(3200, u), ball);
  ball.add(new THREE.Mesh(new THREE.SphereGeometry(.995, 96, 64), new THREE.ShaderMaterial({
    vertexShader: `varying vec3 vN, vV; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); vN = normalMatrix * normal; vV = -p.xyz; gl_Position = projectionMatrix * p; }`,
    fragmentShader: `varying vec3 vN, vV; void main(){ vec3 n = normalize(vN); float f = 1. - max(dot(n, normalize(vV)), 0.), l = max(dot(n, normalize(vec3(-.5,.6,.6))), 0.); gl_FragColor = vec4(mix(vec3(.02,.05,.14), vec3(.05,.17,.34), l) + vec3(.25,.55,.95) * pow(f, 3.5) * .8, 1.); }` })));
  const halo = new THREE.Mesh(new THREE.SphereGeometry(1.13, 64, 48), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec3 vN, vV; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); vN = normalMatrix * normal; vV = -p.xyz; gl_Position = projectionMatrix * p; }`,
    fragmentShader: `varying vec3 vN, vV; void main(){ float f = max(-dot(normalize(vN), normalize(vV)), 0.); gl_FragColor = vec4(vec3(.2,.5,1.) * pow(f * 1.7, 3.) * .5, 1.); }` })); ball.add(halo);
  const n = dots.length / 2, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) p.set(onBall(dots[2 * i] / 100, dots[2 * i + 1] / 100).toArray(), 3 * i);
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3));
  ball.add(new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
    vertexShader: `uniform float uPx; varying float vA; void main(){ vec4 q = modelViewMatrix * vec4(position, 1.); float f = dot(normalize(normalMatrix * position), normalize(-q.xyz)); vA = smoothstep(.0, .35, f); gl_Position = projectionMatrix * q; gl_PointSize = .0125 * uPx / -q.z; }`,
    fragmentShader: `varying float vA; void main(){ float d = length(gl_PointCoord - .5); if (d > .5) discard; gl_FragColor = vec4(1., .86, .62, vA * smoothstep(.5, .38, d) * .95); }` })));
  const pin = new THREE.BufferGeometry(); pin.setAttribute("position", new THREE.BufferAttribute(new Float32Array(onBall(...ISLAND, 1.002).toArray()), 3));
  const mark = new THREE.Points(pin, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float uDpr; void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_PointSize = 90. * uDpr; }`,
    fragmentShader: `uniform float uTime, uPin; void main(){ float d = length(gl_PointCoord - .5) * 2., t = fract(uTime * .6); float ring = smoothstep(.06, 0., abs(d - t)) * (1. - t); gl_FragColor = vec4(vec3(1.,.55,.25) * uPin * (smoothstep(.13, .07, d) * 1.4 + ring + .3 * exp(-d * 7.)), 1.); }` }));
  mark.frustumCulled = false; ball.add(mark);
  return { scene };
}

// ---- the island ----
export const TOP = 1.05, SPACE = 2.35, COUNT = 7;   // height of the platform, distance between the statues
function height(x, z) {
  const back = min(1, max(0, (-z - 3) / 13)), roll = .35 * sin(x * .17 + 1) * cos(z * .13) + .16 * sin(x * .43 + z * .31);
  return roll * min(1, max(0, (abs(z) - 1) / 5)) - 3.4 * back * back * (3 - 2 * back);
}
// weathered stone: grain, pits and pale lichen from noise that sticks to the object
function stone(colour, { vertexColors = false, lichen = .5, scale = 1 } = {}) {
  const m = new THREE.MeshStandardMaterial({ color: colour, roughness: .95, vertexColors });
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vAt;").replace("#include <begin_vertex>", `#include <begin_vertex>
      vAt = position * ${scale.toFixed(2)} + modelMatrix[3].x * vec3(1.7, .9, 1.3);   // every statue its own pattern
      #ifdef USE_INSTANCING
        vAt = (instanceMatrix * vec4(position, 1.)).xyz * ${scale.toFixed(2)};
      #endif`);
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vAt;" + NOISE)
      .replace("#include <color_fragment>", `#include <color_fragment>
        float big = fbm(vAt * 1.6 + 3.), fine = noise(vAt * 24.), pit = smoothstep(.62, .8, noise(vAt * 13. + 7.));
        diffuseColor.rgb *= .62 + .62 * big + .22 * (fine - .5) - .28 * pit;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.72, .72, .60) * (.5 + big), ${lichen.toFixed(2)} * smoothstep(.56, .68, fbm(vAt * 3.1 + 11.)));`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        vec3 dp = vec3(noise(vAt * 13. + vec3(.35,0,0)), noise(vAt * 13. + vec3(0,.35,0)), noise(vAt * 13. + vec3(0,0,.35))) - noise(vAt * 13.);
        normal = normalize(normal - (viewMatrix * vec4(dp, 0.)).xyz * .55);`);
  };
  return m;
}

export async function makeIsland(u, small) {
  const raw = await fetch("data/moai.bin").then(r => { if (!r.ok) throw new Error("moai.bin " + r.status); return r.arrayBuffer(); }), [n, m] = new Uint32Array(raw, 0, 2);
  const at = Float32Array.from(new Int16Array(raw, 8, n * 3), v => v / 6000), shade = new Uint8Array(raw, 8 + n * 9, n), col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.fill((shade[i] / 255) ** 1.5 * .95 + .05, 3 * i, 3 * i + 3);
  const body = new THREE.BufferGeometry(); body.setAttribute("position", new THREE.BufferAttribute(at, 3)); body.setAttribute("normal", new THREE.BufferAttribute(new Int8Array(raw, 8 + n * 6, n * 3), 3, true)); body.setAttribute("color", new THREE.BufferAttribute(col, 3)); body.setIndex(new THREE.BufferAttribute(new Uint16Array(raw.slice(8 + n * 10), 0, m), 1));

  const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0x0b1430, .012);
  const uSky = { ...u, uDawn: { value: 0 }, uSun: { value: new THREE.Vector3(.52, .045, -1).normalize() } };

  // sky, with the milky way above the statues and the sun behind them
  const sky = new THREE.Mesh(new THREE.SphereGeometry(500, 48, 32), new THREE.ShaderMaterial({ uniforms: uSky, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: `varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `varying vec3 vD; uniform float uTime, uDawn; uniform vec3 uSun; ${NOISE}
      void main(){ vec3 d = normalize(vD); float h = max(d.y, 0.), s = max(dot(d, uSun), 0.);
        vec3 night = mix(vec3(.075,.13,.27), vec3(.012,.022,.075), smoothstep(0., .55, h));
        float band = d.x * .55 - d.y * .75 + .42 + (fbm(d * 3.) - .47) * .35, way = exp(-band * band * 16.) * smoothstep(.0, .25, h);
        night += way * (vec3(.22,.25,.42) * fbm(d * 6. + 2.) * 1.5 + vec3(.30,.17,.24) * pow(fbm(d * 11.), 2.) * 1.5) * (1. - .75 * smoothstep(.42, .62, fbm(d * 7. + 9.)));
        vec3 dawn = mix(vec3(1.,.60,.33), vec3(.86,.42,.45), smoothstep(0., .13, h)); dawn = mix(dawn, vec3(.33,.27,.52), smoothstep(.09, .36, h)); dawn = mix(dawn, vec3(.09,.12,.33), smoothstep(.3, .8, h));
        dawn += vec3(1.,.55,.22) * pow(s, 9.) * .45 + vec3(1.,.75,.45) * pow(s, 130.) * .7;
        float c = smoothstep(.47, .68, fbm(vec3(d.x * 3.2 + uTime * .006, d.y * 15., d.z * 3.2))) * smoothstep(.015, .09, h) * smoothstep(.5, .16, h);
        dawn = mix(dawn, mix(vec3(.62,.34,.46), vec3(1.,.72,.5), pow(s, 3.)), c * .7);
        dawn = mix(dawn, vec3(1.,.95,.82) * 1.05, smoothstep(.9990, .9994, s));
        gl_FragColor = vec4(mix(night, dawn, uDawn), 1.); }` }));
  const field = stars(4200, u); scene.add(sky, field);

  // sea
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(1400, 700).rotateX(-PI / 2).translate(0, -1.7, -350), new THREE.ShaderMaterial({ uniforms: uSky,
    vertexShader: `varying vec3 vP; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `varying vec3 vP; uniform float uTime, uDawn; uniform vec3 uSun; ${NOISE}
      void main(){ vec3 v = vP - cameraPosition; float far = length(v), k = exp(-far * .012); vec3 e = v / far; vec2 q = vP.xz * vec2(.5, 1.3);
        float a = noise(vec3(q * .9, uTime * .5)), b = noise(vec3(q * 2.7 + 5., uTime * .9)); vec3 n = normalize(vec3((a - .5) * .5 + (b - .5) * .4, 2.2, (a - .5) * .9 + (b - .5) * .7) );
        vec3 r = reflect(e, n); float f = .06 + .94 * pow(1. - max(dot(-e, n), 0.), 4.), s = max(dot(normalize(r), uSun), 0.);
        vec3 night = mix(vec3(.012,.03,.07), vec3(.07,.13,.27), f) + vec3(.3,.4,.6) * smoothstep(.78, .92, b) * .16 * k;
        vec3 dawn = mix(vec3(.10,.13,.26), vec3(.90,.52,.42), f) + vec3(1.,.62,.3) * (pow(s, 60.) * 1.2 + pow(s, 8.) * .16);
        vec3 c = mix(mix(vec3(.075,.13,.27), night, .35 + .65 * k), mix(vec3(.98,.60,.38), dawn, .45 + .55 * k), uDawn); gl_FragColor = vec4(c, 1.); }` }));
  scene.add(sea);

  // grass
  const ground = new THREE.PlaneGeometry(150, 74, 110, 60).rotateX(-PI / 2).translate(0, 0, 17), gp = ground.attributes.position; for (let i = 0; i < gp.count; i++) gp.setY(i, height(gp.getX(i), gp.getZ(i))); ground.computeVertexNormals();
  const turf = new THREE.MeshStandardMaterial({ color: 0x55632f, roughness: 1 });
  turf.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vAt;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvAt = position;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vAt;" + NOISE).replace("#include <color_fragment>", `#include <color_fragment>
      float q = fbm(vAt * .7), w = noise(vAt * vec3(9., 1., 5.)); diffuseColor.rgb = mix(vec3(.13,.17,.055), vec3(.40,.36,.15), smoothstep(.3, .65, q)) * (.45 + .5 * w);`);
  };
  const lawn = new THREE.Mesh(ground, turf); lawn.receiveShadow = true; scene.add(lawn);
  const blade = new THREE.BufferGeometry(), B = small ? 9000 : 16000, bp = new Float32Array(B * 9), bk = new Float32Array(B * 6);
  for (let i = 0; i < B; i++) {
    const z = 2.2 + 26 * random() ** 1.3, x = (random() - .5) * (small ? 11 + z * .7 : 16 + z * 1.6), y = height(x, z), a = random() * PI, h = (.14 + .26 * random()) * (z < 4 ? .7 : 1), w = .022 + .014 * random(), l = (random() - .5) * .2;
    bp.set([x - w * cos(a), y - .02, z - w * sin(a), x + w * cos(a), y - .02, z + w * sin(a), x + l, y + h, z + l], 9 * i); const c = random(); bk.set([0, c, 0, c, 1, c], 6 * i);
  }
  blade.setAttribute("position", new THREE.BufferAttribute(bp, 3)); blade.setAttribute("aK", new THREE.BufferAttribute(bk, 2));
  const grass = new THREE.Mesh(blade, new THREE.ShaderMaterial({ uniforms: uSky, side: THREE.DoubleSide,
    vertexShader: `attribute vec2 aK; uniform float uTime; varying vec2 vK; varying float vF; void main(){ vK = aK; vec3 p = position; p.x += aK.x * (.07 * sin(uTime * 1.7 + p.x * .7 + p.z * .4) + .03 * sin(uTime * 4.1 + p.x * 3.)); vec4 q = viewMatrix * vec4(p, 1.); vF = exp(-pow(-q.z * .012, 2.)); gl_Position = projectionMatrix * q; }`,
    fragmentShader: `varying vec2 vK; varying float vF; uniform float uDawn; void main(){ vec3 n = mix(vec3(.018,.032,.045), vec3(.10,.15,.19), vK.x) * (.7 + .6 * vK.y), d = mix(vec3(.12,.12,.05), mix(vec3(.60,.52,.2), vec3(.95,.62,.30), vK.y), vK.x * vK.x); gl_FragColor = vec4(mix(n, d, uDawn), 1.); }` }));
  scene.add(grass);

  // a volcano far away on the left
  const cone = new THREE.CylinderGeometry(9, 62, 17, 64, 12, true), cp = cone.attributes.position; for (let i = 0; i < cp.count; i++) { const k = 1 + .09 * sin(cp.getX(i) * .31) * cos(cp.getZ(i) * .27) + .04 * sin(cp.getX(i) * 1.1); cp.setXYZ(i, cp.getX(i) * k, cp.getY(i) + (k - 1) * 7, cp.getZ(i) * k); } cone.computeVertexNormals();
  const hill = new THREE.Mesh(cone, new THREE.MeshStandardMaterial({ color: 0x56603a, roughness: 1 })); hill.position.set(-88, 5, -128); scene.add(hill);

  // platform: fitted stones in front, a slope of cobbles before it
  const rock = new THREE.IcosahedronGeometry(.5, 3), rp = rock.attributes.position; for (let i = 0; i < rp.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(rp, i), a = max(abs(v.x), abs(v.y), abs(v.z)); v.multiplyScalar(.72 + .28 * .5 / a); rp.setXYZ(i, v.x, v.y, v.z); } rock.computeVertexNormals();
  const L = COUNT * SPACE + 2, list = [], put = (x, y, z, w, h, d, t = .05) => list.push([x, y, z, w, h, d, (random() - .5) * t, (random() - .5) * t * 2, (random() - .5) * t]);
  for (const z of [1.25, -1.35]) for (let row = 0; row < 2; row++) for (let x = -L / 2; x < L / 2;) { const w = .8 + random() * 1.1; put(x + w / 2, .2 + row * .52, z, w * 1.13, .68, .75); x += w; }
  for (let x = -L / 2; x < L / 2; x += 1.25) for (let z = -.9; z < 1.1; z += .85) put(x + random() * .2, TOP - .22, z, 1.5, .5, 1.1, .04);
  for (let i = 0; i < 420; i++) { const x = (random() - .5) * (L + 1), k = random(); put(x, .62 * (1 - k) + .02, 1.6 + k * 2.3, .25 + random() * .35, .2 + random() * .16, .25 + random() * .3, 1); }
  for (const s of [-1, 1]) for (let i = 0; i < 26; i++) { const k = random(); put(s * (L / 2 + k * 1.7), .7 * (1 - k), (random() - .5) * 2.8, .5 + random() * .5, .4, .5 + random() * .4, .8); }
  const ahu = new THREE.InstancedMesh(rock, stone(0x6d6258, { lichen: .35 }), list.length), o = new THREE.Object3D(); list.forEach(([x, y, z, w, h, d, a, b, c], i) => { o.position.set(x, y, z); o.rotation.set(a, b, c); o.scale.set(w, h, d); o.updateMatrix(); ahu.setMatrixAt(i, o.matrix); });
  ahu.castShadow = ahu.receiveShadow = true; ahu.frustumCulled = false; scene.add(ahu);

  // the seven
  const skin = stone(0x9a8a78, { vertexColors: true }), hatSkin = stone(0x9c4129, { lichen: .15 }), moai = [];
  const hatShape = new THREE.LatheGeometry([[0, -.03], [.50, -.03], [.66, .03], [.69, .2], [.67, .43], [.58, .52], [.34, .54], [.31, .60], [.31, .72], [.22, .78], [0, .79]].map(([x, y]) => new THREE.Vector2(x, y)), 40);
  const SIZE = [.93, 1.04, .98, 1.12, .9, 1.06, .96], WIDE = [1.02, .96, 1.05, 1, 1.06, .98, .94], HATS = [0, 1, 0, 1, 0, 0, 1];
  for (let i = 0; i < COUNT; i++) {
    const g = new THREE.Group(), b = new THREE.Mesh(body, skin); b.castShadow = b.receiveShadow = true; b.scale.set(SIZE[i] * WIDE[i], SIZE[i], SIZE[i]); g.add(b);
    if (HATS[i]) { const h = new THREE.Mesh(hatShape, hatSkin); h.scale.setScalar(SIZE[i] * .97); h.position.set(0, 4.1 * SIZE[i], -.13 * SIZE[i]); h.rotation.x = -.08; h.castShadow = h.receiveShadow = true; g.add(h); }
    g.position.x = (i - (COUNT - 1) / 2) * SPACE; g.userData.i = i; scene.add(g);
    moai.push({ g, x: g.position.x, tall: 4.15 * SIZE[i] + HATS[i] * .75, up: -7, hop: 0, turn: 0, nod: 0, tilt: 0, shake: 0 });
  }

  // light: moon from the front, later a warm morning, and the sun behind them for the bright edge
  const key = new THREE.DirectionalLight(0xffffff, 1), rim = new THREE.DirectionalLight(0xffa050, 0), air = new THREE.HemisphereLight(0xffffff, 0x222222, 1);
  key.position.set(-11, 13, 15); key.castShadow = true; key.shadow.mapSize.setScalar(small ? 1024 : 2048); Object.assign(key.shadow.camera, { left: -13, right: 13, top: 10, bottom: -8, near: 1, far: 45 }); key.shadow.bias = -.0006; key.shadow.normalBias = .03;
  rim.position.set(16, 7, -22); scene.add(key, rim, air);
  const A = { key: [new THREE.Color(.50, .64, 1), new THREE.Color(1, .74, .56)], up: [new THREE.Color(.22, .34, .72), new THREE.Color(.60, .52, .80)], low: [new THREE.Color(.05, .07, .11), new THREE.Color(.42, .30, .20)], fog: [new THREE.Color(0x15254b), new THREE.Color(0xd08a72)] };
  function dawn(k) {
    uSky.uDawn.value = k; key.color.lerpColors(...A.key, k); key.intensity = 1.9 + .5 * k; rim.color.lerpColors(A.key[0], new THREE.Color(1, .55, .25), k); rim.intensity = 1.2 + 5 * k;
    air.color.lerpColors(...A.up, k); air.groundColor.lerpColors(...A.low, k); air.intensity = 1 + 1.1 * k; scene.fog.color.lerpColors(...A.fog, k);
  }
  dawn(0);

  // dust
  const D = 700, dp = new Float32Array(D * 3), dv = new Float32Array(D * 4), dust = new THREE.BufferGeometry(); let next = 0; dv.fill(-99);
  dust.setAttribute("position", new THREE.BufferAttribute(dp, 3)); dust.setAttribute("aV", new THREE.BufferAttribute(dv, 4));
  const cloud = new THREE.Points(dust, new THREE.ShaderMaterial({ uniforms: uSky, transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 aV; uniform float uTime, uPx, uDawn; varying float vA; void main(){ float t = uTime - aV.w, k = clamp(t / 2.2, 0., 1.); vec3 p = position + aV.xyz * (1. - exp(-t * 2.2)) / 2.2; vec4 q = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * q; if (t < 0. || k >= 1.) gl_Position = vec4(9., 9., 9., 1.); gl_PointSize = (.6 + 2.1 * k) * uPx / -q.z; vA = (1. - k) * (1. - k) * .15; }`,
    fragmentShader: `varying float vA; uniform float uDawn; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(mix(vec3(.32,.38,.52), vec3(1.,.74,.55), uDawn), vA * smoothstep(.5, .05, d)); }` }));
  cloud.frustumCulled = false; scene.add(cloud);
  function puff(x, n, power = 1) {
    for (let i = 0; i < n; i++, next = (next + 1) % D) { const a = random() * 2 * PI, q = 1 + random() * 1.6; dp.set([x + cos(a) * .8, TOP + .1, sin(a) * .7 + .1], 3 * next); dv.set([cos(a) * q * 1.6 * power, (.3 + random()) * power, sin(a) * q * 1.3 * power, u.uTime.value], 4 * next); }
    dust.attributes.position.needsUpdate = dust.attributes.aV.needsUpdate = true;
  }
  function pose() { for (const m of moai) { const s = m.shake; m.g.position.set(m.x + s * .05 * sin(u.uTime.value * 61 + m.x), TOP - .06 + m.up + m.hop, 0); m.g.rotation.set(m.nod, m.turn, m.tilt + s * .012 * sin(u.uTime.value * 47 + m.x), "YXZ"); m.g.visible = m.up > -6.9; } }
  return { scene, moai, dawn, puff, pose };
}

// ---- his name in stars: points that fly from anywhere in the sky into letters (positions in screen space) ----
export function makeName(u, n) {
  const from = new Float32Array(n * 3), to = new Float32Array(n * 3).fill(-9), r = new Float32Array(n * 3); for (let i = 0; i < n; i++) { from.set([random() * 2.6 - 1.3, random() * 1.5 - .3, 0], 3 * i); r.set([random(), random(), random()], 3 * i); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(from, 3)); g.setAttribute("aTo", new THREE.BufferAttribute(to, 3)); g.setAttribute("aR", new THREE.BufferAttribute(r, 3));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: false,
    vertexShader: `attribute vec3 aTo, aR; uniform float uName, uTime, uSize, uDpr; varying float vA, vG; void main(){
      float k = clamp(uName * 2.1 - aTo.z * .55 - aR.x * .55, 0., 1.), e = 1. - pow(1. - k, 3.); vec2 d = aTo.xy - position.xy, p = position.xy + d * e + vec2(-d.y, d.x) * sin(e * 3.1416) * .35 * (aR.y - .3);
      float tw = .82 + .18 * sin(uTime * (1.5 + 2.5 * aR.y) + aR.z * 50.); gl_Position = aTo.x < -5. ? vec4(9., 9., 9., 1.) : vec4(p + vec2(0., .0016 * sin(uTime * 1.3 + aR.y * 9.)), 0., 1.);
      vA = smoothstep(0., .12, k) * mix(1., tw, e); vG = step(.93, aR.z) * e; gl_PointSize = mix(3. * uDpr, uSize * (.86 + .3 * aR.y), e) * (1. + vG * (.9 + .7 * sin(uTime * 2. + aR.x * 40.))); }`,
    fragmentShader: `varying float vA, vG; void main(){ float d = length(gl_PointCoord - .5) * 2.; float a = mix(smoothstep(1., .7, d), exp(-d * d * 5.), vG); gl_FragColor = vec4(mix(vec3(1.,.93,.78), vec3(1.), vG), vA * a); }` }));
  m.frustumCulled = false; const scene = new THREE.Scene(); scene.add(m); return { scene, to: g.attributes.aTo, n };
}
