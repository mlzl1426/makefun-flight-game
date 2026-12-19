// Procedural WebAudio: engine hum follows throttle, chimes mark rings and drops.
export class SkyAudio {
  constructor() {
    this.ctx = null;
    this.engineOsc = null;
    this.engineGain = null;
    this.muted = false;
  }

  ensureStarted() {
    if (this.ctx || typeof window === "undefined") return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = "sawtooth";
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 420;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(filter).connect(this.engineGain).connect(this.ctx.destination);
    this.engineOsc.start();
  }

  updateEngine(throttle, speed, flying) {
    if (!this.ctx || !this.engineOsc) return;
    const t = this.ctx.currentTime;
    const freq = 52 + throttle * 118 + speed * 0.22;
    this.engineOsc.frequency.setTargetAtTime(freq, t, 0.08);
    this.engineGain.gain.setTargetAtTime(this.muted || !flying ? 0 : 0.018 + throttle * 0.035, t, 0.1);
  }

  tone(freq, dur = 0.16, type = "sine", gain = 0.12, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  ring(chain) {
    const base = 660 + Math.min(7, chain) * 90;
    this.tone(base, 0.18, "sine", 0.14);
    this.tone(base * 1.5, 0.24, "sine", 0.1, 0.07);
  }

  drop() { this.tone(320, 0.3, "triangle", 0.12); this.tone(190, 0.4, "triangle", 0.1, 0.12); }
  delivered() { [523, 659, 784].forEach((f, i) => this.tone(f, 0.22, "sine", 0.12, i * 0.09)); }
  warning() { this.tone(880, 0.12, "square", 0.05); this.tone(880, 0.12, "square", 0.05, 0.16); }
  crash() { this.tone(90, 0.7, "sawtooth", 0.22); this.tone(55, 0.9, "square", 0.16, 0.08); }
  fanfare() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.34, "triangle", 0.14, i * 0.13)); }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }
}
