// All sound is made here, in the browser: a soft pad, a music box that plays one note per country, paper and wind.
export function makeMusic() {
  let ctx = null, out, wet, on = true, bar = 0, nextBar = 0;
  const CHORDS = [[48, 55, 64, 71], [45, 52, 60, 67], [41, 48, 57, 64], [43, 50, 59, 62]];   // Cmaj7, Am7, Fmaj7, G
  const TUNE = [[76, 79, 84, 83, 79, 88], [76, 81, 84, 88, 84, 79], [77, 81, 84, 81, 88, 84], [74, 79, 83, 86, 83, 79]];
  const hz = m => 440 * 2 ** ((m - 69) / 12);
  let step = 0;
  function start() {
    if (ctx) { ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    out = ctx.createGain(); out.gain.value = on ? .8 : 0;
    const limit = ctx.createDynamicsCompressor(); out.connect(limit); limit.connect(ctx.destination);
    wet = ctx.createGain(); wet.gain.value = .5;   // a hall made of decaying noise
    const len = ctx.sampleRate * 2.8, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3; }
    const hall = ctx.createConvolver(); hall.buffer = ir; wet.connect(hall); hall.connect(out);
  }
  function tone(m, t, { type = "sine", vol = .1, attack = .005, decay = 1.6, cut = 0 } = {}) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = hz(m);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + attack + decay);
    let last = o;
    if (cut) { const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = cut; o.connect(f); last = f; }
    last.connect(g); g.connect(out); g.connect(wet);
    o.start(t); o.stop(t + attack + decay + .1);
  }
  const box = (m, t, vol = .13) => { tone(m, t, { vol, decay: 1.8 }); tone(m + 12, t, { vol: vol * .35, decay: .9 }); tone(m + 28, t, { vol: vol * .12, decay: .25 }); };
  function noise(dur, from, to, vol) {
    if (!ctx) return;
    const t = ctx.currentTime, b = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = b; f.type = "bandpass"; f.Q.value = .8; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + dur * .25); g.gain.linearRampToValueAtTime(0, t + dur);
    s.connect(f); f.connect(g); g.connect(out); g.connect(wet); s.start();
  }
  return {
    start,
    // called every frame: starts the next chord a little ahead of time
    tick() {
      if (!ctx || ctx.state !== "running" || ctx.currentTime < nextBar - .1) return;
      const t = Math.max(ctx.currentTime + .02, nextBar);
      CHORDS[bar % 4].forEach(m => tone(m, t, { type: "triangle", vol: .05, attack: 1.4, decay: 5, cut: 900 }));
      bar++; nextBar = t + 4.4;
    },
    note() { if (ctx) { const c = TUNE[(bar + 3) % 4]; box(c[step++ % c.length], ctx.currentTime + .01); } },
    paper() { noise(.22, 2600, 5200, .16); },
    wind() { noise(1.6, 300, 1500, .16); },
    pop() { if (ctx) tone(79, ctx.currentTime, { vol: .1, decay: .18 }); },
    chime() { if (ctx) [72, 76, 79, 84, 88, 91, 96].forEach((m, i) => box(m, ctx.currentTime + i * .13, .1)); },
    toggle() { on = !on; if (ctx) out.gain.setTargetAtTime(on ? .8 : 0, ctx.currentTime, .08); return on; },
    pause(p) { if (ctx) p ? ctx.suspend() : ctx.resume(); },
  };
}
