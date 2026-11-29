// BRIDGEWORKS — synthesised sound effects (WebAudio, no audio files).
// One job: every thunk, crack and boom the game makes, from oscillators.
export class Sfx {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.lastThud = 0;
    this.lastCreak = 0;
  }

  // Must be called from a user gesture at least once.
  unlock() {
    if (!this.enabled) return;
    if (!this.ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AC();
      } catch (e) {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  _tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(this.ctx.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  _noise(dur, vol, lowpass) {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = lowpass;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f).connect(g).connect(this.ctx.destination);
    src.start(t);
  }

  click() { this._tone(660, 0.06, 'square', 0.05); }
  // Placement thunk, pitched by material: wood is a low knock, steel
  // a metallic ping. Every material makes its own sound.
  place(material) {
    if (material === 'steel') {
      this._tone(880, 0.1, 'triangle', 0.12, 660);
      this._tone(1320, 0.06, 'sine', 0.05);
    } else {
      this._tone(300, 0.09, 'triangle', 0.14, 180);
    }
  }
  // Impact thud, volume scales with impact speed; rate-limited.
  thud(strength) {
    const now = performance.now();
    if (now - this.lastThud < 60) return;
    this.lastThud = now;
    const v = Math.min(0.5, 0.08 + strength * 0.02);
    this._tone(90, 0.16, 'sine', v, 45);
    this._noise(0.08, v * 0.5, 400);
  }
  // Joint snapping, by material: wood cracks sharp, steel groans low
  // and rings before it lets go.
  crack(material) {
    if (material === 'steel') {
      this._tone(140, 0.35, 'sawtooth', 0.14, 55);
      this._tone(920, 0.18, 'sine', 0.06, 700);
      this._noise(0.1, 0.2, 1800);
    } else {
      this._noise(0.14, 0.35, 2400);
      this._tone(180, 0.1, 'sawtooth', 0.12, 70);
    }
  }
  // Strain creak: pitch rises with the worst beam's strain, the audio
  // version of the stress colours. Throttled so it groans, not buzzes.
  creak(strain) {
    const now = performance.now();
    if (now - this.lastCreak < 320) return;
    this.lastCreak = now;
    const f = 70 + Math.min(1, strain) * 220;
    this._tone(f, 0.22, 'sawtooth', 0.035, f * 0.8);
  }
  boom() {
    this._noise(0.7, 0.6, 300);
    this._tone(60, 0.6, 'sine', 0.5, 28);
  }
  // Little win arpeggio.
  win() {
    [523, 659, 784, 1047].forEach((f, i) => {
      setTimeout(() => this._tone(f, 0.22, 'triangle', 0.16), i * 110);
    });
  }
  // Sad descending buzz for a failed test.
  fail() {
    [330, 262, 196].forEach((f, i) => {
      setTimeout(() => this._tone(f, 0.25, 'sawtooth', 0.1), i * 140);
    });
  }
}
