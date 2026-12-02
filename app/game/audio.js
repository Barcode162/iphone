/* =====================================================================
   AUDIO: every sound is made in code (no sound files).
   The creek burbles in the background; hands splash and scrape;
   finds chime, richer the rarer they are.
   Browsers only allow sound after a touch, so call unlock() on the first one.
   ===================================================================== */

let ctx = null, master = null, noise = null;
let enabled = true;
let lastScrape = 0;

function noiseBuffer(seconds = 2) {
  const b = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
}

function startCreek() {
  // running water: filtered noise, with slowly wandering filters for the burble
  for (const [freq, q, vol, rate] of [[420, 0.8, 0.10, 0.23], [1300, 1.1, 0.05, 0.37], [2900, 1.5, 0.02, 0.51]]) {
    const src = ctx.createBufferSource();
    src.buffer = noise; src.loop = true;
    src.playbackRate.value = 0.9 + Math.random() * 0.2;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain(); g.gain.value = vol;
    const lfo = ctx.createOscillator(); lfo.frequency.value = rate;
    const lfoGain = ctx.createGain(); lfoGain.gain.value = freq * 0.35;
    lfo.connect(lfoGain); lfoGain.connect(f.frequency);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(); lfo.start();
  }
}

export function unlock() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = enabled ? 0.7 : 0;
  master.connect(ctx.destination);
  noise = noiseBuffer();
  startCreek();
}

export function setSound(on) {
  enabled = on;
  if (master) master.gain.setTargetAtTime(on ? 0.7 : 0, ctx.currentTime, 0.05);
}

function burst({ freq = 1200, q = 1, type = 'bandpass', length = 0.12, vol = 0.3, rate = 1, delay = 0 }) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const src = ctx.createBufferSource();
  src.buffer = noise; src.playbackRate.value = rate;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.001, t + length);
  src.connect(f); f.connect(g); g.connect(master);
  src.start(t, Math.random() * 1.5, length + 0.05);
}

function tone({ freq, length = 0.4, vol = 0.2, type = 'sine', delay = 0, attack = 0.005, vibrato = 0 }) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator(); o.type = type; o.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.001, t + length);
  if (vibrato) {
    const l = ctx.createOscillator(); l.frequency.value = 6;
    const lg = ctx.createGain(); lg.gain.value = vibrato;
    l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + length);
  }
  o.connect(g); g.connect(master);
  o.start(t); o.stop(t + length + 0.05);
}

/** A hand going into the water, or moving fast through it. strength 0..1 */
export function splash(strength = 0.5) {
  burst({ freq: 900 + Math.random() * 600, q: 0.8, length: 0.18 + strength * 0.2, vol: 0.12 + strength * 0.25, rate: 0.8 });
  burst({ freq: 2600, q: 1.2, length: 0.1, vol: 0.06 * strength, delay: 0.03 });
}

/** Gravel and sand scraping under a hand. */
export function scrape(strength = 0.5) {
  if (!ctx || ctx.currentTime - lastScrape < 0.07) return;
  lastScrape = ctx.currentTime;
  burst({ freq: 2500 + Math.random() * 2500, q: 2, type: 'bandpass', length: 0.05 + Math.random() * 0.05, vol: 0.05 + strength * 0.09, rate: 1.4 });
}

/** Your hand bumps something buried. */
export function tok() {
  tone({ freq: 190, length: 0.16, vol: 0.35, type: 'triangle' });
  tone({ freq: 380, length: 0.06, vol: 0.12, type: 'sine' });
}

/** A find: tier 0 (common) .. 5 (mythic). */
export function chime(tier) {
  const scale = [523.3, 587.3, 659.3, 784, 880, 1046.5, 1174.7, 1318.5, 1568];
  const n = 2 + tier;
  for (let i = 0; i < n; i++) tone({ freq: scale[(i * 2) % scale.length] * (i >= scale.length / 2 ? 2 : 1), length: 0.5 + tier * 0.15, vol: 0.12, delay: i * (0.09 - tier * 0.008), type: tier >= 3 ? 'triangle' : 'sine' });
  if (tier >= 3) for (let i = 0; i < 6; i++) tone({ freq: 2000 + Math.random() * 2500, length: 0.3, vol: 0.04, delay: 0.2 + i * 0.07, vibrato: 30 });
  if (tier >= 5) {
    for (const f of [261.6, 329.6, 392, 523.3]) tone({ freq: f, length: 3, vol: 0.09, attack: 0.4, vibrato: 3 });
    for (let i = 0; i < 16; i++) tone({ freq: 1500 + Math.random() * 4000, length: 0.4, vol: 0.035, delay: 0.3 + i * 0.11 });
  }
}

/** Coins: selling. */
export function coins(count = 3) {
  for (let i = 0; i < Math.min(count, 6); i++) {
    tone({ freq: 2200 + Math.random() * 900, length: 0.12, vol: 0.08, delay: i * 0.06, type: 'triangle' });
    tone({ freq: 3400 + Math.random() * 600, length: 0.08, vol: 0.04, delay: i * 0.06 + 0.01 });
  }
}

/** A soft UI tick. */
export function tick() { tone({ freq: 1400, length: 0.04, vol: 0.05, type: 'triangle' }); }
