// Street Strikers — tiny synthesized sounds, no audio files.
// Everything is guarded: no gesture yet, or no AudioContext, means silence.
let ctx = null;
let muted = false;

export function setMuted(m) {
  muted = m;
}
export function isMuted() {
  return muted;
}
function ac() {
  if (muted) return null;
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}
function tone(freq, dur, type, gain, slideTo) {
  const c = ac();
  if (!c) return;
  try {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, c.currentTime);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
    g.gain.setValueAtTime(gain, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    o.connect(g).connect(c.destination);
    o.start();
    o.stop(c.currentTime + dur);
  } catch {
    /* silence */
  }
}
function noise(dur, gain, filterFreq) {
  const c = ac();
  if (!c) return;
  try {
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = filterFreq;
    const g = c.createGain();
    g.gain.value = gain;
    src.connect(f).connect(g).connect(c.destination);
    src.start();
  } catch {
    /* silence */
  }
}
export function kickSound(power) {
  tone(160, 0.09, 'sine', 0.25 + power * 0.3, 55);
  noise(0.06, 0.12, 900);
}
export function passSound() {
  tone(220, 0.06, 'sine', 0.14, 130);
}
export function whistleSound(times) {
  for (let i = 0; i < times; i++) {
    setTimeout(() => tone(2350, 0.22, 'square', 0.08), i * 260);
  }
}
export function cheerSound() {
  noise(1.4, 0.22, 1100);
  noise(1.0, 0.12, 2400);
}
