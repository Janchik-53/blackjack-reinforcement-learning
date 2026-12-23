'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {create, methods} = require('../src/agent');
const {solve} = require('../src/solver');
const {key, HIT, STAND, DOUBLE} = require('../src/game');

test('only shared MC pools hit and stand across stages', () => {
  const a = key(11,false,6,true), b = key(11,false,6,false);
  for (const method of methods) {
    const {index} = create(42,100,true,method);
    for (const move of [HIT, STAND])
      assert.equal(index(a,move) === index(b,move), method === 'shared');
    assert.notEqual(index(a,DOUBLE),index(b,DOUBLE));
  }
});

test('each method reproduces the first study seed across checkpoints', () => {
  const csv = require('node:fs').readFileSync('results/study.csv','utf8').split(/\r?\n/);
  for (const method of methods) {
    const agent = create(52,300000,true,method);
    const rows = csv.filter(r => r.startsWith(method + ',linear,52,'));
    assert.equal(rows.length,15);
    for (const row of rows) {
      const [, , , n, ev] = row.split(',');
      agent.trainTo(+n);
      assert.ok(Math.abs(solve(true,agent.policy).ev - Number(ev)) < 1e-12);
    }
    const basic = create(52,10000,false,method);
    basic.trainTo(10000);
    assert.ok(Number.isFinite(solve(false,basic.policy).ev));
  }
});
