"""Exact infinite-deck model. States use displayed totals, never raw hand sums."""
from collections import Counter
from functools import cache
from itertools import product

CARDS = tuple(range(1, 10)) + (10,) * 4
STAND, HIT, DOUBLE = range(3)


def add(total, soft, card):
    if card == 1 and total <= 10:
        return total + 11, True
    total += card
    if soft and total > 21:
        return total - 10, False
    return total, soft


@cache
def dealer(total, soft):
    if total >= 17:
        return {total: 1.0}
    out = Counter()
    for c in CARDS:
        for end, p in dealer(*add(total, soft, c)).items():
            out[end] += p / 13
    return dict(out)


@cache
def stand(total, up):
    if total > 21:
        return -1
    return sum(p * (1 if end > 21 or total > end else -int(total < end))
               for end, p in dealer(*add(0, False, up)).items())


def key(s):
    total, soft, up, initial = s
    return ((2 * total + soft) * 10 + up - 1) * 2 + initial


def low(s):
    return s[0] - 10 * s[1]


class Model:
    def __init__(self, doubles=True):
        self.start = Counter()
        self.forced = 0.0
        for a, b, up in product(CARDS, repeat=3):
            total, soft = add(*add(0, False, a), b)
            if total == 21:
                self.forced += 1.5 * stand(total, up) / 13**3
            else:
                self.start[total, soft, up, doubles] += 1 / 13**3
        self.edges = {}
        self.optimal = {}
        for state in self.start:
            self.solve(state)
        self.order = sorted(self.optimal, key=low)
        self.ev = self.forced + sum(p * max(self.optimal[s]) for s, p in self.start.items())

    def solve(self, state):
        if state in self.optimal:
            return max(self.optimal[state])
        total, soft, up, initial = state
        edges = Counter()
        hit = double = 0.0
        for c in CARDS:
            t, usable = add(total, soft, c)
            double += 2 * stand(t, up) / 13
            if t >= 21:
                hit += stand(t, up) / 13
            else:
                nxt = (t, usable, up, False)
                edges[nxt] += 1 / 13
                hit += self.solve(nxt) / 13
        self.edges[state] = edges
        self.optimal[state] = [stand(total, up), hit] + ([double] if initial else [])
        return max(self.optimal[state])

    def losses(self, policy):
        """Forward occupancy times optimal advantage loss, in initial bet units."""
        mass = self.start.copy()
        for state in self.order:
            action = policy[key(state)]
            q = self.optimal[state]
            if action not in range(len(q)):
                raise ValueError('Illegal action')
            if action == HIT:
                for nxt, p in self.edges[state].items():
                    mass[nxt] += mass[state] * p
            yield state, mass[state], max(q) - q[action]

    def evaluate(self, policy):
        return self.ev - sum(p * gap for _, p, gap in self.losses(policy))
