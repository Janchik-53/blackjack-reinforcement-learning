'use strict';
const fs = require('node:fs');
const {create, methods} = require('../src/agent');
const {solve} = require('../src/solver');
const states = [...solve(true).states.values()].sort((a,b) => a.id-b.id);
const curves = ['method,schedule,seed,episodes,ev'];
const policies = ['method,seed,id,action,visits,unseen'];
function run(method, schedule, seed, budget) {
  const agent = create(seed, budget, true, method, schedule);
  for (let n = 20000; n <= budget; n += 20000) {
    agent.trainTo(n);
    curves.push([method,schedule,seed,n,solve(true,agent.policy).ev].join(','));
  }
  if (seed < 52) return;
  for (const {id,q} of states) {
    const counts = q.map((_,a) => agent.visits[agent.index(id,a)]);
    policies.push([method,seed,id,agent.policy(id),counts.reduce((a,b)=>a+b),counts.filter(n=>!n).length].join(','));
  }
}
for (const schedule of ['linear','exponential','low','high'])
  for (let seed=42; seed<=51; seed++) run('shared',schedule,seed,100000);
for (const method of methods) {
  for (let seed=52; seed<=151; seed++) run(method,'linear',seed,300000);
  console.log(method);
}
fs.writeFileSync('results/study.csv', curves.join('\n')+'\n');
fs.writeFileSync('results/policies.csv', policies.join('\n')+'\n');
