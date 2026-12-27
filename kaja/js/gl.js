// The two things that are drawn: the dark globe with its glow (one quad) and the dots (one point each).
// The camera sits at (0, 0, uDist) and looks at the middle of the globe, so the projection is a few lines in the shader.
const HEAD = `precision highp float; uniform float uDist, uAsp, uF, uPx, uTime; uniform vec2 uOff;
vec4 project(vec3 p){ float w = uDist - p.z; return vec4(p.x * uF / uAsp + uOff.x * w, p.y * uF + uOff.y * w, 0., max(w, .02)); }`;

const DOTS_V = HEAD + `
attribute vec3 aGlobe, aCloud, aName; attribute vec4 aR; attribute vec3 aSelf, aMap;
uniform mat3 uRot; uniform float uGlobe, uName, uMap, uIntro, uNear, uFocus, uNamePx; varying vec3 c; varying float o;
float ease(float t){ return t * t * (3. - 2. * t); }
void main(){
  // the cloud: two arms, turning, the inner dots faster
  float r = length(aCloud.xy), a = uTime * .22 / (.35 + r); mat2 m = mat2(cos(a), sin(a), -sin(a), cos(a));
  vec3 cloud = vec3(m * aCloud.xy, aCloud.z + .04 * sin(uTime * .8 + aR.x * 60.)); cloud.yz = mat2(.62, .78, -.78, .62) * cloud.yz;
  vec3 g = uRot * aGlobe;
  float k = ease(clamp(uGlobe * 1.7 - aR.x * .7, 0., 1.));
  vec3 p = mix(cloud, g, k); float s = sin(k * 3.14159); p += s * vec3(.35 * sin(aR.y * 6.28 + k * 4.), .35 * cos(aR.y * 6.28 + k * 4.), .3);
  float face = smoothstep(-.02, .32, dot(g, normalize(vec3(0., 0., uDist) - g))); o = mix(.8, .12 + .88 * face, k) * mix(1., step(0., face - .001), step(.999, k)) * uIntro;
  float size = mix(.0085 * (.6 + .9 * abs(aR.z)), aR.w > .5 ? .0038 : mix(.0098, .0032, uNear), k);   // aR.w: number of a place with fine dots, or 0
  if (abs(aR.w - uFocus) > .5) o *= 1. - (aR.w > .5 ? .8 : .62) * uNear;
  if (aR.z < 0.) o *= 1. - k;   // the second dots hide on the globe until they are needed
  // the dots that leave the globe to write the name
  float n = 0.; if (aName.z > -9.) { n = ease(clamp(uName * 1.6 - aR.y * .6, 0., 1.)); float q = sin(n * 3.14159); p = mix(p, vec3(aName.xy, 0.), n) + q * vec3(.3 * cos(aR.x * 6.28), .3 * sin(aR.x * 6.28), .15); o = mix(o, .75 + .25 * sin(uTime * 2. + aR.x * 40.), n); }
  // country colours spread from the middle of the picture
  float w = clamp(uMap * 1.6 - .6 * (1. - g.z) * .5, 0., 1.); c = mix(aSelf, aMap, w * k * (1. - n)); c = mix(c, vec3(1.), .55 * sin(w * 3.14159) * k);
  c = mix(c, mix(vec3(.66, .46, 1.), vec3(1., .60, .24), smoothstep(.1, .9, aName.z)), n);   // the name runs from purple to orange
  gl_Position = project(p); gl_PointSize = max(mix(size * uPx / gl_Position.w, uNamePx, n), 1.6);
}`;
const DOTS_F = `precision mediump float; varying vec3 c; varying float o;
void main(){ float d = length(gl_PointCoord - .5) * 2.; float a = smoothstep(1., .62, d) * o; if (a < .01) discard; gl_FragColor = vec4(c * a, a * .85); }`;

const BALL_V = `attribute vec2 p; varying vec2 q; void main(){ q = p; gl_Position = vec4(p, 0., 1.); }`;
const BALL_F = HEAD + `varying vec2 q; uniform float uBall;
void main(){
  vec3 night = mix(vec3(.125, .066, .19), vec3(.05, .027, .082), smoothstep(.1, 1.3, length(q * vec2(.8, .9)))); vec2 e = (q - uOff) * vec2(uAsp, 1.);
  float R = uF / sqrt(max(uDist * uDist - 1., .01)), d = length(e) / R, side = .5 + .5 * e.x / max(length(e), .001);
  vec3 rim = mix(vec3(.56, .36, 1.), vec3(1., .52, .18), side); float px = 2. / (uPx / uF * 2. * R);
  vec3 inside = mix(vec3(.085, .046, .135), vec3(.13, .07, .19), clamp(1. - d, 0., 1.)) + rim * pow(clamp(d, 0., 1.), 7.) * .42, outside = night + rim * .42 * exp(-(d - 1.) * 9.);
  vec3 col = mix(night, mix(inside, outside, smoothstep(1. - px, 1. + px, d)), uBall);
  gl_FragColor = vec4(col + (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255., 1.);
}`;
// the hundred women and the men next to them: flat on the screen, in pixels
const COUNT_V = `attribute vec4 aAt; attribute float aSide; uniform vec2 uScreen, uFrom, uW, uM; uniform float uStep, uIn, uMen, uTime, uDpr; varying vec3 c; varying float o;
void main(){ float men = step(.5, aSide), k = clamp(uIn * 2.2 - aAt.z * .012, 0., 1.); if (aAt.w > .5) k = 1.; k = 1. - pow(1. - k, 3.);
  float grow = mix(1., clamp(uMen - aAt.z, 0., 1.), men); vec2 to = mix(uW, uM, men) + aAt.xy * uStep * (1. + .02 * sin(uTime * 1.6 + aAt.z)), p = mix(uFrom, to, k);
  o = min(1., k * 3.) * grow; c = mix(vec3(.69, .53, 1.), vec3(1., .60, .24), men); gl_Position = vec4(p / uScreen * 2. - 1., 0., 1.); gl_Position.y *= -1.; gl_PointSize = uStep * 1.45 * uDpr * (.4 + .6 * grow); }`;

export function makeGL(canvas) {
  const gl = canvas.getContext("webgl", { antialias: false, alpha: false, powerPreference: "high-performance" }); if (!gl) throw new Error("no WebGL");
  function program(vs, fs) {
    const p = gl.createProgram();
    for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}, a = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const x = gl.getActiveUniform(p, i); u[x.name] = [gl.getUniformLocation(p, x.name), x.type]; }
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES); i++) { const x = gl.getActiveAttrib(p, i); a[x.name] = gl.getAttribLocation(p, x.name); }
    return { p, u, a };
  }
  const ball = program(BALL_V, BALL_F), dots = program(DOTS_V, DOTS_F), count = program(COUNT_V, DOTS_F);
  const buffer = data => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW); return b; };
  const quad = { p: [buffer(new Float32Array([-1, -1, 3, -1, -1, 3])), 2] };
  function draw(prog, attrs, uniforms, mode, n) {
    gl.useProgram(prog.p);
    for (const [k, [loc, type]] of Object.entries(prog.u)) { const v = uniforms[k]; type === gl.FLOAT_MAT3 ? gl.uniformMatrix3fv(loc, false, v) : type === gl.FLOAT_VEC2 ? gl.uniform2fv(loc, v) : gl.uniform1f(loc, v); }
    for (const [k, loc] of Object.entries(prog.a)) { const [b, size] = attrs[k]; gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0); }
    gl.drawArrays(mode, 0, n);
    for (const loc of Object.values(prog.a)) gl.disableVertexAttribArray(loc);
  }
  return {
    buffer, update(b, data) { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data); },
    size(w, h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); },
    frame(u, dotAttrs, n, countAttrs, m) {
      gl.disable(gl.BLEND); draw(ball, quad, u, gl.TRIANGLES, 3);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); draw(dots, dotAttrs, u, gl.POINTS, n);
      if (u.uIn > 0) draw(count, countAttrs, u, gl.POINTS, m);
    },
  };
}
