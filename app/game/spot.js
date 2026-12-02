/* =====================================================================
   SPOT: one stretch of creek bed you're digging, and what's buried in it.

   Each spot has 7-10 finds, rolled when you arrive (so better gloves help
   the next spot). Rarer finds are buried deeper. Dig the sediment away
   until a find shows, wash it with a fan, then hold your hand still on it
   to pick it up. When a spot is dug out, move upstream to a fresh one.
   ===================================================================== */
import { makeRng, rollFind } from './loot.js';
import { ITEM_BY_ID, TIER_BY_ID, tierIndex } from './items.js';
import { drawIcon } from './icons.js';
import { CREEK } from './scene.js';

// How hard each layer is to dig (sand on top, then gravel, then clay).
const hardness = (dug) => (dug < 0.04 ? 1 : dug < 0.09 ? 0.6 : 0.35);
const DIG_RATE = 0.03;        // metres per second at full power
const SHOW_MARGIN = 0.008;    // a find starts showing this far before you reach it
const BIG_SHAPES = new Set(['bottle', 'perfume', 'insulator', 'car', 'robot', 'thermos', 'harmonica', 'journal', 'crown', 'idol', 'mammoth', 'meteorite', 'mask', 'goggles', 'comb', 'pipe', 'whistle', 'pen']);

export function findSize(find) {
  const item = ITEM_BY_ID[find.itemId];
  return BIG_SHAPES.has(item.shape) ? 46 : item.tier === 'mythic' ? 40 : 32;
}

/** Make a new spot. luck comes from your gloves and boosts. */
export function newSpot(seed, number, luck, size) {
  const rng = makeRng(seed);
  const count = 7 + Math.floor(rng() * 4);
  const finds = [];
  for (let i = 0; i < count; i++) {
    const f = rollFind(rng, luck);
    const t = tierIndex(ITEM_BY_ID[f.itemId].tier);
    let x = 0, y = 0;
    for (let tries = 0; tries < 30; tries++) {
      x = 70 + rng() * (size.w - 140);
      y = 45 + rng() * (size.h * 0.62);
      if (finds.every((o) => Math.hypot(o.x - x, o.y - y) > 75)) break;
    }
    const depth = Math.min(0.13, 0.008 + Math.pow(rng(), 0.8) * (0.03 + 0.018 * t));
    finds.push({ ...f, x, y, depth, exposure: 0, wash: 0, taken: false, feltAt: -10 });
  }
  return { seed, number, finds, w: size.w, h: size.h };
}

/** Keep finds on screen if the screen size changed since the spot was made. */
export function fitSpot(spot, size) {
  if (spot.w === size.w && spot.h === size.h) return;
  const sx = size.w / spot.w, sy = size.h / spot.h;
  for (const f of spot.finds) { f.x *= sx; f.y *= sy; }
  spot.w = size.w; spot.h = size.h;
}

export const findsLeft = (spot) => spot.finds.filter((f) => !f.taken).length;

/** Dig under a hand. Returns how much sediment it moved this frame (metres x cells). */
export function digAt(scene, x, y, radius, amount) {
  const d = scene.dig, cell = CREEK.digCell;
  const i0 = Math.max(0, Math.floor((x - radius) / cell)), i1 = Math.min(d.w - 1, Math.ceil((x + radius) / cell));
  const j0 = Math.max(0, Math.floor((y - radius) / cell)), j1 = Math.min(d.h - 1, Math.ceil((y + radius) / cell));
  let moved = 0;
  for (let j = j0; j <= j1; j++) {
    for (let i = i0; i <= i1; i++) {
      const dx = (i + 0.5) * cell - x, dy = (j + 0.5) * cell - y;
      const r = Math.hypot(dx, dy) / radius;
      if (r >= 1) continue;
      const k = j * d.w + i;
      const fall = (1 - r * r);                  // deepest in the middle of the hand
      const add = Math.min(CREEK.digMax - d.data[k], amount * fall * hardness(d.data[k]));
      if (add > 0) { d.data[k] += add; moved += add; }
    }
  }
  if (moved > 0) d.dirty = true;
  return moved;
}

/** Let the pit walls slump a little, so pits look soft and natural. */
export function settle(scene, dt) {
  const d = scene.dig;
  if (!d.dirtySettle) return;
  const src = d.data, w = d.w, h = d.h;
  const k = Math.min(1, dt * 1.5);
  let still = true;
  for (let j = 1; j < h - 1; j++) {
    for (let i = 1; i < w - 1; i++) {
      const c = j * w + i;
      const avg = (src[c - 1] + src[c + 1] + src[c - w] + src[c + w]) * 0.25;
      const diff = avg - src[c];
      if (Math.abs(diff) > 0.012) { src[c] += diff * k * 0.25; still = false; }
    }
  }
  d.dirty = true;
  if (still) d.dirtySettle = false;
}

/** How deep you've dug at a point. */
export function dugAt(scene, x, y) {
  const d = scene.dig, cell = CREEK.digCell;
  const i = Math.min(d.w - 1, Math.max(0, Math.floor(x / cell)));
  const j = Math.min(d.h - 1, Math.max(0, Math.floor(y / cell)));
  return d.data[j * d.w + i];
}

/** Update how much of each find is showing. Returns true if anything changed. */
export function updateExposure(spot, scene) {
  let changed = false;
  for (const f of spot.finds) {
    if (f.taken) continue;
    const r = findSize(f) * 0.3;
    let dug = 0;
    for (const [ox, oy] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) dug += dugAt(scene, f.x + ox, f.y + oy);
    dug /= 5;
    const e = Math.min(1, Math.max(0, (dug - (f.depth - SHOW_MARGIN)) / 0.012));
    if (Math.abs(e - f.exposure) > 0.04 || (e === 1 && f.exposure !== 1)) { f.exposure = e; changed = true; }
  }
  return changed;
}

/** Draw the uncovered finds into the scene's finds layer. */
export function drawFinds(spot, scene) {
  const c = scene.itemsCanvas, ctx = c.getContext('2d');
  const k = c.width / scene.size.w;
  ctx.clearRect(0, 0, c.width, c.height);
  for (const f of spot.finds) {
    if (f.taken || f.exposure <= 0) continue;
    const s = findSize(f) * k;
    ctx.save();
    ctx.translate(f.x * k, (scene.size.h - f.y) * k);
    ctx.rotate(((f.x * 13 + f.y * 7) % 6.28) - 3.14);
    ctx.globalAlpha = Math.min(1, f.exposure * 1.4);
    drawIcon(ctx, f, s, { dirt: 0.55 * (1 - f.wash) + 0.35 * (1 - f.exposure) });
    ctx.restore();
  }
  scene.markItems();
}

/** Sparkles for finds that catch the light. */
export function sparkles(spot, now, revealUntil) {
  const out = [];
  for (const f of spot.finds) {
    if (f.taken) continue;
    const tier = ITEM_BY_ID[f.itemId].tier;
    const t = tierIndex(tier);
    const glow = TIER_BY_ID[tier].color;
    const rgb = [1, 3, 5].map((i) => parseInt(glow.slice(i, i + 2), 16) / 255);
    const felt = Math.max(0, 1 - (now - f.feltAt) / 0.8);
    const shown = f.exposure > 0.1 ? Math.min(1, f.exposure) * (0.25 + 0.25 * t) : 0;
    const revealed = now < revealUntil ? 0.6 : 0;
    const strength = Math.max(shown, revealed, felt * 0.5);
    if (strength > 0.02) out.push({ x: f.x, y: f.y, size: 10 + t * 3, strength, color: t >= 2 ? rgb : [1, 0.95, 0.85] });
  }
  return out.sort((a, b) => b.strength - a.strength);
}
