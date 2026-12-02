// Tests for the two-thumb hands: techniques, rhythm combos and reach.
// Thumbs are simulated on an exact 60 fps clock. Coordinates: points, y up.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHands } from '../app/game/hands.js';

function rig() {
  const ctl = createHands();
  ctl.layout(844, 390);
  let t = 0;
  const thumbs = {};
  const step = (frames = 1) => { for (let i = 0; i < frames; i++) { t += 1 / 60; ctl.update(1 / 60, t); } };
  const down = (id, x, y) => { thumbs[id] = [x, y]; ctl.pointerDown(id, x, y, t); };
  const move = (id, dx, dy, seconds) => {
    const n = Math.round(seconds * 60);
    for (let i = 0; i < n; i++) {
      thumbs[id] = [thumbs[id][0] + dx / n, thumbs[id][1] + dy / n];
      ctl.pointerMove(id, ...thumbs[id]);
      step();
    }
  };
  const events = () => ctl.state.events.splice(0);
  return { ctl, step, down, move, events, now: () => t };
}

test('a thumb on each half moves its own hand, following the thumb\'s movement', () => {
  const r = rig();
  const L0 = [...r.ctl.hands.left.pos], R0 = [...r.ctl.hands.right.pos];
  r.down(1, 200, 150);
  r.down(2, 640, 150);
  r.move(1, 40, 0, 0.2);
  r.step(20);
  assert.ok(Math.abs(r.ctl.hands.left.pos[0] - L0[0] - 40 * 1.6) < 2, 'left hand moved with gain');
  assert.ok(Math.abs(r.ctl.hands.right.pos[0] - R0[0]) < 0.5, 'right hand stayed put');
});

test('pulling a hand toward you is a scrape; across is a sweep', () => {
  const r = rig();
  r.down(1, 200, 200);
  r.move(1, 0, -60, 0.2);
  assert.ok(r.events().some((e) => e.type === 'technique' && e.kind === 'scrape'));
  r.move(1, 70, 0, 0.2);
  assert.ok(r.events().some((e) => e.type === 'technique' && e.kind === 'sweep'));
});

test('quick little strokes back and forth are a fan', () => {
  const r = rig();
  r.down(1, 200, 200);
  for (let i = 0; i < 4; i++) { r.move(1, 18, 0, 0.07); r.move(1, -18, 0, 0.07); }
  assert.ok(r.events().some((e) => e.kind === 'fan'));
});

test('alternating hands in a steady beat builds the combo; one hand alone does not', () => {
  const r = rig();
  r.down(1, 200, 220);
  r.down(2, 640, 220);
  for (let i = 0; i < 8; i++) {
    const id = i % 2 ? 2 : 1;
    r.move(id, 0, -50, 0.15);
    r.move(id, 0, 50, 0.12);
    r.step(8);
  }
  assert.ok(r.ctl.state.combo >= 4, `combo ${r.ctl.state.combo}`);
  assert.ok(r.ctl.state.comboMult > 1.3);
  r.step(120);                      // stop for two seconds: the combo is lost
  assert.equal(r.ctl.state.combo, 0);
  assert.equal(r.ctl.state.comboMult, 1);
  for (let i = 0; i < 6; i++) { r.move(1, 0, -50, 0.15); r.move(1, 0, 50, 0.12); r.step(8); }
  assert.equal(r.ctl.state.combo, 0, 'one hand alone never builds a combo');
});

test('both hands scraping together is a twin scrape', () => {
  const r = rig();
  r.down(1, 200, 220);
  r.down(2, 640, 220);
  for (let i = 0; i < 12; i++) { r.ctl.pointerMove(1, 200, 220 - i * 5); r.ctl.pointerMove(2, 640, 220 - i * 5); r.step(); }
  assert.ok(r.events().some((e) => e.kind === 'twin'));
});

test('hands stay on screen and within arm\'s reach', () => {
  const r = rig();
  r.down(1, 200, 200);
  r.move(1, -900, 900, 0.5);
  r.step(30);
  const hd = r.ctl.hands.left;
  assert.ok(hd.pos[0] >= 29 && hd.pos[1] <= 361);
  assert.ok(Math.hypot(hd.pos[0] - hd.shoulder[0], hd.pos[1] - hd.shoulder[1]) <= 205 + 255);
});

test('letting go of everything frees both hands for the next touch', () => {
  const r = rig();
  r.down('t1', 200, 200);
  r.down('t2', 640, 200);
  assert.deepEqual(r.ctl.held().sort(), ['t1', 't2']);
  r.ctl.releaseAll(r.now());
  assert.deepEqual(r.ctl.held(), []);
  assert.equal(r.ctl.hands.right.down, false);
  const R0 = r.ctl.hands.right.pos[0];
  r.down('t3', 640, 200);
  r.move('t3', 30, 0, 0.2);
  r.step(20);
  assert.ok(r.ctl.hands.right.pos[0] - R0 > 40, 'a new thumb moves the right hand');
});

test('digging power: only with a thumb down, more for scrapes and combos', () => {
  const r = rig();
  const hd = r.ctl.hands.left;
  assert.equal(r.ctl.digPower(hd, r.now()), 0);
  r.down(1, 200, 220);
  r.move(1, 0, -40, 0.1);
  const scrape = r.ctl.digPower(hd, r.now());
  assert.ok(scrape > 0.5, `scrape power ${scrape}`);
});
