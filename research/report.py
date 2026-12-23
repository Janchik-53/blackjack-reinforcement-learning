"""Regenerate the portfolio figures and audit every exported final policy."""
from pathlib import Path

import numpy as np
import pandas as pd

from .model import Model, key

ROOT = Path(__file__).resolve().parents[1] / 'results'
COLORS = {'mc': '#ffa76a', 'shared': '#56edbf', 'sarsa': '#86bfff', 'qlearning': '#dba6ff'}
LABELS = ['MC', 'Shared MC', 'SARSA', 'Q-learning']


def audit(final):
    model = Model()
    policies = pd.read_csv(ROOT / 'policies.csv')
    rows = []
    groups = policies.groupby(['method', 'seed'])
    if set(groups.groups) != set(final.index):
        raise ValueError('Missing policies')
    for (method, seed), part in groups:
        policy = dict(zip(part.id, part.action))
        if len(part) != len(model.order) or len(policy) != len(part):
            raise ValueError('Incomplete state space')
        losses = list(model.losses(policy))
        ev = model.ev - sum(p * gap for _, p, gap in losses)
        np.testing.assert_allclose(ev, final.loc[method, seed], atol=1e-12, rtol=0)
        for state, p, gap in losses:
            total, soft, up, initial = state
            rows.append((method, key(state), total, soft, up, initial, p, gap > 1e-12, 100*p*gap))
    fields = ['method', 'id', 'total', 'soft', 'up', 'initial']
    frame = pd.DataFrame(rows, columns=fields + ['reach', 'error_rate', 'loss_pp'])
    means = frame.groupby(fields).mean().reset_index()
    samples = policies.groupby(['method', 'id'])[['visits', 'unseen']].mean()
    errors = means.join(samples, on=['method', 'id']).sort_values(['method', 'loss_pp', 'id'],
                                                                   ascending=[True, False, True])
    errors.to_csv(ROOT / 'errors.csv', index=False, float_format='%.9f', lineterminator='\n')
    return errors


def figure(data, optimal):
    svg = ['<svg xmlns="http://www.w3.org/2000/svg" width="900" height="420" viewBox="0 0 900 420">',
           '<rect width="900" height="420" rx="16" fill="#102329"/>',
           '<g fill="#e1edee" font-family="system-ui,sans-serif" font-size="14">',
           '<text x="34" y="40" font-size="22" font-weight="bold">Expected return per initial bet</text>',
           '<text x="865" y="39" text-anchor="end">100 seeds · pointwise 95% intervals</text>']
    x = lambda n: 80 + (n-20000)/280000*765
    y = lambda ev: 106 + (-1-ev)*26
    for v in range(-2, -11, -2):
        svg.append(f'<path d="M80 {y(v)}h765" stroke="#30474c"/><text x="30" y="{y(v)+5}">{v}%</text>')
    for n in (20, 100, 200, 300):
        svg.append(f'<text x="{x(n*1000)}" y="390" text-anchor="middle">{n}k</text>')
    svg.append('<text x="462" y="390" text-anchor="middle">Training episodes</text>')
    svg.append(f'<path d="M80 {y(optimal):.2f}h765" stroke="white" stroke-dasharray="5 6"/>'
               f'<text x="845" y="104" text-anchor="end">Optimal {optimal:.2f}%</text>')
    for i, (method, color) in enumerate(COLORS.items()):
        group = data[data.method == method].groupby('episodes').ev
        mu, half = group.mean()*100, group.sem()*198.4
        def points(series):
            return ' '.join(f'{x(n):.2f},{y(v):.2f}' for n,v in series.items())
        band = points(mu+half) + ' ' + points((mu-half)[::-1])
        svg.append(f'<polygon points="{band}" fill="{color}" opacity=".22"/>'
                   f'<polyline points="{points(mu)}" fill="none" stroke="{color}" stroke-width="2.6"/>'
                   f'<text x="{34+i*211}" y="77" fill="{color}">{LABELS[i]}  {mu.iloc[-1]:.3f}%</text>')
    (ROOT / 'study.svg').write_text('\n'.join(svg + ['</g></svg>','']), encoding='utf8', newline='\n')


def main():
    raw = pd.read_csv(ROOT / 'study.csv')
    data = raw[raw.seed >= 52]
    expected = pd.MultiIndex.from_product([list(COLORS), range(52,152), range(20000,300001,20000)])
    actual = data.set_index(['method','seed','episodes']).index
    if not actual.is_unique or set(actual) != set(expected) or not np.isfinite(data.ev).all():
        raise ValueError('Invalid study grid')
    final = data[data.episodes == 300000].set_index(['method','seed']).ev
    errors = audit(final)
    optimal = Model().ev * 100
    figure(data, optimal)
    scores = final.unstack('method') * 100
    gain = scores.shared - scores.mc
    print(pd.DataFrame({'EV': scores.mean(), 'half95': scores.sem()*1.984,
                        'gap': optimal-scores.mean(), 'agreement': 1-errors.groupby('method').error_rate.mean()}))
    print('Shared gain, half-width, wins:', gain.mean(), gain.sem()*1.984, (gain>0).sum())
    print(raw[(raw.seed < 52) & (raw.episodes == 100000)].groupby('schedule').ev.mean()*100)
    print(errors[errors.method == 'shared'].head(4).to_string(index=False))


if __name__ == '__main__':
    main()
