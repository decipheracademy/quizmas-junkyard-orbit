// Small synthesised sound kit (no audio files to download).
let ctx = null;
let master = null;
let musicGain = null;
let muted = false;
let musicTimer = null;

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.55;
  master.connect(ctx.destination);
  musicGain = ctx.createGain();
  musicGain.gain.value = 0.16;
  musicGain.connect(master);
  return ctx;
}

export function unlock() {
  const c = ensure();
  if (c && c.state === "suspended") c.resume();
}

export function setMuted(value) {
  muted = value;
  if (master) master.gain.setTargetAtTime(muted ? 0 : 0.55, ctx.currentTime, 0.05);
}
export const isMuted = () => muted;

function tone(freq, start, dur, { type = "sine", vol = 0.3, attack = 0.005, dest = null, detune = 0 } = {}) {
  const c = ensure();
  if (!c) return;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.value = freq;
  o.detune.value = detune;
  g.gain.setValueAtTime(0, start);
  g.gain.linearRampToValueAtTime(vol, start + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  o.connect(g);
  g.connect(dest || master);
  o.start(start);
  o.stop(start + dur + 0.05);
}

function noise(start, dur, { vol = 0.2, freq = 6000, q = 1 } = {}) {
  const c = ensure();
  if (!c) return;
  const len = Math.max(1, Math.floor(c.sampleRate * dur));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = "bandpass";
  f.frequency.value = freq;
  f.Q.value = q;
  const g = c.createGain();
  g.gain.value = vol;
  src.connect(f);
  f.connect(g);
  g.connect(master);
  src.start(start);
}

const now = () => (ensure() ? ctx.currentTime : 0);

export const sfx = {
  bells() {
    const t = now();
    [0, 0.09, 0.18, 0.27, 0.36].forEach((d, i) => {
      noise(t + d, 0.12, { vol: 0.16, freq: 7000 + i * 500, q: 6 });
      tone(2400 + (i % 2) * 300, t + d, 0.25, { vol: 0.05, type: "triangle" });
    });
  },
  chime() {
    const t = now();
    [1046.5, 1318.5, 1568].forEach((f, i) => tone(f, t + i * 0.07, 0.6, { vol: 0.16, type: "sine" }));
  },
  sparkle() {
    const t = now();
    for (let i = 0; i < 6; i++) tone(1800 + Math.random() * 1600, t + i * 0.035, 0.25, { vol: 0.06, type: "triangle" });
  },
  wrong() {
    const t = now();
    tone(196, t, 0.22, { vol: 0.22, type: "square" });
    tone(165, t + 0.1, 0.28, { vol: 0.18, type: "square" });
  },
  pop() {
    const t = now();
    tone(660, t, 0.09, { vol: 0.16, type: "triangle" });
    tone(990, t + 0.03, 0.1, { vol: 0.1, type: "sine" });
  },
  snap() {
    const t = now();
    tone(1400, t, 0.06, { vol: 0.12, type: "triangle" });
  },
  whoosh() {
    const t = now();
    const c = ensure();
    if (!c) return;
    const len = Math.floor(c.sampleRate * 0.6);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.sin((i / len) * Math.PI);
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = "bandpass";
    f.Q.value = 0.8;
    f.frequency.setValueAtTime(400, t);
    f.frequency.exponentialRampToValueAtTime(3000, t + 0.5);
    const g = c.createGain();
    g.gain.value = 0.35;
    src.connect(f);
    f.connect(g);
    g.connect(master);
    src.start(t);
  },
  tick() {
    tone(1200, now(), 0.05, { vol: 0.08, type: "square" });
  },
  fanfare() {
    const t = now();
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      tone(f, t + i * 0.12, 0.5, { vol: 0.14, type: "triangle" });
      tone(f * 2, t + i * 0.12, 0.35, { vol: 0.04, type: "sine" });
    });
    tone(1046.5, t + 0.5, 1.2, { vol: 0.12, type: "triangle" });
    tone(1318.5, t + 0.5, 1.2, { vol: 0.08, type: "sine" });
    this.bells();
  },
  count() {
    tone(1500 + Math.random() * 300, now(), 0.05, { vol: 0.05, type: "triangle" });
  },
  boing() {
    const c = ensure();
    if (!c) return;
    const t = now();
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(180, t);
    o.frequency.exponentialRampToValueAtTime(720, t + 0.18);
    o.frequency.exponentialRampToValueAtTime(300, t + 0.4);
    g.gain.setValueAtTime(0.25, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
    o.connect(g);
    g.connect(master);
    o.start(t);
    o.stop(t + 0.5);
  },
  clack() {
    const t = now();
    noise(t, 0.05, { vol: 0.25, freq: 2200, q: 3 });
    tone(520 + Math.random() * 120, t, 0.06, { vol: 0.08, type: "square" });
  },
  bonk() {
    const t = now();
    tone(140, t, 0.12, { vol: 0.3, type: "triangle" });
    noise(t, 0.06, { vol: 0.2, freq: 900, q: 1 });
  },
  ding() {
    const t = now();
    [880, 1760, 2640].forEach((f, i) => tone(f, t, 1.6 - i * 0.4, { vol: 0.2 / (i + 1), type: "sine" }));
  },
  popBalloon() {
    const t = now();
    noise(t, 0.18, { vol: 0.5, freq: 1500, q: 0.6 });
  },
  sad() {
    const t = now();
    [392, 370, 349, 311].forEach((f, i) => tone(f, t + i * 0.22, i === 3 ? 0.7 : 0.24, { vol: 0.12, type: "triangle" }));
  },
  roll() {
    noise(now(), 0.08, { vol: 0.05, freq: 400, q: 0.7 });
  },
  grab() {
    const t = now();
    tone(500, t, 0.08, { vol: 0.12, type: "square" });
    tone(800, t + 0.06, 0.1, { vol: 0.1, type: "square" });
  },
  deliver(level = 0) {
    const t = now();
    const base = 660 * Math.pow(2, Math.min(level, 8) / 12);
    [1, 1.25, 1.5, 2].forEach((m, i) => tone(base * m, t + i * 0.05, 0.25, { vol: 0.1, type: "triangle" }));
  },
  zap() {
    const c = ensure();
    if (!c) return;
    const t = now();
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = "sawtooth";
    o.frequency.setValueAtTime(900, t);
    o.frequency.exponentialRampToValueAtTime(120, t + 0.25);
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    o.connect(g);
    g.connect(master);
    o.start(t);
    o.stop(t + 0.35);
  },
  miss() {
    const t = now();
    tone(300, t, 0.15, { vol: 0.1, type: "triangle" });
    tone(220, t + 0.12, 0.22, { vol: 0.1, type: "triangle" });
  },
  launch() {
    const c = ensure();
    if (!c) return;
    const t = now();
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = "sawtooth";
    o.frequency.setValueAtTime(80, t);
    o.frequency.exponentialRampToValueAtTime(1400, t + 1.2);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.14, t + 0.4);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.4);
    o.connect(g);
    g.connect(master);
    o.start(t);
    o.stop(t + 1.5);
    noise(t, 1.3, { vol: 0.25, freq: 600, q: 0.5 });
  },
};

// Original space-arcade loop: bouncy synth arpeggios over a steady bass (no audio files needed).
const CHORDS = [[57, 60, 64], [53, 57, 60], [55, 59, 62], [52, 55, 59], [57, 60, 64], [53, 57, 60], [55, 59, 62], [55, 59, 62]];
const LEAD = [76, 0, 79, 0, 81, 79, 76, 0, 77, 0, 76, 74, 72, 0, 74, 0, 76, 0, 79, 0, 84, 83, 81, 0, 79, 0, 76, 0, 74, 0, 0, 0];
const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);

export function startMusic() {
  const c = ensure();
  if (!c || musicTimer) return;
  const step = 0.14; // one eighth note
  const loopSteps = CHORDS.length * 8;
  let next = c.currentTime + 0.2;
  const schedule = () => {
    while (next < c.currentTime + 1.5) {
      for (let s = 0; s < loopSteps; s++) {
        const t = next + s * step;
        const chord = CHORDS[Math.floor(s / 8)];
        const note = chord[s % 3] + 12;
        tone(midi(note), t, step * 0.9, { vol: 0.035, type: "square", dest: musicGain });
        if (s % 4 === 0) tone(midi(chord[0] - 12), t, step * 3.5, { vol: 0.1, type: "triangle", dest: musicGain, attack: 0.02 });
        const lead = LEAD[s % LEAD.length];
        if (lead && Math.floor(s / LEAD.length) % 2 === 1) tone(midi(lead), t, step * 1.6, { vol: 0.05, type: "triangle", dest: musicGain });
        if (s % 2 === 1) noise(t, 0.03, { vol: 0.03, freq: 9000, q: 2 });
      }
      next += loopSteps * step;
    }
  };
  schedule();
  musicTimer = setInterval(schedule, 500);
}

export function stopMusic() {
  clearInterval(musicTimer);
  musicTimer = null;
}
