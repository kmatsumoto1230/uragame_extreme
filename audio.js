/* 効果音（Web Audio で合成。音声ファイルは使わない） */
(function (root) {
  'use strict';
  let ctx = null, master = null, vol = 0.6, muted = false, noiseBuf = null;
  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = muted ? 0 : vol; master.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 1.0, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return true;
  }
  function setVolume(v) { vol = v; if (master) master.gain.value = muted ? 0 : vol; }
  function setMuted(m) { muted = m; if (master) master.gain.value = muted ? 0 : vol; }

  function tone(f, dur, opt) {
    if (!ensure() || muted) return;
    opt = opt || {};
    const t0 = ctx.currentTime + (opt.delay || 0);
    const o = ctx.createOscillator(); const g = ctx.createGain();
    o.type = opt.type || 'square';
    o.frequency.setValueAtTime(f, t0);
    if (opt.slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, opt.slide), t0 + dur);
    const a = opt.vol == null ? 0.18 : opt.vol;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(a, t0 + Math.min(0.01, dur / 4));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(master);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }
  function noise(dur, opt) {
    if (!ensure() || muted) return;
    opt = opt || {};
    const t0 = ctx.currentTime + (opt.delay || 0);
    const src = ctx.createBufferSource(); src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = opt.filter || 'lowpass';
    f.frequency.setValueAtTime(opt.freq || 1200, t0);
    if (opt.sweep) f.frequency.exponentialRampToValueAtTime(opt.sweep, t0 + dur);
    const g = ctx.createGain(); const a = opt.vol == null ? 0.3 : opt.vol;
    g.gain.setValueAtTime(a, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t0); src.stop(t0 + dur + 0.02);
  }
  const N = (n) => 440 * Math.pow(2, (n - 69) / 12); // MIDI → Hz

  const sfx = {
    cursor(p) { tone(p === 1 ? 660 : 880, 0.04, { type: 'square', vol: 0.06 }); },
    select() { tone(1320, 0.05, { vol: 0.1 }); },
    flip() { noise(0.09, { filter: 'bandpass', freq: 2500, sweep: 900, vol: 0.25 }); tone(520, 0.06, { type: 'triangle', vol: 0.12, slide: 780 }); },
    // 何にもつながらなかったときの、気の抜けた「パフッ」
    pafu() { noise(0.2, { filter: 'lowpass', freq: 1100, sweep: 180, vol: 0.5 }); tone(330, 0.15, { type: 'triangle', vol: 0.13, slide: 150 }); tone(165, 0.13, { type: 'square', vol: 0.035, slide: 110, delay: 0.02 }); },
    thud() { tone(160, 0.12, { type: 'triangle', vol: 0.2, slide: 90 }); },
    match(n) {
      const base = 72 + Math.min(12, n);
      [0, 4, 7, 12].forEach((s, i) => tone(N(base + s), 0.12, { type: 'square', vol: 0.09, delay: i * 0.05 }));
    },
    pop(i) { tone(N(84 + (i % 12)), 0.05, { type: 'triangle', vol: 0.08 }); },
    reveal() { [0, 7, 12, 19].forEach((s, i) => tone(N(79 + s), 0.18, { type: 'triangle', vol: 0.12, delay: i * 0.04 })); },
    convert(i) { tone(N(72 + Math.min(i * 2, 30)), 0.08, { type: 'square', vol: 0.08 }); tone(N(84 + Math.min(i * 2, 30)), 0.06, { type: 'triangle', vol: 0.06, delay: 0.02 }); },
    fanfare() {
      const seq = [[72, 0], [76, 0.1], [79, 0.2], [84, 0.3], [79, 0.42], [84, 0.52]];
      seq.forEach(([n, d]) => { tone(N(n), 0.16, { type: 'square', vol: 0.1, delay: d }); tone(N(n - 12), 0.16, { type: 'triangle', vol: 0.1, delay: d }); });
      noise(0.5, { filter: 'highpass', freq: 5000, vol: 0.08, delay: 0.3 });
    },
    tick(i) { tone(N(88 + (i % 3) * 2), 0.03, { type: 'square', vol: 0.05 }); },
    rainbow() { [0, 4, 7, 11, 14, 19, 23, 26].forEach((s, i) => tone(N(72 + s), 0.22, { type: 'triangle', vol: 0.1, delay: i * 0.06 })); noise(0.8, { filter: 'highpass', freq: 6000, vol: 0.06, delay: 0.3 }); },
    laser() { tone(1800, 0.35, { type: 'sawtooth', vol: 0.08, slide: 200 }); tone(1200, 0.3, { type: 'square', vol: 0.05, slide: 150, delay: 0.05 }); },
    fuse() { noise(0.5, { filter: 'highpass', freq: 3000, vol: 0.12 }); },
    boom() { noise(0.7, { filter: 'lowpass', freq: 900, sweep: 60, vol: 0.6 }); tone(90, 0.5, { type: 'sine', vol: 0.3, slide: 30 }); },
    squawk() { tone(1300, 0.09, { type: 'square', vol: 0.08, slide: 1900 }); tone(1500, 0.12, { type: 'square', vol: 0.08, slide: 1100, delay: 0.1 }); },
    rocket() { noise(0.7, { filter: 'bandpass', freq: 900, sweep: 3500, vol: 0.25 }); tone(300, 0.6, { type: 'sawtooth', vol: 0.05, slide: 1200 }); },
    ghost() { [0, 3, 6, 9].forEach((k, i) => tone(N(76 - k), 0.25, { type: 'sine', vol: 0.08, delay: i * 0.12, slide: N(74 - k) })); },
    rumble() { noise(1.1, { filter: 'lowpass', freq: 220, sweep: 80, vol: 0.7 }); tone(55, 1.0, { type: 'sine', vol: 0.3, slide: 40 }); [0, 0.25, 0.5].forEach((d) => noise(0.15, { filter: 'lowpass', freq: 400, vol: 0.3, delay: d })); },
    wind() { noise(1.2, { filter: 'bandpass', freq: 600, sweep: 2400, vol: 0.35 }); noise(0.9, { filter: 'highpass', freq: 3000, sweep: 1200, vol: 0.1, delay: 0.2 }); },
    fwUp() { tone(500, 0.5, { type: 'sine', vol: 0.06, slide: 1600 }); noise(0.5, { filter: 'highpass', freq: 3000, vol: 0.05 }); },
    fwBang(k) { noise(0.9, { filter: 'lowpass', freq: 1400 - k * 100, sweep: 100, vol: 0.5 }); noise(0.7, { filter: 'highpass', freq: 5000, vol: 0.06, delay: 0.15 }); },
    spray() { noise(0.45, { filter: 'highpass', freq: 4500, sweep: 3000, vol: 0.18 }); noise(0.25, { filter: 'bandpass', freq: 2500, vol: 0.08, delay: 0.05 }); },
    puff(i) { noise(0.08, { filter: 'highpass', freq: 5000 + (i % 5) * 300, vol: 0.09 }); tone(N(88 + (i * 5) % 14), 0.05, { type: 'sine', vol: 0.04 }); },
    magic() { for (let i = 0; i < 8; i++) tone(N(84 + [0, 4, 7, 11, 12, 16, 19, 23][i]), 0.1, { type: 'sine', vol: 0.07, delay: i * 0.04 }); },
    sparkle(i) { tone(N(88 + (i * 5) % 14), 0.07, { type: 'sine', vol: 0.06 }); },
    chest() { [0, 4, 7, 12, 16].forEach((s, i) => tone(N(76 + s), 0.12, { type: 'square', vol: 0.08, delay: i * 0.07 })); },
    rainbow() { for (let i = 0; i < 12; i++) tone(N(72 + i * 2), 0.08, { type: 'triangle', vol: 0.07, delay: i * 0.03 }); },
    ding() { tone(N(88), 0.3, { type: 'sine', vol: 0.12 }); tone(N(81), 0.4, { type: 'sine', vol: 0.12, delay: 0.25 }); },
    skull() { [0, -1, -5, -8].forEach((s, i) => tone(N(60 + s), 0.2, { type: 'sawtooth', vol: 0.08, delay: i * 0.12 })); },
    bigboom() { noise(1.1, { filter: 'lowpass', freq: 700, sweep: 40, vol: 0.75 }); tone(70, 0.9, { type: 'sine', vol: 0.35, slide: 22 }); noise(0.5, { filter: 'highpass', freq: 2500, vol: 0.12, delay: 0.15 }); },
    whoosh() { noise(0.55, { filter: 'bandpass', freq: 3000, sweep: 300, vol: 0.2 }); tone(1400, 0.5, { type: 'sine', vol: 0.06, slide: 200 }); },
    crunch(i) { noise(0.06, { filter: 'lowpass', freq: 1200 - i * 80, vol: 0.25 }); },
    chomp(i) { tone(N(64 + (i % 6) * 2), 0.06, { type: 'square', vol: 0.09 }); noise(0.05, { filter: 'bandpass', freq: 1800, vol: 0.12, delay: 0.03 }); },
    magnet() { tone(200, 0.4, { type: 'sawtooth', vol: 0.07, slide: 900 }); },
    item() { [0, 5, 9, 12].forEach((s, i) => tone(N(79 + s), 0.08, { type: 'square', vol: 0.08, delay: i * 0.05 })); },
    peek() { tone(N(91), 0.2, { type: 'sine', vol: 0.08 }); tone(N(96), 0.2, { type: 'sine', vol: 0.06, delay: 0.08 }); },
    swap() { tone(500, 0.12, { type: 'triangle', vol: 0.1, slide: 900 }); tone(900, 0.12, { type: 'triangle', vol: 0.1, slide: 500, delay: 0.1 }); },
    lost() { tone(N(88), 0.12, { type: 'square', vol: 0.09 }); tone(N(84), 0.12, { type: 'square', vol: 0.09, delay: 0.1 }); tone(N(79), 0.25, { type: 'triangle', vol: 0.1, delay: 0.2, slide: N(72) }); },
    hide() { noise(0.35, { filter: 'bandpass', freq: 4000, sweep: 600, vol: 0.15 }); for (let i = 0; i < 5; i++) tone(N(96 - i * 3), 0.06, { type: 'sine', vol: 0.05, delay: 0.05 * i }); },
    tick() { tone(1000, 0.03, { type: 'square', vol: 0.06 }); },
    timeout() { tone(300, 0.15, { vol: 0.12 }); tone(220, 0.25, { vol: 0.12, delay: 0.15 }); },
    cascade(step) { [0, 3, 7].forEach((s, i) => tone(N(76 + step * 2 + s), 0.1, { type: 'square', vol: 0.09, delay: i * 0.04 })); },
    turn() { tone(N(81), 0.06, { type: 'triangle', vol: 0.08 }); },
    roundWin() { [[72, 0], [76, 0.12], [79, 0.24], [84, 0.4]].forEach(([n, d]) => tone(N(n), 0.22, { type: 'square', vol: 0.1, delay: d })); },
    roundLose() { [[72, 0], [70, 0.15], [67, 0.3], [63, 0.5]].forEach(([n, d]) => tone(N(n), 0.25, { type: 'triangle', vol: 0.12, delay: d })); },
    matchWin() { const s = [72, 72, 72, 76, 79, 76, 79, 84]; s.forEach((n, i) => { tone(N(n), 0.16, { type: 'square', vol: 0.1, delay: i * 0.13 }); tone(N(n - 12), 0.16, { type: 'triangle', vol: 0.1, delay: i * 0.13 }); }); },
    clear() { this.matchWin(); noise(1.0, { filter: 'highpass', freq: 6000, vol: 0.06, delay: 0.6 }); },
  };
  root.Sfx = { ensure, setVolume, setMuted, sfx, isMuted: () => muted };
})(typeof window !== 'undefined' ? window : globalThis);
