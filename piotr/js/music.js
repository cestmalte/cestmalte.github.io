// All sound is made in the browser: a slow pad, log drums, the rumble and the thud of stone, and bells for the stars.
export function makeMusic() {
  let ctx = null, out, wet, on = true, bar = 0, nextBar = 0, drums = false;
  const CHORDS = [[45, 52, 60, 64], [41, 53, 60, 69], [48, 55, 64, 67], [43, 55, 62, 71]];   // Am, F, C, G
  const SCALE = [69, 72, 74, 76, 79, 81, 84, 86, 88, 91];
  const hz = m => 440 * 2 ** ((m - 69) / 12);
  function start() {
    if (ctx) return ctx.resume();
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC(); out = ctx.createGain(); out.gain.value = on ? .8 : 0;
    const limit = ctx.createDynamicsCompressor(); out.connect(limit); limit.connect(ctx.destination);
    wet = ctx.createGain(); wet.gain.value = .45;
    const len = ctx.sampleRate * 2.6, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3; }
    const hall = ctx.createConvolver(); hall.buffer = ir; wet.connect(hall); hall.connect(out);
  }
  function tone(m, t, { type = "sine", vol = .1, attack = .005, decay = 1, cut = 0, drop = 0 } = {}) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(hz(m + drop), t); if (drop) o.frequency.exponentialRampToValueAtTime(hz(m), t + .09);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + attack + decay);
    let last = o; if (cut) { const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = cut; o.connect(f); last = f; }
    last.connect(g); g.connect(out); g.connect(wet); o.start(t); o.stop(t + attack + decay + .1);
  }
  function noise(d, type, from, to, vol, peak) {
    const t = ctx.currentTime, b = ctx.createBuffer(1, ctx.sampleRate * d, ctx.sampleRate), x = b.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1;
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = b; f.type = type; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + d);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + d * peak); g.gain.linearRampToValueAtTime(0, t + d); s.connect(f); f.connect(g); g.connect(out); g.connect(wet); s.start();
  }
  return {
    start,
    drums(v) { drums = v; },
    tick() {
      if (!ctx || ctx.state !== "running" || ctx.currentTime < nextBar - .1) return;
      const t = Math.max(ctx.currentTime + .02, nextBar), c = CHORDS[bar % 4];
      c.forEach(m => tone(m, t, { type: "sawtooth", vol: .022, attack: 1, decay: 4, cut: 650 }));
      for (let i = 0; i < 8; i++) tone(c[[0, 2, 3, 1][i % 4]] + 12, t + i * .5, { type: "triangle", vol: .03, decay: .6, cut: 1500 });
      if (drums) [0, 3, 6, 8, 11, 12, 14].forEach((i, n) => tone(n % 3 ? 55 : 48, t + i * .25, { vol: n % 3 ? .07 : .12, decay: .16, drop: 7 }));
      bar++; nextBar = t + 4;
    },
    whoosh(d = 1.8) { if (ctx) noise(d, "bandpass", 240, 1500, .13, .55); },
    rumble(d = 1.4) { if (ctx) noise(d, "lowpass", 90, 150, .75, .3); },
    thud(v = 1) { if (ctx) { tone(26, ctx.currentTime, { vol: .5 * v, decay: .5, drop: 14 }); noise(.3, "lowpass", 700, 90, .35 * v, .05); } },
    bell(k) { if (ctx) tone(SCALE[Math.min(9, Math.floor(k * 10))] + 12, ctx.currentTime + .01, { vol: .045, decay: 1.1 }); },
    chime() { if (ctx) [69, 72, 76, 81, 84, 88, 93].forEach((m, i) => tone(m, ctx.currentTime + i * .1, { vol: .08, decay: 2 })); },
    toggle() { on = !on; if (ctx) out.gain.setTargetAtTime(on ? .8 : 0, ctx.currentTime, .08); return on; },
    pause(p) { if (ctx) p ? ctx.suspend() : ctx.resume(); },
  };
}
