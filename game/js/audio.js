// Procedural sound: every effect is a small WebAudio gesture, no audio
// files. One job: the garden's noises. The AudioContext starts on the
// first user gesture, as browsers require.

export class Sfx {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (!this.ctx) {
      try {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }

  // A short sine blip that slides from one pitch to another.
  blip(freqA, freqB, dur, gain = 0.12) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freqA, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqB), ctx.currentTime + dur);
    amp.gain.setValueAtTime(gain, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(amp).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  }

  // Filtered noise: the pour of water, the patter of rain.
  noise(dur, freq, gain = 0.08) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    const amp = ctx.createGain();
    amp.gain.value = gain;
    src.connect(filter).connect(amp).connect(ctx.destination);
    src.start();
  }

  dig() { this.blip(140, 70, 0.12, 0.16); this.noise(0.08, 300, 0.1); }
  sow() { this.blip(520, 640, 0.08, 0.08); }
  pour() { this.noise(0.35, 900, 0.1); }
  pluck() { this.blip(700, 900, 0.09, 0.12); this.blip(900, 1200, 0.07, 0.07); }
  coin() { this.blip(880, 880, 0.07, 0.1); setTimeout(() => this.blip(1318, 1318, 0.12, 0.1), 70); }
  chirp() {
    this.blip(2400, 3200, 0.08, 0.05);
    setTimeout(() => this.blip(2800, 3600, 0.07, 0.04), 120);
  }
  error() { this.blip(220, 160, 0.15, 0.1); }
  festival() {
    [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.blip(f, f, 0.18, 0.1), i * 110));
  }
  frost() { this.blip(1200, 500, 0.4, 0.06); }
}
