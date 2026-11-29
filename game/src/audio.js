// BRIDGEWORKS — audio.js: WebAudio synth SFX, no audio files.
let ctx = null;
let muted = false;

export function ensureAudio() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}
export function setMuted(m) { muted = m; }
export function isMuted() { return muted; }

function tone(freq, dur, type = 'sine', vol = 0.15, slideTo = null) {
  if (muted) return;
  const ac = ensureAudio(); if (!ac) return;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, ac.currentTime);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
  g.gain.setValueAtTime(vol, ac.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
  o.connect(g); g.connect(ac.destination);
  o.start(); o.stop(ac.currentTime + dur);
}
function noise(dur, vol = 0.25, lowpass = 1200) {
  if (muted) return;
  const ac = ensureAudio(); if (!ac) return;
  const len = Math.floor(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource(); src.buffer = buf;
  const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lowpass;
  const g = ac.createGain(); g.gain.value = vol;
  src.connect(f); f.connect(g); g.connect(ac.destination); src.start();
}

export const sfx = {
  place() { tone(520, 0.08, 'triangle', 0.12); },
  erase() { tone(300, 0.1, 'triangle', 0.1, 140); },
  snap() { noise(0.18, 0.35, 900); tone(140, 0.18, 'square', 0.12, 60); },
  thud(v = 1) { noise(0.12, 0.2 * v, 500); },
  boom() { noise(0.7, 0.5, 400); tone(70, 0.6, 'sine', 0.3, 30); },
  fire() { noise(0.25, 0.2, 900); tone(880, 0.15, 'sawtooth', 0.08, 220); },
  win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.22, 'triangle', 0.16), i * 110)); },
  click() { tone(700, 0.05, 'triangle', 0.08); },
  launch() { noise(0.3, 0.25, 1500); tone(200, 0.3, 'sawtooth', 0.1, 600); },
};
