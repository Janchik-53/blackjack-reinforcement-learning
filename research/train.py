"""Standalone Python reference trainer with a separate random stream."""
import argparse
import random
from collections import Counter, defaultdict

from .model import CARDS, DOUBLE, HIT, Model, add, key

METHODS = ('mc', 'shared', 'sarsa', 'qlearning')


def train(seed, episodes, method):
    if method not in METHODS or episodes <= 0:
        raise ValueError('Invalid training configuration')
    rng = random.Random(seed)
    q = defaultdict(float)
    counts = Counter()

    def slot(s, a):
        return (key(s) & ~1 if method == 'shared' and a != DOUBLE else key(s), a)

    def greedy(s):
        return max(range(2 + s[3]), key=lambda a: q[slot(s, a)])

    for i in range(episodes):
        eps = 0.20 - 0.18 * i / max(1, episodes - 1)
        total, soft = add(*add(0, False, rng.choice(CARDS)), rng.choice(CARDS))
        up = rng.choice(CARDS)
        path = []
        stake = 1.5 if total == 21 else 1
        while total < 21:
            state = (total, soft, up, not path)
            a = rng.randrange(2 + state[3]) if rng.random() < eps else greedy(state)
            path.append((state, a))
            if a == 0:
                break
            total, soft = add(total, soft, rng.choice(CARDS))
            if a == DOUBLE:
                stake = 2
                break
        dealer, ace = add(0, False, up)
        while total <= 21 and dealer < 17:
            dealer, ace = add(dealer, ace, rng.choice(CARDS))
        reward = stake * (-1 if total > 21 else 1 if dealer > 21 or total > dealer
                          else -int(total < dealer))
        for j, (s, a) in enumerate(path):
            k = slot(s, a)
            counts[k] += 1
            target = reward
            td = method in ('sarsa', 'qlearning')
            if td and j + 1 < len(path):
                nxt, actual = path[j + 1]
                target = q[slot(nxt, actual if method == 'sarsa' else greedy(nxt))]
            q[k] += (target - q[k]) / counts[k] ** (0.7 if td else 1)
    return {key(s): greedy(s) for s in Model().order}


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--seed', type=int, default=42)
    parser.add_argument('--episodes', type=int, default=300000)
    parser.add_argument('--method', choices=METHODS, default='shared')
    args = parser.parse_args()
    print(f'{args.method} EV: {Model().evaluate(train(**vars(args))):.4%}')
