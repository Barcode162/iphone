// Tests for the parts of the game that must be fair and correct: the catalogue,
// the odds, prices, gear and saving. Run with: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { ITEMS, TIERS, USES, ITEM_BY_ID } from '../app/game/items.js';
import { makeRng, rollFind, tierChances, itemChance, rollVariant } from '../app/game/loot.js';
import { GLOVES, BAGS, buyGlove, buyBag, sell, currentLuck, bagFull } from '../app/game/economy.js';
import { newGame, loadGame, saveGame, recordFind, exportSave, importSave, SAVE_KEY } from '../app/game/save.js';

test('catalogue has exactly 100 items in the planned tiers', () => {
  assert.equal(ITEMS.length, 100);
  const count = (t) => ITEMS.filter((i) => i.tier === t).length;
  assert.deepEqual(
    TIERS.map((t) => [t.id, count(t.id)]),
    [['common', 40], ['uncommon', 25], ['rare', 17], ['epic', 9], ['legendary', 4], ['mythic', 4], ['event', 1]],
  );
});

test('every item is complete and ids are unique', () => {
  assert.equal(new Set(ITEMS.map((i) => i.id)).size, ITEMS.length);
  for (const i of ITEMS) {
    assert.ok(i.name && i.shape && i.desc, `${i.id} needs a name, shape and description`);
    assert.ok(i.color || i.colors, `${i.id} needs a colour`);
    if (!i.eventOnly) assert.ok(i.value > 0, `${i.id} needs a value`);
    if (i.use) assert.ok(USES[i.use], `${i.id} has an unknown use ${i.use}`);
    for (const v of [...(i.colors ?? []), ...(i.brands ?? [])]) assert.ok(v.weight > 0 && v.mult > 0, `${i.id} variant ${v.name}`);
  }
});

test('items are worth more in rarer tiers', () => {
  const avg = (t) => { const xs = ITEMS.filter((i) => i.tier === t); return xs.reduce((s, i) => s + i.value, 0) / xs.length; };
  const order = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'];
  for (let k = 1; k < order.length; k++) assert.ok(avg(order[k]) > avg(order[k - 1]) * 2, `${order[k]} vs ${order[k - 1]}`);
});

test('tier odds: mythic is extremely rare, luck helps, event never drops', () => {
  const base = tierChances(1);
  assert.ok(Math.abs(Object.values(base).reduce((a, b) => a + b, 0) - 1) < 1e-9);
  assert.ok(base.common > 0.6 && base.common < 0.64);
  assert.ok(base.mythic > 1 / 400000 && base.mythic < 1 / 150000, `mythic ${base.mythic}`);
  assert.equal(base.event, 0);
  const lucky = tierChances(GLOVES.at(-1).luck);
  for (const t of ['uncommon', 'rare', 'epic', 'legendary', 'mythic']) assert.ok(lucky[t] > base[t], t);
  assert.ok(lucky.mythic < 1 / 10000, 'mythic stays extremely rare even with the best gloves');
  assert.ok(itemChance('first_coin', 1) < 1 / 500000);
  assert.equal(itemChance('event_relic', 99), 0);
});

test('rolling 200k finds matches the odds and never gives the event item', () => {
  const rng = makeRng(42);
  const tally = {};
  for (let i = 0; i < 200000; i++) {
    const f = rollFind(rng, 1);
    const t = ITEM_BY_ID[f.itemId].tier;
    tally[t] = (tally[t] ?? 0) + 1;
    assert.ok(f.value >= 1);
  }
  const chance = tierChances(1);
  for (const t of ['common', 'uncommon', 'rare', 'epic']) {
    const seen = tally[t] / 200000;
    assert.ok(Math.abs(seen - chance[t]) < chance[t] * 0.06 + 0.001, `${t}: saw ${seen}, expected ${chance[t]}`);
  }
  assert.equal(tally.event ?? 0, 0);
});

test('variants: value includes colour, brand and condition; rolls are repeatable', () => {
  const watch = ITEM_BY_ID.pocket_watch;
  const a = rollVariant(makeRng(7), watch, 1), b = rollVariant(makeRng(7), watch, 1);
  assert.deepEqual(a, b);
  const color = watch.colors.find((c) => c.name === a.color);
  const brand = watch.brands.find((c) => c.name === a.brand);
  const cond = { worn: 0.6, good: 1, pristine: 2.2 }[a.condition];
  assert.equal(a.value, Math.round(watch.value * color.mult * brand.mult * cond));
});

test('gear: buying needs coins, upgrades in order, and bags limit what you carry', () => {
  const s = newGame();
  assert.equal(buyGlove(s), false);
  s.coins = GLOVES[1].price + BAGS[1].price;
  assert.equal(buyGlove(s), true);
  assert.equal(s.gloves, 1);
  assert.equal(buyBag(s), true);
  assert.equal(s.coins, 0);
  assert.equal(currentLuck(s, 0), GLOVES[1].luck);
  s.effects.push({ kind: 'luck', amount: 0.5, until: 100 });
  assert.equal(currentLuck(s, 50), GLOVES[1].luck * 1.5);
  assert.equal(currentLuck(s, 150), GLOVES[1].luck);
  for (let i = 0; i < BAGS[1].slots; i++) recordFind(s, rollFind(makeRng(i), 1), 0);
  assert.ok(bagFull(s));
});

test('selling pays the find values and records stats', () => {
  const s = newGame();
  const f1 = recordFind(s, { itemId: 'gold_coin', value: 900, color: null, brand: null, condition: 'good' }, 0);
  const f2 = recordFind(s, { itemId: 'penny', value: 3, color: 'Copper', brand: null, condition: 'worn' }, 0);
  assert.equal(sell(s, [f1.uid, f2.uid]), 903);
  assert.equal(s.coins, 903);
  assert.equal(s.inventory.length, 0);
  assert.equal(s.stats.itemsSold, 2);
  assert.equal(s.collection.gold_coin.count, 1, 'selling keeps the collection');
});

test('collection book tracks new items and new variants', () => {
  const s = newGame();
  const a = recordFind(s, { itemId: 'marble', value: 4, color: 'Milky', brand: null, condition: 'good' }, 0);
  const b = recordFind(s, { itemId: 'marble', value: 4, color: 'Milky', brand: null, condition: 'worn' }, 0);
  const c = recordFind(s, { itemId: 'marble', value: 20, color: 'Onionskin', brand: null, condition: 'good' }, 0);
  assert.deepEqual([a.isNew, b.isNew, c.isNew], [true, false, false]);
  assert.deepEqual([a.isNewVariant, b.isNewVariant, c.isNewVariant], [true, false, true]);
  assert.equal(s.stats.rarest.value, 20);
});

test('saves round-trip, survive corruption, and fill in missing fields', () => {
  const store = new Map();
  const storage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  const s = newGame();
  s.coins = 1234;
  recordFind(s, { itemId: 'ruby', value: 1400, color: null, brand: null, condition: 'pristine' }, 5);
  assert.ok(saveGame(storage, s));
  assert.deepEqual(loadGame(storage), s);
  store.set(SAVE_KEY, '{not json');
  assert.deepEqual(loadGame(storage), newGame());
  store.set(SAVE_KEY, JSON.stringify({ version: 1, coins: 5 }));
  const partial = loadGame(storage);
  assert.equal(partial.coins, 5);
  assert.ok(partial.stats.byTier.mythic === 0 && Array.isArray(partial.inventory));
  assert.deepEqual(importSave(exportSave(s)), s);
});
