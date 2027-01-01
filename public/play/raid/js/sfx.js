// Synth sound effects (gunshots, explosions, UI). The music is a separate
// <audio> element in index.html.
export const Sfx = {
  ctx: null,
  out: null,
  last: {},
  muted: false,
  setMuted(m) {
    this.muted = m;
    if (this.out) this.out.gain.value = m ? 0 : 0.4;
  },
  init() {
    if (this.ctx) { this.ctx.resume?.(); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.out = this.ctx.createGain();
      this.out.gain.value = this.muted ? 0 : 0.4;
      this.out.connect(this.ctx.destination);
      const n = this.ctx.sampleRate;
      this.noiseBuf = this.ctx.createBuffer(1, n, n);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    } catch {
      this.ctx = null;
    }
  },
  gate(name, ms) {
    const now = performance.now();
    if (this.last[name] && now - this.last[name] < ms) return false;
    this.last[name] = now;
    return true;
  },
  tone(f0, f1, dur, type = 'sine', vol = 0.2, delay = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g).connect(this.out);
    o.start(t);
    o.stop(t + dur + 0.02);
  },
  noise(dur, vol, freq, type = 'lowpass', delay = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(60, freq * 0.18), t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    src.connect(f).connect(g).connect(this.out);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.02);
  },
  shot(kind) {
    if (kind === 'shotgun') { this.noise(0.45, 0.9, 2200); this.tone(120, 40, 0.3, 'sine', 0.5); this.noise(0.08, 0.2, 900, 'bandpass', 0.35); }
    else if (kind === 'dmr') { this.noise(0.5, 0.8, 4200); this.tone(180, 45, 0.35, 'sine', 0.45); }
    else { this.noise(0.16, 0.55, 3600); this.tone(160, 50, 0.12, 'sine', 0.35); }
  },
  enemyShot(dist) {
    const v = Math.max(0.02, 0.16 - dist * 0.004);
    this.tone(520, 180, 0.22, 'sawtooth', v * 0.5);
    this.noise(0.2, v, 900);
  },
  hit() { if (this.gate('hit', 35)) this.tone(1800, 1500, 0.04, 'square', 0.04); },
  head() { this.tone(2400, 2300, 0.08, 'sine', 0.09); },
  kill() { this.tone(900, 600, 0.12, 'triangle', 0.1); this.tone(1350, 1350, 0.1, 'sine', 0.06, 0.06); },
  hurt() { if (this.gate('hurt', 120)) this.noise(0.12, 0.25, 600); },
  whiz() { if (this.gate('whiz', 90)) this.noise(0.12, 0.08, 5000, 'highpass'); },
  boom() { this.noise(1.1, 1, 1100); this.tone(90, 28, 0.8, 'sine', 0.6); },
  pin() { this.tone(2600, 2600, 0.03, 'square', 0.04); this.noise(0.2, 0.08, 3000); },
  reload() { this.noise(0.05, 0.2, 2500, 'bandpass'); this.noise(0.06, 0.25, 1800, 'bandpass', 0.35); this.tone(700, 500, 0.04, 'square', 0.05, 0.5); },
  dry() { if (this.gate('dry', 200)) this.tone(1200, 1100, 0.03, 'square', 0.05); },
  roll() { this.noise(0.3, 0.2, 1200); },
  coin() { if (this.gate('coin', 45)) this.tone(1320, 1980, 0.08, 'sine', 0.05); },
  level() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, f * 1.001, 0.3, 'triangle', 0.1, i * 0.09)); },
  swap() { this.noise(0.06, 0.18, 2000, 'bandpass'); this.tone(500, 400, 0.05, 'square', 0.04, 0.08); },
  ui() { this.tone(880, 990, 0.05, 'sine', 0.05); },
  slam() { this.noise(0.6, 0.9, 1400); this.tone(80, 30, 0.6, 'sine', 0.7); },
};
