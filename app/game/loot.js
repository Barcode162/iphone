/* =====================================================================
   LOOT: what you find, and how lucky you are.

   A find is rolled in four steps:
   1. tier (common .. mythic), weighted, with luck boosting rarer tiers
   2. which item in that tier
   3. its colour and brand (luck nudges toward the rarer ones)
   4. its condition (worn, good, pristine)
   Its value = item value x colour x brand x condition.
   ===================================================================== */
import { TIERS, CONDITIONS, ITEMS } from './items.js';

/** A small, fast, seedable random number generator (mulberry32). Returns 0..1. */
export function makeRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickWeighted(rng, list, weightOf) {
  let total = 0;
  for (const x of list) total += weightOf(x);
  let r = rng() * total;
  for (const x of list) {
    r -= weightOf(x);
    if (r < 0) return x;
  }
  return list[list.length - 1];
}

const tierWeight = (t, luck) => t.weight * Math.pow(luck, t.luckPower);

/** The chance of each tier for one find, at a given luck. */
export function tierChances(luck = 1) {
  const total = TIERS.reduce((s, t) => s + tierWeight(t, luck), 0);
  return Object.fromEntries(TIERS.map((t) => [t.id, tierWeight(t, luck) / total]));
}

/** The chance of one specific item per find, at a given luck. */
export function itemChance(itemId, luck = 1) {
  const item = ITEMS.find((i) => i.id === itemId);
  if (!item || item.eventOnly) return 0;
  const inTier = ITEMS.filter((i) => i.tier === item.tier && !i.eventOnly);
  const w = inTier.reduce((s, i) => s + (i.w ?? 1), 0);
  return tierChances(luck)[item.tier] * (item.w ?? 1) / w;
}

// Luck tilts variant odds toward the rarer (more valuable) ones.
const variantWeight = (v, luck) => v.weight * Math.pow(v.mult ?? 1, Math.log(luck) * 0.8);

/** Roll the details (colour, brand, condition, value) for a given item. */
export function rollVariant(rng, item, luck = 1) {
  const color = item.colors ? pickWeighted(rng, item.colors, (v) => variantWeight(v, luck)) : null;
  const brand = item.brands ? pickWeighted(rng, item.brands, (v) => variantWeight(v, luck)) : null;
  const condition = pickWeighted(rng, CONDITIONS, (c) => c.weight * Math.pow(luck, c.luckPower));
  const value = Math.max(1, Math.round(item.value * (color?.mult ?? 1) * (brand?.mult ?? 1) * condition.mult));
  return {
    itemId: item.id,
    color: color?.name ?? null,
    hex: color?.hex ?? item.color ?? '#999999',
    brand: brand?.name ?? null,
    condition: condition.id,
    value,
  };
}

/** Roll one find. Event items never drop from digging. */
export function rollFind(rng, luck = 1) {
  const tier = pickWeighted(rng, TIERS.filter((t) => t.weight > 0), (t) => tierWeight(t, luck));
  const pool = ITEMS.filter((i) => i.tier === tier.id && !i.eventOnly);
  const item = pickWeighted(rng, pool, (i) => i.w ?? 1);
  return rollVariant(rng, item, luck);
}

/** A key for a find's look, used to count variants in the collection book. */
export const variantKey = (find) => [find.color ?? '', find.brand ?? ''].join('|');
