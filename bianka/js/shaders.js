// Materials of the globe. Points are sized in world units: uPx is the number of screen pixels per unit at distance 1.
import * as THREE from "../vendor/three.module.min.js";
const V3 = THREE.Vector3;
export const shared = { uPx: { value: 1 }, uTime: { value: 0 }, uHome: { value: new V3() }, uWave: { value: -1 } };
const mat = o => new THREE.ShaderMaterial({ ...o, uniforms: { ...shared, ...o.uniforms } });

// the night behind everything, drawn into the canvas so that light can be added on top of it
export const night = () => mat({
  depthTest: false, depthWrite: false,
  vertexShader: `varying vec2 q; void main(){ q = position.xy; gl_Position = vec4(position.xy, 1., 1.); }`,
  fragmentShader: `varying vec2 q; void main(){ float d = length(q * vec2(.42, .55) - vec2(0., .05)); vec3 c = mix(vec3(.066, .20, .47), vec3(.036, .115, .30), smoothstep(0., .42, d)); c = mix(c, vec3(.018, .048, .145), smoothstep(.3, .85, d));
    c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255.; gl_FragColor = vec4(c, 1.); }`,
});
export const ocean = () => mat({
  vertexShader: `varying vec3 n, v; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); n = normalize(normalMatrix * normal); v = normalize(-p.xyz); gl_Position = projectionMatrix * p; }`,
  fragmentShader: `varying vec3 n, v; void main(){ float f = 1. - max(dot(normalize(n), normalize(v)), 0.); float l = max(dot(normalize(n), normalize(vec3(-.5, .7, .6))), 0.);
    vec3 c = mix(vec3(.018, .055, .17), vec3(.045, .15, .40), l); c += vec3(.16, .42, 1.) * pow(f, 3.2) * .85; gl_FragColor = vec4(c, 1.); }`,
});
export const air = () => mat({
  side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: `varying vec3 n, v; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); n = normalize(normalMatrix * normal); v = normalize(-p.xyz); gl_Position = projectionMatrix * p; }`,
  fragmentShader: `varying vec3 n, v; void main(){ float f = clamp(-dot(normalize(n), normalize(v)), 0., 1.); gl_FragColor = vec4(vec3(.22, .5, 1.) * pow(f, 3.) * 1.5, 1.); }`,
});
const DISC = `float d = length(gl_PointCoord - .5) * 2.; float a = smoothstep(1., .7, d);`;
export const landDots = () => mat({
  transparent: true, depthWrite: false,
  vertexShader: `uniform float uPx; varying float f; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); f = max(dot(normalize(normalMatrix * position), normalize(-p.xyz)), 0.); gl_PointSize = max(uPx * .0072 / -p.z, 1.5); gl_Position = projectionMatrix * p; }`,
  fragmentShader: `varying float f; void main(){ ${DISC} gl_FragColor = vec4(vec3(.42, .58, .92), a * (.18 + .55 * smoothstep(0., .6, f))); }`,
});
// one country: rises out of the globe (uUp), flashes when the plane arrives (uFlash)
export const country = () => mat({
  side: THREE.DoubleSide,
  uniforms: { uUp: { value: 0 }, uFlash: { value: 0 } },
  vertexShader: `attribute float aTop; uniform float uUp, uWave; uniform vec3 uHome; varying float t, w; varying vec3 q, n, v;
    void main(){ q = position; t = aTop; float a = acos(clamp(dot(position, uHome), -1., 1.)); w = uWave < 0. ? 0. : smoothstep(.35, 0., abs(a - uWave));
      vec4 p = modelViewMatrix * vec4(position * (.997 + aTop * (.004 + .015 * uUp + .012 * w)), 1.); n = normalize(normalMatrix * position); v = normalize(-p.xyz); gl_Position = projectionMatrix * p; }`,
  fragmentShader: `uniform float uFlash, uUp, uTime; varying float t, w; varying vec3 q, n, v;
    void main(){ float s = .5 + .5 * sin(q.x * 7. + q.y * 9. + q.z * 5. + uTime * .5), f = max(dot(normalize(n), normalize(v)), 0.);
      vec3 c = mix(vec3(.10, .36, .98), vec3(.30, .62, 1.), s) * (.62 + .5 * f); c = mix(c * .55 + vec3(.05, .16, .34), c, smoothstep(.0, 1., t)); c = mix(c, vec3(.86, .95, 1.), clamp(uFlash * .8 + w * .6, 0., 1.));
      gl_FragColor = vec4(c, 1.); }`,
});
// borders between the visited countries: follows its country (same uUp)
export const border = uUp => mat({
  transparent: true, uniforms: { uUp },
  vertexShader: `uniform float uUp, uWave; uniform vec3 uHome; varying float o; void main(){ float a = acos(clamp(dot(position, uHome), -1., 1.)), w = uWave < 0. ? 0. : smoothstep(.35, 0., abs(a - uWave)); o = clamp(uUp, 0., 1.);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position * (.9985 + .004 + .015 * uUp + .012 * w), 1.); }`,
  fragmentShader: `varying float o; void main(){ gl_FragColor = vec4(.03, .12, .42, .6 * o); }`,
});
// soft light over each visited country, and a bright point so that Monaco and the Vatican can be seen
export const glow = () => mat({
  transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
  vertexShader: `attribute float aOn, aSize; uniform float uPx; varying float o, z; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); o = aOn; z = aSize; float f = dot(normalize(normalMatrix * position), normalize(-p.xyz)); o *= smoothstep(-.05, .25, f);
    gl_PointSize = uPx * (.05 + aSize) / -p.z * min(aOn, 1.6); gl_Position = projectionMatrix * p; }`,
  fragmentShader: `varying float o, z; void main(){ float d = length(gl_PointCoord - .5) * 2.; if (d > 1.) discard; float g = pow(1. - d, 2.4) * .38 + (z < .02 ? smoothstep(.26, .16, d) * .9 : 0.); gl_FragColor = vec4(vec3(.45, .72, 1.) * g * min(o, 1.), 1.); }`,
});
// dotted line behind the plane: every dot knows when the plane passes it (aT)
export const trail = (size, keep, depthTest = true) => mat({
  transparent: true, depthWrite: false, depthTest, uniforms: { uP: { value: -1 }, uSize: { value: size }, uKeep: { value: keep }, uA: { value: 1 } },
  vertexShader: `attribute float aT; uniform float uP, uPx, uSize, uKeep, uA; varying float o; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); float age = uP - aT; o = age < 0. ? 0. : uA * max(uKeep, 1. - age * .45);
    gl_PointSize = age < 0. ? 0. : max(uPx * uSize / -p.z, 2.); gl_Position = projectionMatrix * p; }`,
  fragmentShader: `varying float o; void main(){ ${DISC} gl_FragColor = vec4(vec3(.84, .93, 1.), a * o); }`,
});
export const stars = () => mat({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: `attribute float aR; uniform float uTime; varying float o; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); o = (.35 + .65 * aR) * (.7 + .3 * sin(uTime * (.6 + aR * 2.) + aR * 80.)); gl_PointSize = (1. + 2.4 * aR * aR) * ${Math.min(window.devicePixelRatio || 1, 2).toFixed(1)}; gl_Position = projectionMatrix * p; }`,
  fragmentShader: `varying float o; void main(){ ${DISC} gl_FragColor = vec4(vec3(.78, .88, 1.) * a * o, 1.); }`,
});
// stars that gather to write her name: from position to aTo, each with its own delay
export const nameStars = () => mat({
  transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { uP: { value: 0 }, uA: { value: 0 }, uSize: { value: .02 } },
  vertexShader: `attribute vec3 aTo; attribute float aR; uniform float uP, uA, uTime, uPx, uSize; varying float o;
    void main(){ float k = clamp(uP * 1.6 - aR * .6, 0., 1.); k = k * k * (3. - 2. * k); vec3 q = mix(position, aTo, k); q.xy += vec2(sin(k * 3.1416 + aR * 6.), cos(k * 3.1416 + aR * 9.) + 1.) * sin(k * 3.1416) * abs(q.z) * .05;
      vec4 p = modelViewMatrix * vec4(q, 1.); float tw = .5 + .5 * sin(uTime * (1. + aR * 3.) + aR * 90.); o = uA * mix(.5 * tw, .6 + .4 * tw, k); gl_PointSize = max(uPx * uSize * (.6 + aR * .9) / -p.z, 1.5); gl_Position = projectionMatrix * p; }`,
  fragmentShader: `varying float o; void main(){ float d = length(gl_PointCoord - .5) * 2.; if (d > 1.) discard; gl_FragColor = vec4(mix(vec3(.45, .7, 1.), vec3(1.), smoothstep(.5, .1, d)) * pow(1. - d, 1.3) * o * 1.6, 1.); }`,
});
export const confetti = () => mat({
  transparent: true, depthWrite: false,
  vertexShader: `attribute vec3 aC; attribute float aL; uniform float uPx; varying vec4 c; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); c = vec4(aC, smoothstep(0., .5, aL)); gl_PointSize = aL <= 0. ? 0. : max(uPx * .011 / -p.z, 2.); gl_Position = projectionMatrix * p; }`,
  fragmentShader: `varying vec4 c; void main(){ ${DISC} gl_FragColor = vec4(c.rgb, a * c.a); }`,
});
