'use strict';

const $ = id => document.getElementById(id);
const pct = n => (n * 100).toFixed(2) + '%';
const names = ['Stand', 'Hit', 'Double'];
let model, optimal, naive, points, config, selected = 11, up = 6;

function plot() {
  const w = $('plot').clientWidth, h = 185;
  const min = Math.floor(Math.min(naive, ...points.map(p => p.ev)) * 100) / 100;
  const max = Math.ceil(optimal.ev * 100) / 100;
  const x = n => 47 + (w - 69) * n / config.budget;
  const y = v => 12 + (h - 44) * (max - v) / (max - min);
  let svg = '';
  for (let i=0; i<=4; i++) {
    const v = min + i*(max-min)/4;
    const n = config.budget*i/4;
    svg += `<path d="M47 ${y(v)} H${w-22}" stroke="#335055"/>
      <text x="0" y="${y(v)+4}">${(100*v).toFixed(1)}%</text>
      <text x="${x(n)}" y="179" text-anchor="middle">${n ? n/1000+'k' : 0}</text>`;
  }
  for (const [v,color] of [[optimal.ev,'#ffc277'],[naive,'#d2dfde']])
    svg += `<path d="M47 ${y(v)} H${w-22}" stroke="${color}" stroke-width="1.5" stroke-dasharray="6 5"/>`;
  svg += `<polyline fill="none" stroke="#65e8c1" stroke-width="3" points="${points.map(p => x(p.n)+','+y(p.ev)).join(' ')}"/>`;
  for (const p of points)
    svg += `<circle cx="${x(p.n)}" cy="${y(p.ev)}" r="3" fill="#65e8c1"><title>${p.n} episodes · ${pct(p.ev)}</title></circle>`;
  $('plot').innerHTML = '<g font-size="11" fill="#b6c8c8">'+svg+'</g>';
}

function map() {
  const [kind, stage] = $('hand').value.split(' ');
  const soft = kind === 'Soft', canDouble = stage === 'initial';
  const states = [...optimal.states.values()].filter(s => s.soft === soft && s.canDouble === canDouble);
  const totals = [...new Set(states.map(s => s.total))].sort((a,b) => b-a);
  if (!totals.includes(selected)) selected = totals[Math.floor(totals.length/2)];
  const matrix = $('matrix');
  matrix.innerHTML = ['You',2,3,4,5,6,7,8,9,10,'A'].map(v => '<span>'+v+'</span>').join('');
  for (const total of totals) {
    const label = document.createElement('span');
    label.textContent = total;
    matrix.append(label);
    for (const card of [2,3,4,5,6,7,8,9,10,1]) {
      const row = optimal.states.get(Game.key(total,soft,card,canDouble));
      const agent = model.policy(row.id);
      const action = $('view').selectedIndex ? row.action : agent;
      const button = document.createElement('button');
      button.className = 'a'+action+(agent !== row.action ? ' diff' : '');
      button.textContent = names[action][0];
      button.title = kind+' '+total+' vs '+(card===1?'A':card)+' · '+names[action];
      button.setAttribute('aria-label', button.title);
      button.onclick = () => {
        selected = total;
        up = card;
        matrix.querySelector('.selected')?.classList.remove('selected');
        button.classList.add('selected');
        detail(row,kind);
      };
      matrix.append(button);
      if (total === selected && up === card) button.click();
    }
  }
}

function detail(row, kind) {
  const agent = model.policy(row.id);
  $('detail').innerHTML = `Decision breakdown
    <h3>${kind} ${selected} vs ${up === 1 ? 'A' : up}</h3>
    <div class="row">Learned <b>${names[agent]}</b></div>
    <div class="row">Optimal <b>${names[row.action]}</b></div>
    <table><thead><tr><th>Move</th><th>Visits</th><th>Learned Q</th><th>Exact Q</th></tr></thead>
    <tbody>${row.q.map((q,i) => {
      const k = model.index(row.id,i);
      return `<tr><td>${names[i]}</td><td>${model.visits[k]}</td><td>${model.visits[k] ? model.q[k].toFixed(3) : '—'}</td><td>${q.toFixed(3)}</td></tr>`;
    }).join('')}</tbody></table>
    <p>Cost of this decision with optimal follow-up: <b>${(row.ev-row.q[agent]).toFixed(3)} units</b></p>`;
}

async function run() {
  const doubles = $('rules').value === 'yes';
  const method = $('methodChoice').value;
  $('methodLabel').textContent = $('methodChoice').selectedOptions[0].text;
  config = {method, doubles, seed: +$('seed').value, budget: +$('budget').value};
  document.querySelectorAll('button,select,input').forEach(el => el.disabled = true);
  $('pending').hidden = true;
  $('doubleLegend').hidden = !doubles;
  optimal = Solver.solve(doubles);
  naive = Solver.solve(doubles, (_, t) => +(t < 17)).ev;
  model = Agent.create(config.seed, config.budget, doubles, method);
  $('opt').textContent = pct(optimal.ev);
  $('base').textContent = pct(naive);
  $('hand').innerHTML = (doubles ? ['Hard initial','Soft initial','Hard after hit','Soft after hit'] : ['Hard','Soft'])
    .map(v => '<option>'+v+'</option>').join('');
  points = [];
  for (let i=1; i<=15; i++) {
    const n = Math.round(i * config.budget / 15);
    model.trainTo(n);
    const ev = Solver.solve(doubles, model.policy).ev;
    points.push({n,ev});
    $('mc').textContent = pct(ev);
    $('gap').textContent = ((optimal.ev-ev)*100).toFixed(2)+' pp';
    $('status').textContent = n.toLocaleString('en-US')+' episodes · seed '+config.seed+(doubles ? ' · double on' : ' · double off');
    plot();
    await new Promise(resolve => setTimeout(resolve, 12));
  }
  map();
  document.querySelectorAll('button,select,input').forEach(el => el.disabled = false);
}

$('settings').oninput = () => {
  const changed = config.method !== $('methodChoice').value || config.doubles !== ($('rules').value === 'yes') ||
    config.budget !== +$('budget').value || config.seed !== +$('seed').value || !$('seed').validity.valid;
  $('pending').hidden = !changed;
  $('download').disabled = changed;
};
$('settings').onsubmit = e => { e.preventDefault(); run(); };
$('hand').onchange = $('view').onchange = map;
$('download').onclick = () => {
  const rows = ['method,double,seed,episodes,naive_ev,agent_ev,optimal_ev', ...points.map(p =>
    [config.method,config.doubles,config.seed,p.n,naive,p.ev,optimal.ev].join(','))];
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([rows.join('\n')+'\n'], {type:'text/csv'}));
  a.download = 'blackjack-'+config.method+'-'+(config.doubles ? 'double-' : 'basic-')+config.budget+'-'+config.seed+'.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href),1000);
};
window.addEventListener('resize',plot);
run();
