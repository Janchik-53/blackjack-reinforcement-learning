'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {play, value, key, random, ranks, HIT, STAND, DOUBLE} = require('../src/game');
const {solve} = require('../src/solver');
const {create} = require('../src/agent');

function round(cards, actions, doubles = true) {
  return play(() => {
    assert.ok(cards.length, 'Unexpected draw');
    return cards.shift();
  }, () => actions.shift(), doubles);
}

test('multiple aces and ace demotion', () => {
  assert.equal(value(11, true), 21);
  assert.equal(value(12, true), 12);
  assert.equal(round([1,1,10,10,9,10], [HIT,HIT]), 1);
});
test('dealer stands on soft 17 and ties push', () => {
  assert.equal(round([10,7,1,6], [STAND]), 0);
});
test('only winning initial 21 pays 3:2, regardless of double rules', () => {
  assert.equal(round([1,10,10,8], []), 1.5);
  assert.equal(round([10,1,6,10,10], [], false), 1.5);
  assert.equal(round([1,10,10,1], []), 0);
  assert.equal(round([5,6,10,10,8], [HIT]), 1);
  assert.equal(round([5,6,10,10,8], [DOUBLE]), 2);
  assert.equal(round([1,10,6,5,10], []), 0);
});
test('double forces exactly one draw and changes both reward signs', () => {
  assert.equal(round([5,6,10,9,8], [DOUBLE]), 2);
  assert.equal(round([6,6,10,10], [DOUBLE]), -2);
  assert.equal(round([5,6,10,2,7], [DOUBLE]), -2);
  assert.equal(round([5,6,10,6,7], [DOUBLE]), 0);
});
test('illegal doubles are rejected', () => {
  assert.throws(() => round([2,4,8,5], [HIT,DOUBLE]), RangeError);
  assert.throws(() => round([5,6,10], [DOUBLE], false), RangeError);
});
test('state distinguishes availability of double', () => {
  assert.notEqual(key(11,false,6,true), key(11,false,6,false));
});
test('known EVs and replay of the optimal policy', () => {
  const optimal = solve(false);
  assert.ok(Math.abs(optimal.ev + 0.025729182789319845) < 1e-12);
  assert.ok(Math.abs(solve(false, (_,t) => +(t<17)).ev + 0.05846773741067946) < 1e-12);
  const extended = solve(true);
  assert.ok(Math.abs(extended.ev + 0.01319795435278143) < 1e-12);
  assert.equal(extended.states.get(key(11,false,6,true)).action, DOUBLE);
  assert.equal(solve(true, id => extended.states.get(id).action).ev, extended.ev);
});
test('simulated optimal play agrees with exact evaluation in both modes', () => {
  for (const doubles of [false,true]) {
    const rng = random(171);
    const draw = () => ranks[Math.floor(rng()*13)];
    const ref = solve(doubles);
    const choose = id => ref.states.get(id).action;
    let sum = 0;
    for (let i=0; i<200_000; i++) sum += play(draw,choose,doubles);
    assert.ok(Math.abs(sum/200_000 - ref.ev) < 0.009);
  }
});
test('checkpointing and evaluation do not change training', () => {
  const a = create(42,300000,true), b = create(42,300000,true);
  a.trainTo(10000);
  solve(true,a.policy);
  a.trainTo(300000);
  b.trainTo(300000);
  assert.deepEqual(a.q,b.q);
  assert.deepEqual(a.visits,b.visits);
  const ev = solve(true,a.policy).ev;
  assert.ok(ev > solve(true,(_,t) => +(t<17)).ev && ev <= solve(true).ev);
});
