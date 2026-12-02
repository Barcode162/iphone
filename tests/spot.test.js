// Tests for a dig spot: where finds are buried, repairing broken saves,
// and keeping the pits you've dug (through a screen resize and in the save).
import test from 'node:test';
import assert from 'node:assert/strict';
import { newSpot, fitSpot, spotIsValid, canReach, digAt, dugAt, packDig, unpackDig } from '../app/game/spot.js';
import { CREEK, resampleDig } from '../app/game/scene.js';

// iPhone SE, 8, 14, Pro Max (landscape, points)
const SCREENS = [{ w: 568, h: 320 }, { w: 667, h: 375 }, { w: 844, h: 390 }, { w: 932, h: 430 }];

// a stand-in for scene.dig, sized like the real one
function digMap(size) {
  const w = Math.ceil(size.w / CREEK.digCell), h = Math.ceil(size.h / CREEK.digCell);
  return { dig: { w, h, data: new Float32Array(w * h), version: 0 } };
}

test('every find is buried where a hand can reach it, on every screen', () => {
  for (const size of SCREENS) {
    for (let seed = 1; seed <= 60; seed++) {
      const spot = newSpot(seed * 7919, 1, 1, size);
      for (const f of spot.finds) assert.ok(canReach(f.x, f.y, size), `seed ${seed} on ${size.w}x${size.h}: find at ${f.x.toFixed(0)},${f.y.toFixed(0)}`);
      assert.ok(spotIsValid(spot));
    }
  }
});

test('a spot saved before the screen had a size is spotted as broken', () => {
  const good = newSpot(42, 1, 1, { w: 844, h: 390 });
  const zero = { ...newSpot(42, 1, 1, { w: 0, h: 0 }), w: 0, h: 0 };
  const nulls = { ...good, finds: good.finds.map((f) => ({ ...f, x: null, y: null })) };
  assert.ok(spotIsValid(good));
  assert.equal(spotIsValid(zero), false);
  assert.equal(spotIsValid(nulls), false);
  assert.equal(spotIsValid(JSON.parse(JSON.stringify(nulls))), false);
  assert.equal(spotIsValid(null), false);
});

test('fitting a spot to a new screen keeps every find on screen and in reach', () => {
  const spot = newSpot(7, 3, 1, { w: 932, h: 430 });
  fitSpot(spot, { w: 568, h: 320 });
  for (const f of spot.finds) assert.ok(canReach(f.x, f.y, { w: 568, h: 320 }), `${f.x},${f.y}`);
  // a find out past your fingertips is brought in
  spot.finds[0].x = 10; spot.finds[0].y = 300;
  fitSpot(spot, { w: 568, h: 320 });
  assert.ok(canReach(spot.finds[0].x, spot.finds[0].y, { w: 568, h: 320 }));
});

test('pits survive being saved and loaded', () => {
  const size = { w: 844, h: 390 };
  const scene = digMap(size);
  for (let i = 0; i < 40; i++) digAt(scene, 300, 150, 28, 0.004);
  digAt(scene, 600, 250, 28, 0.02);
  const packed = JSON.parse(JSON.stringify(packDig(scene.dig, size)));
  assert.ok(packed.rle.length < 4000, `save is small: ${packed.rle.length} chars`);
  const loaded = digMap(size);
  assert.ok(unpackDig(packed, loaded.dig, size));
  for (const [x, y] of [[300, 150], [600, 250], [100, 100]]) {
    assert.ok(Math.abs(dugAt(loaded, x, y) - dugAt(scene, x, y)) <= CREEK.digMax / 255, `at ${x},${y}`);
  }
  assert.equal(unpackDig({ w: 2, h: 2, sw: 0, sh: 0, rle: '' }, loaded.dig, size), false);
  assert.equal(unpackDig({ w: 2, h: 2, sw: 8, sh: 8, rle: '***' }, loaded.dig, size), false);
});

test('when the screen changes size, a pit stays with the find in it', () => {
  const from = { w: 844, h: 390 }, to = { w: 844, h: 372 };
  const spot = newSpot(11, 1, 1, from);
  const f = spot.finds[0];
  const scene = digMap(from);
  for (let i = 0; i < 30; i++) digAt(scene, f.x, f.y, 28, 0.004);
  const deep = dugAt(scene, f.x, f.y);
  const after = digMap(to);
  resampleDig(scene.dig, after.dig, to.w / from.w, to.h / from.h);
  fitSpot(spot, to);
  assert.ok(Math.abs(dugAt(after, f.x, f.y) - deep) < deep * 0.1, `pit at the find: ${dugAt(after, f.x, f.y)} vs ${deep}`);
  // and through a saved copy taken at the old size
  const loaded = digMap(to);
  unpackDig(packDig(scene.dig, from), loaded.dig, to);
  assert.ok(Math.abs(dugAt(loaded, f.x, f.y) - deep) < deep * 0.1);
});
