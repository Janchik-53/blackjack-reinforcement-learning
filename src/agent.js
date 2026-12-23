'use strict';

const Agent = (g => {
  const methods = ['mc', 'shared', 'sarsa', 'qlearning'];
  const schedules = {
    linear: t => 0.20 - 0.18 * t,
    exponential: t => 0.2 * 0.1 ** t,
    low: () => 0.05,
    high: () => 0.10
  };

  function create(seed, budget, doubles, method = 'mc', schedule = 'linear') {
    if (!methods.includes(method) || !Object.hasOwn(schedules, schedule) ||
        !Number.isSafeInteger(budget) || budget < 1) throw new RangeError('Invalid configuration');
    const rng = g.random(seed);
    const draw = () => g.ranks[Math.floor(rng() * 13)];
    const q = new Float64Array(g.size * 3);
    const visits = new Uint32Array(q.length);
    const path = [];
    let episodes = 0, epsilon;

    // Bit zero encodes eligibility. Only double needs its own initial-hand slot.
    function index(id, action) {
      const key = method === 'shared' && action !== g.DOUBLE ? id & ~1 : id;
      return key * 3 + action;
    }
    function policy(id) {
      let best = q[index(id, g.HIT)] > q[index(id, g.STAND)] ? g.HIT : g.STAND;
      if ((id & 1) && q[index(id, g.DOUBLE)] > q[index(id, best)]) best = g.DOUBLE;
      return best;
    }
    function choose(id, canDouble) {
      const action = rng() < epsilon ? Math.floor(rng() * (canDouble ? 3 : 2)) : policy(id);
      path.push(id * 3 + action);
      return action;
    }
    function trainTo(target) {
      if (!Number.isInteger(target) || target < episodes || target > budget)
        throw new RangeError('Invalid checkpoint');
      while (episodes < target) {
        epsilon = schedules[schedule](episodes / Math.max(1, budget - 1));
        path.length = 0;
        const reward = g.play(draw, choose, doubles);
        // Low totals strictly increase. Forward TD updates see untouched successor values.
        for (let i = 0; i < path.length; i++) {
          const raw = path[i];
          const k = index(Math.floor(raw / 3), raw % 3);
          let targetValue = reward;
          const td = method === 'sarsa' || method === 'qlearning';
          if (td && i + 1 < path.length) {
            const next = path[i + 1], id = Math.floor(next / 3);
            targetValue = q[method === 'sarsa' ? next : index(id, policy(id))];
          }
          const n = ++visits[k];
          const alpha = td ? n ** -0.7 : 1 / n;
          q[k] += td ? alpha * (targetValue - q[k]) : (targetValue - q[k]) / n;
        }
        episodes++;
      }
    }
    return { trainTo, policy, visits, q, index };
  }
  return { create, methods };
})(typeof module === 'undefined' ? Game : require('./game.js'));
if (typeof module !== 'undefined') module.exports = Agent;
