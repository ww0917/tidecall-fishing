// Procedural WebAudio sounds only: no audio files, no network. Every sound is a few
// oscillators or filtered noise bursts built on the fly. The context is created on the first
// user gesture (browsers block audio before one); every call is guarded, so a page without
// audio — a screenshot run, a muted tab — never breaks the game.
let ctx = null;
let master = null;

export function unlock() {
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.35;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    // Audio is decoration: never let it stop the game.
  }
}

function tone(freq, dur, type, vol, slideTo) {
  if (!ctx || !master) return;
  try {
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g);
    g.connect(master);
    o.start(t);
    o.stop(t + dur + 0.02);
  } catch {
    // Ignore.
  }
}

function noise(dur, vol, filterFreq, type = 'lowpass') {
  if (!ctx || !master) return;
  try {
    const t = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = filterFreq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    src.start(t);
  } catch {
    // Ignore.
  }
}

export const audio = {
  cast() {
    noise(0.25, 0.25, 900);
    tone(520, 0.18, 'sine', 0.12, 900);
  },
  splash() {
    noise(0.3, 0.35, 700);
  },
  nibble() {
    tone(660, 0.08, 'sine', 0.2);
  },
  bite() {
    tone(880, 0.12, 'square', 0.16);
    setTimeout(() => tone(1174, 0.14, 'square', 0.16), 90);
  },
  reelTick() {
    tone(1400, 0.03, 'square', 0.05);
  },
  caught() {
    [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.22, 'triangle', 0.22), i * 90));
  },
  coin() {
    tone(1320, 0.1, 'sine', 0.18);
    setTimeout(() => tone(1760, 0.16, 'sine', 0.18), 70);
  },
  snap() {
    noise(0.2, 0.4, 2600, 'highpass');
    tone(220, 0.3, 'sawtooth', 0.15, 60);
  },
  lost() {
    tone(392, 0.25, 'triangle', 0.16, 220);
  },
  click() {
    tone(800, 0.05, 'sine', 0.12);
  },
  dayOver() {
    [392, 330, 262].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.18), i * 160));
  },
};
