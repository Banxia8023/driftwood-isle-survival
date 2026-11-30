// Driftwood Isle — all sound is synthesized with WebAudio: short blips and
// filtered noise, no audio files. Silent until the first user gesture, and
// inert in screenshot mode where no gesture ever happens.

let context = null;

function ac() {
  if (context) return context;
  try {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    context = new Ctor();
  } catch {
    return null;
  }
  return context;
}

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null) {
  const ctx = ac();
  if (!ctx) return;
  if (ctx.state === 'suspended') void ctx.resume();
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime);
  if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
  g.gain.setValueAtTime(gain, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
  osc.connect(g);
  g.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + dur);
}

function noiseBurst(dur, freq, gain = 0.1) {
  const ctx = ac();
  if (!ctx) return;
  if (ctx.state === 'suspended') void ctx.resume();
  const len = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.value = gain;
  src.connect(filter);
  filter.connect(g);
  g.connect(ctx.destination);
  src.start();
}

export const sfx = {
  chop() {
    noiseBurst(0.09, 900, 0.16);
    tone(140, 0.08, 'triangle', 0.1, 70);
  },
  pickup() {
    tone(660, 0.09, 'sine', 0.1, 990);
  },
  craft() {
    tone(523, 0.1, 'sine', 0.1);
    setTimeout(() => tone(784, 0.14, 'sine', 0.1), 90);
  },
  hurt() {
    tone(180, 0.25, 'sawtooth', 0.12, 60);
    noiseBurst(0.15, 500, 0.12);
  },
  wolf() {
    tone(90, 0.5, 'sawtooth', 0.08, 55);
  },
  eat() {
    tone(300, 0.07, 'triangle', 0.1, 240);
    setTimeout(() => tone(260, 0.07, 'triangle', 0.09, 200), 90);
  },
  build() {
    noiseBurst(0.12, 700, 0.14);
    tone(220, 0.12, 'triangle', 0.1, 330);
  },
  day() {
    tone(392, 0.15, 'sine', 0.09);
    setTimeout(() => tone(523, 0.2, 'sine', 0.09), 130);
  },
  over() {
    tone(220, 0.5, 'triangle', 0.12, 110);
    setTimeout(() => tone(165, 0.7, 'triangle', 0.1, 82), 200);
  },
  click() {
    tone(880, 0.05, 'sine', 0.07);
  },
};
