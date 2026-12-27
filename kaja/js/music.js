// All sound is made in the browser: a slow pad, a soft pulse, and plucked notes for the counting dots.
export function makeMusic() {
  let ctx = null, out, wet, on = true, bar = 0, nextBar = 0;
  const CHORDS = [[50, 57, 65, 69], [46, 53, 62, 69], [53, 60, 69, 72], [48, 55, 64, 71]];   // Dm, Bbmaj7, F, Cmaj7
  const SCALE = [62, 65, 67, 69, 72, 74, 77, 79, 81, 84, 86, 89];
  const hz = m => 440 * 2 ** ((m - 69) / 12);
  function start() {
    if (ctx) return ctx.resume();
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC(); out = ctx.createGain(); out.gain.value = on ? .8 : 0;
    const limit = ctx.createDynamicsCompressor(); out.connect(limit); limit.connect(ctx.destination);
    wet = ctx.createGain(); wet.gain.value = .45;
    const len = ctx.sampleRate * 2.4, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3; }
    const hall = ctx.createConvolver(); hall.buffer = ir; wet.connect(hall); hall.connect(out);
  }
  function tone(m, t, { type = "sine", vol = .1, attack = .005, decay = 1, cut = 0 } = {}) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = hz(m);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + attack + decay);
    let last = o; if (cut) { const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = cut; o.connect(f); last = f; }
    last.connect(g); g.connect(out); g.connect(wet); o.start(t); o.stop(t + attack + decay + .1);
  }
  return {
    start,
    tick() {
      if (!ctx || ctx.state !== "running" || ctx.currentTime < nextBar - .1) return;
      const t = Math.max(ctx.currentTime + .02, nextBar), c = CHORDS[bar % 4];
      c.forEach(m => tone(m, t, { type: "sawtooth", vol: .022, attack: 1, decay: 4, cut: 700 }));
      for (let i = 0; i < 8; i++) tone(c[[0, 2, 1, 3][i % 4]] + 12, t + i * .5, { type: "triangle", vol: .035, decay: .5, cut: 1600 });
      bar++; nextBar = t + 4;
    },
    pluck(k) { if (ctx) tone(SCALE[Math.min(SCALE.length - 1, Math.floor(k * SCALE.length))], ctx.currentTime + .01, { type: "triangle", vol: .09, decay: .5 }); },
    whoosh(d = 1.8) {
      if (!ctx) return; const t = ctx.currentTime, b = ctx.createBuffer(1, ctx.sampleRate * d, ctx.sampleRate), x = b.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1;
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = b; f.type = "bandpass"; f.Q.value = .9; f.frequency.setValueAtTime(220, t); f.frequency.exponentialRampToValueAtTime(1800, t + d * .6); f.frequency.exponentialRampToValueAtTime(400, t + d);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.13, t + d * .5); g.gain.linearRampToValueAtTime(0, t + d); s.connect(f); f.connect(g); g.connect(out); g.connect(wet); s.start();
    },
    chime() { if (ctx) [62, 69, 74, 77, 81, 86, 89].forEach((m, i) => tone(m, ctx.currentTime + i * .1, { vol: .09, decay: 1.8 })); },
    toggle() { on = !on; if (ctx) out.gain.setTargetAtTime(on ? .8 : 0, ctx.currentTime, .08); return on; },
    pause(p) { if (ctx) p ? ctx.suspend() : ctx.resume(); },
  };
}
