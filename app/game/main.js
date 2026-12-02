/* =====================================================================
   MUDLARK: dig for treasure in a creek.
   This file runs the game: the loop, your hands, digging, finding,
   picking up, using items, moving upstream, saving.
   ===================================================================== */
import { createScene, CREEK } from './scene.js';
import { createHands } from './hands.js';
import { newSpot, fitSpot, spotIsValid, findsLeft, digAt, settle, dugAt, updateExposure, drawFinds, sparkles, findSize, packDig, unpackDig } from './spot.js';
import { loadGame, saveGame, newGame, recordFind, exportSave, importSave } from './save.js';
import { GLOVES, currentLuck, bagFull, buyGlove, buyBag, sell } from './economy.js';
import { ITEM_BY_ID, TIER_BY_ID, tierIndex } from './items.js';
import { createUI, money } from './ui.js';
import * as sound from './audio.js';

const GRAB_HOLD = 0.45;     // seconds to hold a hand still on a find to pick it up
const GRAB_REACH = 36;      // points
const FEEL_DEPTH = 0.06;    // metres of sediment your hand can feel through

const canvas = document.getElementById('creek');
const fx = document.getElementById('fx');
const fxc = fx.getContext('2d');
const storage = (() => { try { return window.localStorage; } catch (e) { return null; } })();

let state = loadGame(storage);
const scene = createScene(canvas);
if (!scene) {
  document.getElementById('unsupported').classList.remove('hidden');
  throw new Error('This device cannot run the water');
}
const ctl = createHands();
let spot = null;              // set when the game starts (afterLoad), once the screen is sideways
let size = { w: 0, h: 0 };
let dirty = false;
let revealUntil = 0;
let lastSave = 0;
let lastExposure = 0;
let lastFullBagToast = 0;
let packedDig = -1;           // which version of the pits is in the save
let grabbing = null;          // { find, side, progress }
const pings = [];             // rings where a hand felt something
const extraPushes = [];       // one-off pushes, e.g. bubbles from a felt find

// ---------- the interface ----------
const ui = createUI(document.getElementById('ui'), {
  get state() { return state; },
  onSell(uids) {
    const earned = sell(state, uids);
    if (earned > 0) { sound.coins(uids.length); ui.toast(`Sold for 🪙 ${money(earned)}`); }
    dirty = true;
  },
  onUse(uid) { useItem(uid); },
  onBuyGlove() { if (buyGlove(state)) { sound.coins(4); ui.toast(`Now wearing ${GLOVES[state.gloves].name}`); applyGloves(); dirty = true; } },
  onBuyBag() { if (buyBag(state)) { sound.coins(4); ui.toast('Bigger bag!'); dirty = true; } },
  onMoveUpstream() { moveUpstream(); },
  onSetting(key, value) { state.settings[key] = value; if (key === 'sound') sound.setSound(value); if (key === 'tutorial') ui.tutorial(value); dirty = true; },
  onTutorial() { state.settings.tutorial = 0; ui.tutorial(0); },
  onExport() { save(); return exportSave(state); },
  onImport(code) { try { state = importSave(code); afterLoad(); ui.toast('Progress restored'); } catch (e) { ui.toast('That code didn\'t work'); } },
  onReset() { state = newGame(); afterLoad(); ui.close(); },
  onPanel() { sound.tick(); },
});

function applyGloves() {
  const g = GLOVES[state.gloves];
  const rgb = [1, 3, 5].map((i) => (parseInt(g.color.slice(i, i + 2), 16) / 255) ** 2.2);
  scene.hands[0].glove = rgb;
  scene.hands[1].glove = rgb;
}

function afterLoad() {
  sound.setSound(state.settings.sound);
  applyGloves();
  // a spot an older build broke (finds off the screen) is swapped for a fresh one
  spot = spotIsValid(state.spot) ? state.spot : null;
  if (spot) {
    fitSpot(spot, size);
    scene.makeBed(spot.seed);
    scene.clearDig();
    if (spot.dig) unpackDig(spot.dig, scene.dig, size);   // the pits you'd dug
    packedDig = scene.dig.version;
    updateExposure(spot, scene);
    drawFinds(spot, scene);
  } else {
    const n = state.spot?.number;
    startSpot(Number.isInteger(n) && n > 0 ? n : 1);
  }
  ui.tutorial(state.settings.tutorial);
  dirty = true;
}

/** Save now, with the pits you've dug. */
function save() {
  if (started && spot && scene.dig && scene.dig.version !== packedDig) {
    spot.dig = packDig(scene.dig, size);
    packedDig = scene.dig.version;
  }
  saveGame(storage, state);
}

// ---------- spots ----------
function startSpot(number) {
  const seed = (Math.random() * 2 ** 31) >>> 0;
  spot = newSpot(seed, number, currentLuck(state, Date.now()), size);
  if (number === 1) {
    // your very first spot: one easy find right in front of you
    Object.assign(spot.finds[0], { x: size.w / 2, y: size.h * 0.3, depth: 0.012 });
  }
  state.spot = spot;
  scene.makeBed(seed);
  scene.clearDig();
  packedDig = -1;
  drawFinds(spot, scene);
  dirty = true;
}

function moveUpstream() {
  sound.splash(0.8);
  startSpot((spot?.number ?? 0) + 1);
  ui.toast('Fresh stretch of creek. New finds buried here.');
}

// ---------- using items ----------
function useItem(uid) {
  const i = state.inventory.findIndex((f) => f.uid === uid);
  if (i < 0) return;
  const find = state.inventory[i];
  const item = ITEM_BY_ID[find.itemId];
  const now = Date.now();
  const add = (kind, seconds, label, amount = 0) => state.effects.push({ kind, amount, until: now + seconds * 1000, label });
  switch (item.use) {
    case 'compass': add('compass', 45, '🧭 Compass'); break;
    case 'luck': add('luck', item.seconds, `🍀 +${Math.round(item.luck * 100)}% luck`, item.luck); break;
    case 'reveal': revealUntil = performance.now() / 1000 + 40; add('reveal', 40, '🔍 Glints'); break;
    case 'dig': add('dig', 60, '☕ Fast digging', 0.8); break;
    case 'clear': add('clear', 60, '🥽 Clear view'); break;
    case 'map': add('map', 120, '🗺️ Map'); break;
    case 'magnet': {
      let n = 0;
      for (const f of spot.finds) if (!f.taken && ITEM_BY_ID[f.itemId].metal) { f.depth = Math.max(0.004, f.depth - 0.04); n++; }
      ui.toast(n ? `The magnet tugs at ${n} buried thing${n > 1 ? 's' : ''}` : 'Nothing metal here');
      break;
    }
    default: return;
  }
  state.inventory.splice(i, 1);
  ui.toast(`Used ${item.name}`);
  sound.chime(1);
  dirty = true;
}
const effectOn = (kind) => state.effects.some((e) => e.kind === kind && e.until > Date.now());

// ---------- picking things up ----------
async function grab(find, side) {
  find.taken = true;
  drawFinds(spot, scene);
  const hand = ctl.hands[side];
  hand.gripTarget = 1;
  setTimeout(() => { hand.gripTarget = 0; }, 450);
  const item = ITEM_BY_ID[find.itemId];
  const t = tierIndex(item.tier);
  sound.chime(t);
  sound.splash(0.6);
  extraPushes.push({ x: find.x, y: find.y, radius: 30, pressure: -30, bubbles: 3, silt: 0.6, ttl: 0.1 });
  const { x, y, depth, exposure, wash, taken, feltAt, ...clean } = find;
  const info = recordFind(state, clean, Date.now());
  if (state.settings.tutorial === 3) setTutorial(4);
  dirty = true;
  if (t >= 4) ui.pop(`${TIER_BY_ID[item.tier].name}!`, find.x, find.y + 40, TIER_BY_ID[item.tier].color, true);
  const choice = await ui.reveal(clean, { ...info, bagFull: false });
  if (choice === 'sell') { sell(state, [info.uid]); sound.coins(3); }
  if (choice === 'use') useItem(info.uid);
  if (findsLeft(spot) === 0) {
    state.stats.spots += 1;
    ui.toast('You\'ve dug this spot out. Move upstream for more!', 3500);
  }
  dirty = true;
}

// ---------- tutorial ----------
function setTutorial(step) {
  if (state.settings.tutorial >= step) return;
  state.settings.tutorial = step;
  ui.tutorial(step);
  dirty = true;
}

// ---------- input ----------
// Your thumbs are tracked with touch events. Every touch event lists all the
// fingers still on the glass, so if a lift never arrives (an iOS system
// swipe, the app being hidden mid-touch) that hand is let go of at the very
// next touch instead of staying stuck down. A mouse works too, for testing.
const nowS = () => performance.now() / 1000;
const touchId = (t) => 't' + t.identifier;
function syncTouches(e) {
  const live = new Set(Array.from(e.touches, touchId));
  for (const id of ctl.held()) if (typeof id === 'string' && !live.has(id)) ctl.pointerUp(id, nowS());
}
canvas.addEventListener('touchstart', (e) => {
  e.preventDefault();
  sound.unlock();
  syncTouches(e);
  if (ui.isOpen()) return;
  for (const t of e.changedTouches) ctl.pointerDown(touchId(t), t.clientX, size.h - t.clientY, nowS());
}, { passive: false });
canvas.addEventListener('touchmove', (e) => {
  e.preventDefault();
  for (const t of e.changedTouches) ctl.pointerMove(touchId(t), t.clientX, size.h - t.clientY);
}, { passive: false });
// a thumb can lift anywhere, even over a card that popped up while it was down
for (const type of ['touchend', 'touchcancel']) {
  window.addEventListener(type, (e) => { syncTouches(e); sound.unlock(); }, { capture: true });
}
canvas.addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'mouse') return;
  e.preventDefault();
  sound.unlock();
  if (ui.isOpen()) return;
  try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
  ctl.pointerDown(e.pointerId, e.clientX, size.h - e.clientY, nowS());
});
canvas.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse') ctl.pointerMove(e.pointerId, e.clientX, size.h - e.clientY);
});
const mouseUp = (e) => { if (e.pointerType === 'mouse') ctl.pointerUp(e.pointerId, nowS()); };
window.addEventListener('pointerup', mouseUp);
window.addEventListener('pointercancel', mouseUp);
window.addEventListener('blur', () => ctl.releaseAll(nowS()));
for (const type of ['gesturestart', 'gesturechange', 'dblclick', 'contextmenu']) {
  canvas.addEventListener(type, (e) => e.preventDefault(), { passive: false });
}

// ---------- screen size ----------
// While the phone turns, the screen passes through in-between sizes, so a
// new size is only used once it has held for a moment. Your pits and finds
// are stretched to fit a new size, never wiped.
const SETTLE_MS = 300;
let pending = null;              // { w, h, since }: a new size, waiting to hold steady
function resize() {
  const w = window.innerWidth, h = window.innerHeight, now = performance.now();
  if (h > w) {                             // portrait: the "turn your phone" screen is showing
    ctl.releaseAll(nowS());
    pending = null;
    return;
  }
  if (w === size.w && h === size.h) { pending = null; return; }
  if (size.w) {
    if (!pending || pending.w !== w || pending.h !== h) { pending = { w, h, since: now }; return; }
    if (now - pending.since < SETTLE_MS) return;
  }
  pending = null;
  size = { w, h };
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  scene.resize(w, h, dpr);
  ctl.layout(w, h);
  fx.width = Math.round(w * dpr); fx.height = Math.round(h * dpr);
  fxc.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (spot) { fitSpot(spot, size); scene.makeBed(spot.seed); drawFinds(spot, scene); }
}

// ---------- the loop ----------
let last = performance.now();
let uiTimer = 0;
function frame(nowMs) {
  requestAnimationFrame(frame);
  resize();
  startWhenReady();
  if (!size.w || !spot) return;
  const dt = Math.min(0.05, Math.max(0, (nowMs - last) / 1000));
  last = nowMs;
  const t = nowMs / 1000;
  const glove = GLOVES[state.gloves];
  const senseRange = glove.sense / scene.mpp;

  ctl.update(dt, t);
  const pushes = [];
  let digging = false;

  for (const hd of Object.values(ctl.hands)) {
    // dig
    const power = ctl.digPower(hd, t) * glove.dig * (effectOn('dig') ? 1.8 : 1);
    let silt = 0;
    if (power > 0.02) {
      const moved = digAt(scene, hd.pos[0], hd.pos[1], 28, 0.03 * power * dt);
      if (moved > 0) {
        silt = Math.min(3, moved * 60);
        scene.dig.dirtySettle = true;
        digging = true;
        if (hd.speed > 120) sound.scrape(Math.min(1, power / 2));
        if (state.settings.tutorial === 1 && moved > 0) state.tutorialDug = (state.tutorialDug ?? 0) + moved;
      }
    }
    if (hd.down) state.stats.digSeconds += dt;
    // fanning washes grit off finds and stirs silt
    if (hd.down && hd.technique === 'fan') {
      silt += 1.2;
      for (const f of spot.finds) if (!f.taken && f.exposure > 0 && Math.hypot(f.x - hd.pos[0], f.y - hd.pos[1]) < 50) {
        f.wash = Math.min(1, f.wash + dt * 1.4);
        digAt(scene, f.x, f.y, findSize(f) * 0.6, 0.012 * dt);
      }
    }
    hd.silt = silt;

    // feel things buried under your hand
    if (hd.down && hd.speed > 30) {
      for (const f of spot.finds) {
        if (f.taken || f.exposure > 0.3 || t - f.feltAt < 1.5) continue;
        const near = Math.hypot(f.x - hd.pos[0], f.y - hd.pos[1]) < senseRange + 14;
        if (near && f.depth - dugAt(scene, f.x, f.y) < FEEL_DEPTH) {
          f.feltAt = t;
          sound.tok();
          pings.push({ x: f.x, y: f.y, t });
          extraPushes.push({ x: f.x, y: f.y, radius: 14, pressure: 0, bubbles: 4, silt: 0, ttl: 0.25 });
          if (state.settings.tutorial === 1) setTutorial(2);
        }
      }
    }

    // pick up a find by holding your hand still on it
    if (hd.down && !ui.isOpen()) {
      let target = null, best = GRAB_REACH;
      for (const f of spot.finds) {
        if (f.taken || f.exposure < 0.6) continue;
        const d = Math.hypot(f.x - hd.pos[0], f.y - hd.pos[1]);
        if (d < best) { best = d; target = f; }
      }
      if (target) {
        if (state.settings.tutorial === 2) setTutorial(3);
        if (bagFull(state)) {
          if (t - lastFullBagToast > 3) { ui.toast('Your bag is full. Sell some finds (🎒) or buy a bigger bag.'); lastFullBagToast = t; }
        } else {
          grabbing = { find: target, side: hd.side, progress: Math.min(1, hd.stillFor / GRAB_HOLD) };
          if (hd.stillFor >= GRAB_HOLD) { grabbing = null; hd.stillFor = 0; grab(target, hd.side); }
        }
      } else if (grabbing?.side === hd.side) grabbing = null;
    }
  }

  // events from the hands: sounds and pop-up text
  for (const ev of ctl.state.events) {
    if (ev.type === 'handDown') { sound.splash(0.5); if (state.settings.tutorial === 0) setTutorial(1); }
    if (ev.type === 'technique') {
      const names = { scrape: 'Scrape', sweep: 'Sweep', fan: 'Fan', twin: 'Twin scrape!' };
      if (ev.kind === 'twin' || ev.kind === 'fan') ui.pop(names[ev.kind], ev.at[0], ev.at[1] + 70, ev.kind === 'twin' ? '#ffd86a' : '#bfe8ff');
    }
    if (ev.type === 'combo') {
      ui.pop(`Rhythm ×${ctl.state.comboMult.toFixed(1)}`, size.w / 2, size.h - 90, '#ffe6a0', true);
      state.stats.bestCombo = Math.max(state.stats.bestCombo, ev.combo);
      if (state.settings.tutorial === 4) setTutorial(5);
    }
  }
  ctl.state.events.length = 0;
  state.stats.bestCombo = Math.max(state.stats.bestCombo, ctl.state.combo);

  // the pits slump a little, and finds show as you dig down to them
  settle(scene, dt);
  if (t - lastExposure > 0.08) {
    lastExposure = t;
    if (updateExposure(spot, scene)) drawFinds(spot, scene);
  }
  if (state.settings.tutorial === 4 && t % 30 < dt) setTutorial(5);

  // the water: arms and hands push on it, digging clouds it with silt
  const m = scene.mpp;
  for (const p of ctl.pushes(t)) pushes.push({ ...p, x: p.x * m, y: p.y * m, radius: p.radius * m, duration: dt, silt: 0 });
  pushes[3].silt = ctl.hands.left.silt;     // each hand's own push is the 4th of its 4
  pushes[7].silt = ctl.hands.right.silt;
  for (let i = extraPushes.length - 1; i >= 0; i--) {
    const p = extraPushes[i];
    pushes.push({ ...p, x: p.x * m, y: p.y * m, radius: p.radius * m, duration: dt });
    p.ttl -= dt;
    if (p.ttl <= 0) extraPushes.splice(i, 1);
  }
  scene.water.step(dt, pushes);

  // draw
  for (const [i, hd] of [ctl.hands.left, ctl.hands.right].entries()) {
    Object.assign(scene.hands[i], { visible: true, wrist: hd.wrist, dir: hd.dir, elbow: hd.elbow, shoulder: hd.shoulder, grip: Math.max(hd.grip, hd.down ? 0.12 : 0) });
  }
  scene.sparks.length = 0;
  scene.sparks.push(...sparkles(spot, t, revealUntil));
  scene.murk = effectOn('clear') ? 0.15 : 1;
  scene.render(t);
  drawFx(t);

  // housekeeping
  uiTimer -= dt;
  if (uiTimer <= 0) {
    uiTimer = 0.25;
    state.effects = state.effects.filter((e) => e.until > Date.now());
    ui.update({ findsLeft: findsLeft(spot), combo: ctl.state.combo, comboMult: ctl.state.comboMult });
  }
  if (digging) dirty = true;
  if (dirty && nowMs - lastSave > 4000) { save(); lastSave = nowMs; dirty = false; }
}

// ---------- overlay: compass, map marks, grab ring, feel pings ----------
function drawFx(t) {
  const c = fxc, H = size.h;
  c.clearRect(0, 0, size.w, size.h);
  const unfound = spot.finds.filter((f) => !f.taken);
  if (effectOn('map')) {
    c.setLineDash([5, 6]);
    c.lineWidth = 2;
    for (const f of unfound) {
      c.strokeStyle = TIER_BY_ID[ITEM_BY_ID[f.itemId].tier].color;
      c.beginPath(); c.arc(f.x, H - f.y, 20 + 3 * Math.sin(t * 3), 0, Math.PI * 2); c.stroke();
    }
    c.setLineDash([]);
  }
  if (effectOn('compass') && unfound.length) {
    const hd = ctl.hands.left.down || !ctl.hands.right.down ? ctl.hands.left : ctl.hands.right;
    const target = unfound.reduce((a, b) => (Math.hypot(a.x - hd.pos[0], a.y - hd.pos[1]) < Math.hypot(b.x - hd.pos[0], b.y - hd.pos[1]) ? a : b));
    const ang = Math.atan2(-(target.y - hd.pos[1]), target.x - hd.pos[0]);
    c.save(); c.translate(hd.pos[0], H - hd.pos[1] - 90); c.rotate(ang);
    c.fillStyle = 'rgba(255,220,120,0.9)'; c.strokeStyle = 'rgba(40,20,0,0.6)'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(22, 0); c.lineTo(-10, 10); c.lineTo(-4, 0); c.lineTo(-10, -10); c.closePath(); c.fill(); c.stroke();
    c.restore();
  }
  for (let i = pings.length - 1; i >= 0; i--) {
    const p = pings[i], age = t - p.t;
    if (age > 0.8) { pings.splice(i, 1); continue; }
    c.strokeStyle = `rgba(255,255,255,${0.6 * (1 - age / 0.8)})`;
    c.lineWidth = 2;
    c.beginPath(); c.arc(p.x, H - p.y, 10 + age * 60, 0, Math.PI * 2); c.stroke();
  }
  if (grabbing && grabbing.progress > 0.05) {
    const f = grabbing.find;
    c.strokeStyle = 'rgba(255,230,140,0.95)'; c.lineWidth = 4; c.lineCap = 'round';
    c.beginPath(); c.arc(f.x, H - f.y, 26, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * grabbing.progress); c.stroke();
  }
}

// ---------- start ----------
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') { ctl.releaseAll(nowS()); save(); }
  last = performance.now();
});
window.addEventListener('pagehide', () => { ctl.releaseAll(nowS()); save(); });
// Wait for a sideways screen before building the creek (the phone may be
// upright when the app opens), then start. The loop runs either way.
let started = false;
function startWhenReady() {
  if (started || !size.w) return;
  started = true;
  afterLoad();
}
resize();
requestAnimationFrame(frame);
window.mudlark = { get state() { return state; }, scene, ctl, get spot() { return spot; } }; // for testing in the browser console
