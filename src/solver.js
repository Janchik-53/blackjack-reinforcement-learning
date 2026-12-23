'use strict';

const Solver = (g => {
  const mean = f => g.ranks.reduce((s, card) => s + f(card), 0) / 13;
  const dealerCache = new Map();

  // Integrate over every dealer continuation, including soft 17.
  function stand(player, low, ace) {
    const total = g.value(low, ace);
    if (total > 21) return 1;
    if (total >= 17) return Math.sign(player - total);
    const id = (player * 32 + low) * 2 + Number(ace);
    if (!dealerCache.has(id)) {
      dealerCache.set(id, mean(c => stand(player, low + c, ace || c === 1)));
    }
    return dealerCache.get(id);
  }

  // With no policy supplied, solve Bellman's optimality equation. Otherwise
  // follow the given action even when another action has higher EV.
  function solve(doubles, policy) {
    const states = new Map();
    function visit(low, ace, up, canDouble) {
      const total = g.value(low, ace);
      if (total > 21) return -1;
      const stop = stand(total, up, up === 1);
      if (total === 21) return stop;
      const soft = total !== low;
      const id = g.key(total, soft, up, canDouble);
      if (states.has(id)) return states.get(id).ev;
      const hit = mean(c => visit(low + c, ace || c === 1, up, false));
      const q = [stop, hit];
      if (canDouble) q.push(2 * mean(c => {
        const after = g.value(low + c, ace || c === 1);
        return after > 21 ? -1 : stand(after, up, up === 1);
      }));
      const action = policy ? policy(id, total) : q.indexOf(Math.max(...q));
      if (q[action] === undefined) throw new RangeError('Illegal policy');
      states.set(id, {id, total, soft, up, canDouble, q, action, ev: q[action]});
      return q[action];
    }
    const ev = mean(a => mean(b => mean(up =>
      g.value(a + b, a === 1 || b === 1) === 21
        ? 1.5 * stand(21, up, up === 1)
        : visit(a + b, a === 1 || b === 1, up, doubles))));
    return {ev, states};
  }
  return { solve };
})(typeof module === 'undefined' ? Game : require('./game.js'));
if (typeof module !== 'undefined') module.exports = Solver;
