/* =====================================================================
   HANDS: your two thumbs move your two hands.

   Control: a thumb on the left half of the screen moves your left hand, a
   thumb on the right half moves your right hand. Hands follow your thumb's
   *movement* (like a trackpad), not its position, so your thumbs never
   cover what you're digging. A hand only digs while its thumb is down.

   Techniques (each stroke of a hand is recognised as it happens):
   - Scrape:  a stroke pulled toward you (down the screen). Digs hardest.
   - Sweep:   a stroke across the creek. Digs, spreads silt.
   - Fan:     quick little strokes back and forth. Washes grit off finds.
   - Twin:    both hands scraping at the same time. Bonus.
   - Rhythm:  alternate hands in a steady beat to build a combo (up to x3).

   Coordinates: screen points, origin bottom-left, y up.
   ===================================================================== */

export const ARM = {
  upper: 205,        // shoulder to elbow, points
  fore: 255,         // elbow to the middle of the hand, points
  handOffset: 60,    // wrist to the middle of the hand
  gain: 1.6,         // hand movement per thumb movement
  follow: 0.045,     // seconds for the hand to catch up with where you're steering it
};

const STROKE_START = 90;   // points per second
const STROKE_END = 45;

/** Where your shoulders are (just below the screen) and how far a hand can reach, for a screen w points wide. */
export function armReach(w) {
  return { shoulders: [[w / 2 - 150, -120], [w / 2 + 150, -120]], max: (ARM.upper + ARM.fore) * 0.97 };
}

function makeHand(side) {
  return {
    side,                    // 'left' | 'right'
    pointer: null,           // the thumb controlling it
    down: false,
    downAt: 0,
    liftedAt: -10,
    pos: [0, 0],             // middle of the hand
    target: [0, 0],
    vel: [0, 0],
    speed: 0,
    elbow: [0, 0], wrist: [0, 0], dir: [0, 1], shoulder: [0, 0],
    grip: 0,                 // 0 open .. 1 closed
    gripTarget: 0,
    stroke: null,            // the stroke in progress: { start, t0, dir, len, kind }
    lastStrokeAt: -10,
    fanTimes: [],            // recent direction reversals, for fanning
    technique: null,         // what it's doing right now: 'scrape' | 'sweep' | 'fan' | null
    stillFor: 0,             // seconds held nearly still (for grabbing)
  };
}

export function createHands() {
  const hands = { left: makeHand('left'), right: makeHand('right') };
  const state = {
    hands,
    combo: 0,
    comboMult: 1,
    lastBeat: null,          // { side, t, gap }
    twinUntil: 0,
    events: [],              // things that just happened, for sounds and pop-up text
    size: { w: 1, h: 1 },
  };

  function layout(w, h) {
    state.size = { w, h };
    const reach = armReach(w);
    hands.left.shoulder = reach.shoulders[0];
    hands.right.shoulder = reach.shoulders[1];
    for (const hd of Object.values(hands)) {
      if (hd.pos[0] === 0 && hd.pos[1] === 0) {
        hd.pos = [w / 2 + (hd.side === 'left' ? -150 : 150), h * 0.28];
        hd.target = [...hd.pos];
      }
      clampReach(hd);
    }
  }

  function clampReach(hd) {
    const { w, h } = state.size;
    const t = hd.target;
    t[0] = Math.min(w - 30, Math.max(30, t[0]));
    t[1] = Math.min(h - 30, Math.max(30, t[1]));
    const dx = t[0] - hd.shoulder[0], dy = t[1] - hd.shoulder[1];
    const d = Math.hypot(dx, dy), max = armReach(w).max;
    if (d > max) { t[0] = hd.shoulder[0] + dx / d * max; t[1] = hd.shoulder[1] + dy / d * max; }
  }

  // --- thumbs ---
  function pointerDown(id, x, y, now) {
    const side = x < state.size.w / 2 ? 'left' : 'right';
    const hd = hands[side];
    if (hd.pointer !== null) return null;
    hd.pointer = { id, last: [x, y] };
    hd.down = true;
    hd.downAt = now;
    state.events.push({ type: 'handDown', side, at: [...hd.pos] });
    return side;
  }
  function pointerMove(id, x, y) {
    for (const hd of Object.values(hands)) {
      if (!hd.pointer || hd.pointer.id !== id) continue;
      hd.target[0] += (x - hd.pointer.last[0]) * ARM.gain;
      hd.target[1] += (y - hd.pointer.last[1]) * ARM.gain;
      hd.pointer.last = [x, y];
      clampReach(hd);
    }
  }
  function pointerUp(id, now) {
    for (const hd of Object.values(hands)) {
      if (!hd.pointer || hd.pointer.id !== id) continue;
      hd.pointer = null;
      hd.down = false;
      hd.liftedAt = now;
      endStroke(hd, now);
      state.events.push({ type: 'handUp', side: hd.side, at: [...hd.pos] });
    }
  }
  /** The thumbs currently holding a hand. */
  const held = () => Object.values(hands).filter((hd) => hd.pointer).map((hd) => hd.pointer.id);
  /** Let go with both hands (the app was hidden, the phone turned upright...). */
  function releaseAll(now) {
    for (const id of held()) pointerUp(id, now);
  }

  // --- strokes and techniques ---
  function endStroke(hd, now) {
    const s = hd.stroke;
    hd.stroke = null;
    const fanning = hd.fanTimes.length >= 3;
    if (fanning && hd.technique !== 'fan') state.events.push({ type: 'technique', side: hd.side, kind: 'fan', at: [...hd.pos] });
    hd.technique = fanning ? 'fan' : null;
    if (!s || s.len < 25) return;
    hd.lastStrokeAt = now;
    // only digging strokes keep the beat; reaching back out to start the next one doesn't
    if (s.kind === 'scrape' || s.kind === 'sweep') beat(hd.side, now);
  }

  // Rhythm: alternating hands at a steady beat builds the combo.
  function beat(side, now) {
    const prev = state.lastBeat;
    let keep = false;
    if (prev && prev.side !== side) {
      const gap = now - prev.t;
      if (gap > 0.12 && gap < 0.9) keep = !prev.gap || Math.abs(gap - prev.gap) < prev.gap * 0.4;
      state.lastBeat = { side, t: now, gap };
    } else {
      state.lastBeat = { side, t: now, gap: null };
    }
    if (keep) {
      state.combo += 1;
      if (state.combo === 4 || state.combo % 10 === 0) state.events.push({ type: 'combo', combo: state.combo });
    } else if (prev && prev.side === side && state.combo > 0) {
      state.combo = Math.max(0, state.combo - 2);
    }
    state.comboMult = 1 + Math.min(state.combo, 20) * 0.1;
  }

  function startStroke(hd, now) {
    const v = hd.vel, speed = hd.speed;
    const dir = [v[0] / speed, v[1] / speed];
    // flipping straight back the other way, quickly, is a fan beat
    if (hd.prevStroke && now - hd.prevStroke.end < 0.35 && dir[0] * hd.prevStroke.dir[0] + dir[1] * hd.prevStroke.dir[1] < -0.5) {
      hd.fanTimes.push(now);
    }
    hd.fanTimes = hd.fanTimes.filter((t) => now - t < 0.8);
    hd.stroke = { start: [...hd.pos], t0: now, dir, len: 0, kind: null };
  }

  function trackStroke(hd, now) {
    const v = hd.vel, speed = hd.speed;
    if (!hd.down) return;
    if (!hd.stroke) {
      if (speed > STROKE_START) startStroke(hd, now);
      return;
    }
    const s = hd.stroke;
    const along = (v[0] * s.dir[0] + v[1] * s.dir[1]);
    // a stroke ends when the hand stops, or turns more than about 60 degrees
    if (speed < STROKE_END || along < 0.5 * speed) {
      hd.prevStroke = { dir: s.dir, end: now };
      endStroke(hd, now);
      if (speed > STROKE_START) startStroke(hd, now);
      return;
    }
    s.len = Math.hypot(hd.pos[0] - s.start[0], hd.pos[1] - s.start[1]);
    hd.fanTimes = hd.fanTimes.filter((t) => now - t < 0.8);
    if (hd.fanTimes.length >= 3) s.kind = 'fan';
    else if (s.len > 30) {
      const toward = -s.dir[1];  // pulling down the screen = toward you
      s.kind = toward > 0.6 ? 'scrape' : toward < -0.6 ? 'reach' : 'sweep';
    }
    if (s.kind && s.kind !== hd.technique) {
      hd.technique = s.kind;
      state.events.push({ type: 'technique', side: hd.side, kind: s.kind, at: [...hd.pos] });
    }
    // twin: both hands scraping together
    const other = hands[hd.side === 'left' ? 'right' : 'left'];
    if (s.kind === 'scrape' && other.technique === 'scrape' && other.stroke && now > state.twinUntil) {
      state.twinUntil = now + 0.6;
      state.events.push({ type: 'technique', kind: 'twin', at: [(hd.pos[0] + other.pos[0]) / 2, Math.max(hd.pos[1], other.pos[1]) + 40] });
    }
  }

  // --- arm pose (two-bone reach from the shoulder) ---
  function solveArm(hd) {
    const S = hd.shoulder, T = hd.pos;
    const a = ARM.upper, b = ARM.fore;
    let dx = T[0] - S[0], dy = T[1] - S[1];
    let d = Math.hypot(dx, dy);
    d = Math.min(Math.max(d, Math.abs(a - b) + 1), (a + b) * 0.999);
    const ang = Math.atan2(dy, dx);
    const A = Math.acos(Math.min(1, Math.max(-1, (a * a + d * d - b * b) / (2 * a * d))));
    const bend = hd.side === 'left' ? 1 : -1;      // elbows bend outward
    hd.elbow = [S[0] + a * Math.cos(ang + bend * A), S[1] + a * Math.sin(ang + bend * A)];
    const fx = T[0] - hd.elbow[0], fy = T[1] - hd.elbow[1], fl = Math.hypot(fx, fy) || 1;
    hd.dir = [fx / fl, fy / fl];
    hd.wrist = [T[0] - hd.dir[0] * ARM.handOffset, T[1] - hd.dir[1] * ARM.handOffset];
  }

  function update(dt, now) {
    for (const hd of Object.values(hands)) {
      const k = 1 - Math.exp(-dt / ARM.follow);
      const nx = hd.pos[0] + (hd.target[0] - hd.pos[0]) * k;
      const ny = hd.pos[1] + (hd.target[1] - hd.pos[1]) * k;
      const vx = dt > 0 ? (nx - hd.pos[0]) / dt : 0, vy = dt > 0 ? (ny - hd.pos[1]) / dt : 0;
      const sm = 1 - Math.exp(-dt / 0.05);
      hd.vel = [hd.vel[0] + (vx - hd.vel[0]) * sm, hd.vel[1] + (vy - hd.vel[1]) * sm];
      hd.speed = Math.hypot(hd.vel[0], hd.vel[1]);
      hd.pos = [nx, ny];
      hd.stillFor = hd.down && hd.speed < 40 ? hd.stillFor + dt : 0;
      trackStroke(hd, now);
      hd.grip += (hd.gripTarget - hd.grip) * (1 - Math.exp(-dt / 0.08));
      solveArm(hd);
    }
    if (state.lastBeat && now - state.lastBeat.t > 1.4 && state.combo > 0) {
      state.combo = 0;
      state.comboMult = 1;
      state.events.push({ type: 'comboLost' });
    }
  }

  /** How hard this hand digs right now (technique x combo), before gloves. */
  function digPower(hd, now) {
    if (!hd.down) return 0;
    const speedFactor = Math.min(hd.speed / 380, 1.6);
    const kind = hd.technique;
    let tech = kind === 'scrape' ? 1.7 : kind === 'sweep' ? 1.0 : kind === 'fan' ? 0.35 : kind === 'reach' ? 0.4 : 0.6;
    if (now < state.twinUntil && kind === 'scrape') tech *= 1.3;
    return speedFactor * tech * state.comboMult;
  }

  /** Pushes on the water from both arms (for the water module), in points. */
  function pushes(now) {
    const out = [];
    for (const hd of Object.values(hands)) {
      // the forearm, standing in the current
      for (const t of [0.45, 0.7, 0.92]) {
        out.push({ x: hd.elbow[0] + (hd.wrist[0] - hd.elbow[0]) * t, y: hd.elbow[1] + (hd.wrist[1] - hd.elbow[1]) * t, radius: 19, pressure: 7, bubbles: 0 });
      }
      // the hand: a jab as it goes in, a steady push, a little pull as it lifts
      const since = now - hd.downAt;
      const lifted = now - hd.liftedAt;
      let p = hd.down ? 10 : 4;
      if (hd.down && since < 0.08) p += 70 * Math.sin(Math.PI * since / 0.08) ** 2;
      if (!hd.down && lifted < 0.04) p -= 14 * Math.sin(Math.PI * lifted / 0.04) ** 2;
      out.push({ x: hd.pos[0], y: hd.pos[1], radius: 26, pressure: p, bubbles: hd.speed > 260 ? 0.6 : hd.down && since < 0.1 ? 2 : 0 });
    }
    return out;
  }

  return { state, hands, layout, pointerDown, pointerMove, pointerUp, held, releaseAll, update, digPower, pushes };
}
