'use strict';
const fs = require('node:fs');
const {solve} = require('../src/solver');
const {create} = require('../src/agent');

const budget = 300_000;
const seeds = Array.from({length: 10}, (_, i) => 42 + i);
const rows = ['double,seed,episodes,naive_ev,mc_ev,optimal_ev'];
for (const doubles of [false, true]) {
  const optimum = solve(doubles).ev;
  const naive = solve(doubles, (_, t) => Number(t < 17)).ev;
  const scores = [];
  for (const seed of seeds) {
    const agent = create(seed, budget, doubles);
    for (let n = 20_000; n <= budget; n += 20_000) {
      agent.trainTo(n);
      const score = solve(doubles, agent.policy).ev;
      rows.push([doubles, seed, n, naive, score, optimum].join(','));
      if (n === budget) scores.push(score);
    }
  }
  const avg = scores.reduce((s,v) => s + v, 0) / scores.length;
  const sd = Math.sqrt(scores.reduce((s,v) => s + (v-avg)**2, 0) / (scores.length-1));
  console.table({doubles, naive, mean: avg, sampleSD: sd, optimum, gap: optimum-avg});
}
fs.writeFileSync(__dirname + '/../results/benchmark.csv', rows.join('\n') + '\n');
