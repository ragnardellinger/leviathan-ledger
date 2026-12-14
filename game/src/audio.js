// WebAudio synth: cast whoosh, bobber plip, bite alarm, reel clicks,
// splash, coin and the Ledger's release chime. No audio files.
let ctx = null;
let muted = false;
export const setMuted = (m) => { muted = m; };
export const isMuted = () => muted;

function ac() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (muted) return;
  const c = ac(); if (!c) return;
  const t = c.currentTime + delay;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, gain = 0.1, freq = 900, delay = 0) {
  if (muted) return;
  const c = ac(); if (!c) return;
  const t = c.currentTime + delay;
  const len = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource(); src.buffer = buf;
  const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq;
  const g = c.createGain(); g.gain.value = gain;
  src.connect(f).connect(g).connect(c.destination);
  src.start(t);
}
export const sfx = {
  cast: () => noise(0.35, 0.08, 1600),
  plip: () => tone(620, 0.14, 'sine', 0.1, 210),
  nibble: () => tone(880, 0.07, 'triangle', 0.05),
  bite: () => { tone(1180, 0.12, 'square', 0.06); tone(1560, 0.16, 'square', 0.06, null, 0.1); },
  hook: () => { noise(0.2, 0.14, 700); tone(320, 0.2, 'triangle', 0.1, 140); },
  reel: () => tone(2100, 0.03, 'square', 0.018),
  splash: () => noise(0.45, 0.16, 600),
  snap: () => { noise(0.12, 0.2, 2600); tone(180, 0.3, 'sawtooth', 0.07, 60); },
  coin: () => { tone(1320, 0.09, 'triangle', 0.09); tone(1760, 0.16, 'triangle', 0.09, null, 0.07); },
  release: () => { tone(523, 0.22, 'sine', 0.1); tone(659, 0.22, 'sine', 0.1, null, 0.12); tone(784, 0.34, 'sine', 0.11, null, 0.24); },
  legend: () => { [392, 523, 659, 784].forEach((f, i) => tone(f, 0.4, 'triangle', 0.1, null, i * 0.13)); },
  buy: () => { tone(990, 0.08, 'triangle', 0.08); tone(1480, 0.14, 'triangle', 0.08, null, 0.06); },
  error: () => tone(160, 0.18, 'sawtooth', 0.06, 110),
};
