// Adapted from puchi-workshop by cabal312512 (MIT). No platform integration.

class Sound {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.blocked = false;
    this.last = {};
    this.master = null;
  }
  init() {
    if (!this.enabled || this.blocked) return;
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.28;
        const comp = this.ctx.createDynamicsCompressor();
        comp.threshold.value = -18;
        comp.ratio.value = 8;
        this.master.connect(comp);
        comp.connect(this.ctx.destination);
        this.noise = this.ctx.createBuffer(
          1,
          this.ctx.sampleRate * 0.5,
          this.ctx.sampleRate,
        );
        const data = this.noise.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      }
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    } catch {
      /* 不支持音频时不影响游戏。 */
    }
  }
  setEnabled(v) {
    this.enabled = v;
    if (this.master && this.ctx)
      this.master.gain.setTargetAtTime(
        v && !this.blocked ? 0.28 : 0,
        this.ctx.currentTime,
        0.02,
      );
  }
  setBlocked(v) {
    this.blocked = v;
    if (this.master && this.ctx)
      this.master.gain.setTargetAtTime(
        !v && this.enabled ? 0.28 : 0,
        this.ctx.currentTime,
        0.02,
      );
  }
  can(key, gap = 0.06) {
    if (
      !this.ctx ||
      !this.enabled ||
      this.blocked ||
      this.ctx.state !== 'running'
    )
      return false;
    const now = this.ctx.currentTime;
    if (now - (this.last[key] ?? -100) < gap) return false;
    this.last[key] = now;
    return true;
  }
  tone(start, end, duration, volume = 0.18, type = 'sine', delay = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay,
      o = this.ctx.createOscillator(),
      g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(Math.max(start, 20), t);
    o.frequency.exponentialRampToValueAtTime(Math.max(end, 20), t + duration);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.001, volume), t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    o.connect(g);
    g.connect(this.master);
    o.start(t);
    o.stop(t + duration + 0.02);
    o.onended = () => {
      o.disconnect();
      g.disconnect();
    };
  }
  hiss(duration, frequency, volume = 0.2) {
    if (!this.ctx || !this.noise) return;
    const t = this.ctx.currentTime,
      s = this.ctx.createBufferSource(),
      g = this.ctx.createGain(),
      f = this.ctx.createBiquadFilter();
    s.buffer = this.noise;
    f.type = 'bandpass';
    f.frequency.value = frequency;
    f.Q.value = 0.6;
    g.gain.setValueAtTime(volume, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    s.connect(f);
    f.connect(g);
    g.connect(this.master);
    s.start(t);
    s.stop(t + duration);
    s.onended = () => {
      s.disconnect();
      f.disconnect();
      g.disconnect();
    };
  }
  play(name, power = 1) {
    if (!this.can(name, name === 'hit' ? 0.065 : 0.07)) return;
    const p = Math.min(1.5, power);
    if (name === 'jelly') {
      this.tone(230, 65, 0.22, 0.35 * p);
      this.tone(510, 190, 0.09, 0.1 * p);
    } else if (name === 'glass') {
      this.hiss(0.13, 3800, 0.32 * p);
      this.tone(1600, 920, 0.18, 0.1 * p, 'triangle');
      this.tone(2470, 1860, 0.12, 0.07 * p, 'sine', 0.02);
    } else if (name === 'wood') {
      this.hiss(0.08, 700, 0.3 * p);
      this.tone(160, 65, 0.1, 0.27 * p, 'triangle');
    } else if (name === 'candy') {
      this.hiss(0.07, 1700, 0.21 * p);
      this.tone(650, 250, 0.08, 0.18 * p, 'triangle');
    } else if (name === 'rubber') {
      this.tone(380, 150, 0.14, 0.27 * p);
    } else if (name === 'bomb') {
      this.hiss(0.36, 320, 0.65 * p);
      this.tone(125, 32, 0.4, 0.58 * p);
      this.tone(500, 160, 0.08, 0.15 * p);
    } else if (name === 'knife') {
      this.hiss(0.1, 4500, 0.18 * p);
      this.tone(1050, 510, 0.08, 0.08 * p);
    } else if (name === 'hammer') {
      this.tone(155, 45, 0.14, 0.42 * p);
      this.hiss(0.1, 950, 0.24 * p);
    } else if (name === 'laser') {
      this.tone(180, 70, 0.095, 0.085 * p, 'sawtooth');
      this.hiss(0.065, 3600, 0.045 * p);
    } else if (name === 'vortex') {
      this.tone(85, 130, 0.16, 0.12 * p, 'sine');
    } else if (name === 'spawn') {
      this.tone(330, 710, 0.13, 0.13 * p);
    } else if (name === 'success') {
      [440, 554, 659].forEach((f, i) =>
        this.tone(f, f * 1.15, 0.17, 0.13, 'triangle', i * 0.075),
      );
    } else if (name === 'hit') {
      this.tone(160 + Math.random() * 250, 95, 0.055, 0.11 * p, 'triangle');
    } else this.tone(560, 790, 0.07, 0.08 * p);
  }
}

export { Sound };
