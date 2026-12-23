'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {solve} = require('../src/solver');
const {create} = require('../src/agent');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const pct = value => (100 * value).toFixed(2).replace('-', '−') + '%';
const pp = value => (100 * value).toFixed(2) + ' pp';

test('documented returns and spread match the full benchmark', () => {
  const rows = read('results/benchmark.csv').trim().split(/\r?\n/).slice(1);
  const data = new Map(rows.map(line => {
    const [mode, seed, n, naive, agent, optimal] = line.split(',');
    return [[mode, seed, n].join(), [+naive, +agent, +optimal]];
  }));
  assert.equal(rows.length, 300);
  assert.equal(data.size, rows.length);
  const docs = read('README.md');
  for (const doubles of [false, true]) {
    const scores = [];
    const naive = solve(doubles, (_, total) => Number(total < 17)).ev;
    const optimal = solve(doubles).ev;
    for (let seed = 42; seed <= 51; seed++) {
      for (let n = 20000; n <= 300000; n += 20000) {
        const [base, score, best] = data.get([doubles, seed, n].join());
        assert.equal(base, naive);
        assert.equal(best, optimal);
        assert.ok(Number.isFinite(score) && score <= best + 1e-12);
        if (n === 300000) scores.push(score);
      }
    }
    const mean = scores.reduce((s, v) => s + v, 0) / scores.length;
    const sd = Math.sqrt(scores.reduce((s, v) => s + (v - mean) ** 2, 0) / (scores.length - 1));
    const label = doubles ? 'Hit, stand, double' : 'Hit, stand';
    const row = [label, pct(naive), pct(mean), pp(sd), pct(optimal), pp(optimal - mean)];
    assert.ok(docs.includes(row.join(' | ')));
  }
});

test('default demo reproduces the README example', () => {
  const agent = create(42, 300000, true);
  agent.trainTo(300000);
  const score = solve(true, agent.policy).ev;
  assert.ok(read('README.md').includes('**' + pct(score) + '**'));
});

test('every reachable state offers only legal actions', () => {
  for (const doubles of [false, true]) {
    const {states} = solve(doubles);
    assert.equal(states.size, doubles ? 490 : 260);
    for (const state of states.values()) {
      assert.equal(state.q.length, state.canDouble ? 3 : 2);
      assert.equal(state.ev, Math.max(...state.q));
      if (!doubles) assert.equal(state.canDouble, false);
    }
  }
});

test('all relative README links resolve', () => {
  for (const [, target] of read('README.md').matchAll(/\]\(([^)]+)\)/g)) {
    assert.ok(fs.existsSync(path.resolve(__dirname, '..', target)), target);
  }
});
