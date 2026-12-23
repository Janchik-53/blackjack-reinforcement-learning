'use strict';
const fs = require('node:fs');
const data = fs.readFileSync(__dirname+'/../results/benchmark.csv','utf8').trim().split('\n').slice(1)
  .map(line => line.split(','));
const series = ['false','true'].map(flag => {
  const runs = data.filter(row => row[0] === flag);
  return [...new Set(runs.map(row => +row[2]))].map(n => {
    const scores = runs.filter(row => +row[2] === n).map(row => +row[4]);
    return [n, scores.reduce((a,b) => a+b,0)/scores.length];
  });
});
const low = Math.floor(Math.min(...series.flat().map(p=>p[1]))*100);
const x = n => 90 + (n-20000)/280000*810;
const y = v => 285 - (100*v-low)/(-4-low)*180;
let svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 350" font-family="Arial,sans-serif" fill="#d2dfde" font-size="15">
<rect width="960" height="350" rx="18" fill="#122c30"/>
<text x="34" y="46" font-size="26" fill="white" font-weight="bold">Expected return per hand</text>
<text x="35" y="74">Mean of 10 training runs · exact policy evaluation</text>
<text x="555" y="46" fill="#65e8c1">●  Hit / Stand</text>
<text x="715" y="46" fill="#ffc277">●  Hit / Stand / Double</text>`;
for(let i=low;i<=-4;i++){
  const h=y(i/100);
  svg+=`<path d="M90 ${h} H900" stroke="#375459"/><text x="32" y="${h+5}">${i}%</text>`;
}
for(const n of [20000,60000,100000,140000,180000,220000,260000,300000])
  svg+=`<text x="${x(n)}" y="316" text-anchor="middle">${n/1000}k</text>`;
series.forEach((s,i)=>{
  const color=['#65e8c1','#ffc277'][i];
  svg+=`<polyline points="${s.map(([n,v])=>x(n)+','+y(v)).join(' ')}" fill="none" stroke="${color}" stroke-width="3"/>`;
  for(const [n,v] of s) svg+=`<circle cx="${x(n)}" cy="${y(v)}" r="4" fill="${color}"/>`;
});
fs.writeFileSync(__dirname+'/../results/learning.svg',svg+'</svg>\n');
