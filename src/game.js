'use strict';

// A hand stores its low total (all aces count as one) and whether it has an ace.
const Game = (() => {
  const STAND = 0, HIT = 1, DOUBLE = 2;
  const ranks = [1,2,3,4,5,6,7,8,9,10,10,10,10];
  const value = (low, ace) => low + (ace && low <= 11 ? 10 : 0);

  // Dense table key. Future draws depend only on total and usable ace.
  const key = (total, soft, up, canDouble) =>
    (((total * 2 + Number(soft)) * 10 + up - 1) * 2 + Number(canDouble));
  const size = 22 * 2 * 10 * 2;

  function random(seed) {
    // Mulberry32. Local state keeps concurrent experiments independent.
    return () => {
      seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function play(draw, choose, doubles) {
    const a = draw(), b = draw(), up = draw();
    let low = a + b, ace = a === 1 || b === 1;
    let canDouble = doubles, stake = 1;
    while (true) {
      const total = value(low, ace);
      if (total > 21) return -stake;
      if (total === 21 || stake === 2) break;
      const action = choose(key(total, total !== low, up, canDouble), canDouble);
      if (action === STAND) break;
      if (action === DOUBLE && canDouble) stake = 2;
      else if (action !== HIT) throw new RangeError('Illegal action');
      const card = draw();
      low += card;
      ace ||= card === 1;
      canDouble = false;
    }
    // With replacement, sampling the hole card here is equivalent to dealing it early.
    let dealer = up, hasAce = up === 1;
    while (value(dealer, hasAce) < 17) {
      const card = draw();
      dealer += card;
      hasAce ||= card === 1;
    }
    const other = value(dealer, hasAce);
    const payout = value(a + b, a === 1 || b === 1) === 21 ? 1.5 : stake;
    return payout * (other > 21 ? 1 : Math.sign(value(low, ace) - other));
  }

  return { STAND, HIT, DOUBLE, ranks, value, key, size, random, play };
})();
if (typeof module !== 'undefined') module.exports = Game;
