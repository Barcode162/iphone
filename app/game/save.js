/* =====================================================================
   SAVE: progress is kept on the phone (localStorage).

   The save has a version number. If the shape of the save ever changes,
   add a step to MIGRATIONS so older saves are upgraded instead of lost.
   ===================================================================== */
import { TIER_ORDER, ITEM_BY_ID } from './items.js';
import { variantKey } from './loot.js';

export const SAVE_KEY = 'mudlark.save';
export const SAVE_VERSION = 1;

export function newGame() {
  return {
    version: SAVE_VERSION,
    coins: 0,
    gloves: 0,
    bag: 0,
    nextUid: 1,
    inventory: [],      // finds you're carrying: { uid, itemId, color, hex, brand, condition, value, at }
    collection: {},     // itemId -> { count, firstAt, variants: { key: count }, best: value }
    effects: [],        // active boosts: { kind, amount, until }
    spot: null,         // the spot you're digging: { seed, number, finds: [...] }
    stats: {
      finds: 0,
      byTier: Object.fromEntries(TIER_ORDER.map((t) => [t, 0])),
      coinsEarned: 0,
      itemsSold: 0,
      spots: 0,
      digSeconds: 0,
      bestCombo: 0,
      rarest: null,     // the most valuable find ever: { itemId, value, color, brand, condition }
    },
    settings: { sound: true, tutorial: 0 },
  };
}

// version n -> n+1 upgrade steps. Example for later:
// const MIGRATIONS = { 1: (s) => { s.newThing = 0; return s; } };
const MIGRATIONS = {};

/** Fill in anything missing (so a save from an older build still works). */
function fillDefaults(saved) {
  const fresh = newGame();
  const out = { ...fresh, ...saved };
  out.stats = { ...fresh.stats, ...(saved.stats || {}) };
  out.stats.byTier = { ...fresh.stats.byTier, ...((saved.stats || {}).byTier || {}) };
  out.settings = { ...fresh.settings, ...(saved.settings || {}) };
  out.inventory = (saved.inventory || []).filter((f) => ITEM_BY_ID[f.itemId]);
  out.collection = saved.collection || {};
  out.effects = saved.effects || [];
  return out;
}

export function loadGame(storage) {
  try {
    const raw = storage?.getItem(SAVE_KEY);
    if (!raw) return newGame();
    let s = JSON.parse(raw);
    if (!s || typeof s !== 'object') return newGame();
    while ((s.version ?? 1) < SAVE_VERSION) {
      const step = MIGRATIONS[s.version ?? 1];
      if (!step) break;
      s = step(s);
      s.version = (s.version ?? 1) + 1;
    }
    return fillDefaults(s);
  } catch (e) {
    return newGame();
  }
}

export function saveGame(storage, state) {
  try {
    storage?.setItem(SAVE_KEY, JSON.stringify(state));
    return true;
  } catch (e) {
    return false;
  }
}

/** A copy-paste backup code for the save, and a way to load it back. */
export const exportSave = (state) => btoa(unescape(encodeURIComponent(JSON.stringify(state))));
export function importSave(code) {
  const s = JSON.parse(decodeURIComponent(escape(atob(code.trim()))));
  return fillDefaults(s);
}

/** Record a new find: into the bag, the collection book and the stats. Returns { isNew, isNewVariant }. */
export function recordFind(state, find, now) {
  const uid = state.nextUid++;
  state.inventory.push({ uid, ...find, at: now });
  const entry = state.collection[find.itemId] ?? { count: 0, firstAt: now, variants: {}, best: 0 };
  const isNew = entry.count === 0;
  const key = variantKey(find);
  const isNewVariant = !entry.variants[key];
  entry.count += 1;
  entry.variants[key] = (entry.variants[key] ?? 0) + 1;
  entry.best = Math.max(entry.best, find.value);
  state.collection[find.itemId] = entry;
  const tier = ITEM_BY_ID[find.itemId].tier;
  state.stats.finds += 1;
  state.stats.byTier[tier] = (state.stats.byTier[tier] ?? 0) + 1;
  if (!state.stats.rarest || find.value > state.stats.rarest.value) {
    state.stats.rarest = { itemId: find.itemId, value: find.value, color: find.color, brand: find.brand, condition: find.condition };
  }
  return { uid, isNew, isNewVariant };
}
