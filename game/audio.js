// audio.js — all sound is synthesized with WebAudio: short oscillator
// blips and filtered noise. No audio files, no network. M toggles mute.

export class Sfx {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (!this.ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AC();
      } catch (e) { this.ctx = null; }
    }
    if (this.ctx && this.ctx.state === "suspended") this.ctx.resume();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.ctx) this.ctx.suspend();
    if (this.ctx && !this.muted) this.ctx.resume();
    return this.muted;
  }

  // A short tone: frequency slide, gain envelope, done.
  tone(freqA, freqB, dur, type, vol) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type || "sine";
    o.frequency.setValueAtTime(freqA, t0);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, freqB), t0 + dur);
    g.gain.setValueAtTime(vol || 0.12, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g).connect(this.ctx.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  }

  // A burst of filtered noise (chop thock, footsteps, fire crackle).
  noise(dur, freq, vol) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = freq || 900;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol || 0.15, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(f).connect(g).connect(this.ctx.destination);
    src.start(t0);
  }

  chop() { this.noise(0.09, 700, 0.22); this.tone(170, 90, 0.08, "triangle", 0.14); }
  swing() { this.noise(0.12, 1600, 0.08); }
  hit() { this.tone(220, 110, 0.1, "square", 0.1); this.noise(0.07, 1200, 0.14); }
  pickup() { this.tone(620, 940, 0.12, "sine", 0.12); }
  eat() { this.tone(300, 520, 0.14, "sine", 0.12); this.tone(420, 640, 0.12, "sine", 0.08); }
  build() { this.noise(0.14, 500, 0.2); this.tone(140, 220, 0.16, "triangle", 0.12); }
  hurt() { this.tone(200, 70, 0.25, "sawtooth", 0.16); }
  wolfDie() { this.tone(320, 60, 0.35, "sawtooth", 0.14); }
  jingle() {
    // A little dawn arpeggio.
    const notes = [523, 659, 784, 1047];
    notes.forEach((n, i) => setTimeout(() => this.tone(n, n, 0.22, "sine", 0.1), i * 110));
  }
  howl() {
    // A distant wolf howl: a slow rising-falling sawtooth.
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = "sawtooth";
    o.frequency.setValueAtTime(280, t0);
    o.frequency.linearRampToValueAtTime(620, t0 + 0.7);
    o.frequency.linearRampToValueAtTime(340, t0 + 1.4);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.05, t0 + 0.3);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + 1.5);
    o.connect(g).connect(this.ctx.destination);
    o.start(t0);
    o.stop(t0 + 1.6);
  }
  crackle() { this.noise(0.05, 2400, 0.05); }
  step() { this.noise(0.04, 400, 0.03); }
}
