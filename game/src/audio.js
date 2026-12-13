// Tiny WebAudio synth: sword swipes, bow twangs, spell chimes, heal arpeggios
// and a soft turn bell. No audio files — every sound is two oscillators and a
// gain envelope, created lazily on the first user gesture.
let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', vol = 0.12, slideTo = null, delay = 0) {
  if (muted || !ensure()) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  select: () => tone(660, 0.07, 'triangle', 0.06),
  step: () => tone(180, 0.05, 'triangle', 0.03, 120),
  sword: () => { tone(900, 0.14, 'sawtooth', 0.05, 220); tone(140, 0.12, 'square', 0.06, 70, 0.05); },
  bow: () => tone(1200, 0.16, 'triangle', 0.07, 300),
  spell: () => { tone(520, 0.3, 'sine', 0.1, 1040); tone(1560, 0.22, 'sine', 0.05, 780, 0.06); },
  heal: () => [523, 659, 784].forEach((f, i) => tone(f, 0.24, 'sine', 0.08, null, i * 0.09)),
  miss: () => tone(420, 0.14, 'triangle', 0.05, 180),
  death: () => tone(220, 0.45, 'sawtooth', 0.07, 55),
  bell: () => { tone(880, 0.5, 'sine', 0.07); tone(1320, 0.4, 'sine', 0.04, null, 0.02); },
  victory: () => [392, 523, 659, 784].forEach((f, i) => tone(f, 0.4, 'triangle', 0.1, null, i * 0.14)),
  defeat: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.45, 'triangle', 0.1, null, i * 0.16)),
};
