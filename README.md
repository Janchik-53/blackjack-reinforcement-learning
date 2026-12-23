# Blackjack Lab

**Can an agent learn faster by sharing experience between hands?** In this simplified blackjack game, taking a card or standing has the same consequences whether doubling is available or not. Pooling those samples reduced the gap to optimal play by **35.5%** at 300,000 episodes.

![Learning curves for four algorithms with pointwise confidence intervals](results/study.svg)

[Browser demo](index.html) · [Error analysis notebook](notebooks/errors.ipynb) · [Raw experiments](results/study.csv) · [MIT license](LICENSE)

## Results with doubling

Each method trained on seeds 52–151, with 300,000 hands per seed. The 120 million training hands yield 400 final policies. Each frozen greedy policy is evaluated exactly under the specified rules. Expected return (EV) is net reward per initial bet. Higher is better. The optimal EV is −1.320% and the naive policy scores −5.847%.

| Method | Mean EV ± 95% half-width | Gap to optimal | Optimal decisions |
|---|---:|---:|---:|
| Monte Carlo | −2.890% ± 0.052 pp | 1.571 pp | 77.38% |
| Q-learning | −2.636% ± 0.035 pp | 1.316 pp | 87.87% |
| SARSA | −2.423% ± 0.032 pp | 1.103 pp | **88.75%** |
| Shared MC | **−2.332% ± 0.042 pp** | **1.013 pp** | 86.52% |

Shared MC beat standard MC in 98 of 100 seed pairs. The mean paired improvement was **0.558 pp** (approximate 95% CI 0.502–0.614 pp). Intervals use Student's t with 99 degrees of freedom across training seeds. Chart bands are pointwise. Equal seeds pair random streams, but policies can consume different numbers of draws.

### Why does SARSA agree more often yet earn less?

The agreement column weights all 490 decision states equally and accepts ties. Return depends on the probability of reaching a state and the cost of the chosen move. For each policy, Python propagates probability mass forward through the decision tree. Summing **reach probability × (optimal value − optimal Q of chosen action)** recovers its gap. The [state breakdown](results/errors.csv) averages these products across seeds.

For Shared MC the biggest mean loss comes from initial hard 15 versus 10. The state occurs in 2.18% of hands, the agent errs on 21 of 100 seeds, and the loss averages 0.0182 pp per initial bet. The notebook ranks the ten largest losses and maps them by hand. Visits count training samples available to the estimator, including pooled samples. Unseen counts are per-state legal actions with zero samples. Avoid summing pooled visit counts across stages.

### Experiment design

- Standard MC maintains separate estimates for each state. Shared MC pools Hit and Stand across double eligibility. The Double action remains available only on the initial hand. This equivalence relies on independent draws and the fact that a natural ends the hand before any decision.
- SARSA bootstraps from the sampled next action. Q-learning takes the maximum legal next value. Both use a step size of visit count raised to −0.7, zero intermediate rewards and discount 1. No TD step-size search was performed.
- All methods use the same linear exploration schedule and episode budget. A separate exploratory sweep on seeds 42–51 at 100,000 episodes gave Shared MC mean EVs of −3.550% (linear), −4.211% (exponential 0.20 to 0.02), −3.872% (constant 0.10) and −5.195% (constant 0.05). The 100k sweep has its own decay horizon.
- Seeds 52–151 were used in earlier development comparisons. Treat these results as replication on a fixed benchmark. Fresh seeds would be needed for a new blind evaluation. Conclusions are specific to this game, budget and hyperparameters. All policies lose money in expectation.

## Run locally

Open `index.html` from the downloaded repository or run `npm start` and visit http://127.0.0.1:4173. Choose Shared MC, seed 42, 300,000 episodes and doubling to reproduce the screenshot. The app works offline.

![Shared MC in the interactive policy explorer](results/demo.png)

Use Node.js 24 and Python 3.12 from the repository root. Activate a virtual environment before installing Python dependencies.

```sh
python -m pip install ".[test]"
npm test
python -m pytest -q
python -m research.train --method shared --episodes 300000 --seed 42
python -m research.report
```

The [Python trainer](research/train.py) implements all four methods using Python's own RNG. Its individual runs differ from JavaScript. The published curves use the same JS implementation as the demo. The [independent Python model](research/model.py) checks every final policy against JS to absolute tolerance 1e-12. Tests compare all legal optimal action values in both rule sets.

To retrain everything, run `npm run benchmark`, `npm run study`, then `python -m research.report`. These overwrite generated CSVs and SVGs. [Policies](results/policies.csv) stores final actions by state ID. [Study](results/study.csv) stores returns in units at 20k intervals. Install `python -m pip install ".[notebook]"` and run `jupyter lab` for interactive analysis.

A winning natural adds 2.083 percentage points to every policy compared with even money under these rules. The player makes no decision on such hands, so this payout changes absolute returns but leaves policy rankings and gaps unchanged.

## Two-rule benchmark

The default demo uses standard MC with doubling and seed 42, reaching **−2.74%**. The following smaller experiment isolates rule sets under standard MC.
Each configuration uses seeds 42–51, 300,000 episodes per seed and 15 evaluation checkpoints. This amounts to six million training hands. The table reports expected net reward per initial unit as a percentage. SD measures variation across trained policies in percentage points.

| Allowed actions | Naive | Monte Carlo mean | Sample SD | Optimal | Gap to optimal |
|---|---:|---:|---:|---:|---:|
| Hit, stand | −5.85% | −3.17% | 0.16 pp | −2.57% | 0.60 pp |
| Hit, stand, double | −5.85% | −3.02% | 0.31 pp | −1.32% | 1.70 pp |

Doubling improves the theoretical optimum by 1.25 percentage points. At this training budget the learned policies gain only 0.15 points on average. The agent has more states and actions to explore, and doubled rewards have a larger range. The experiment does not isolate the effect of each factor. Both optimal policies have negative expected returns.

## Project layout

| Path | Purpose |
| --- | --- |
| [src/](src/) | Game rules, learning agent, exact solver and browser UI |
| [scripts/](scripts/) | Local server, benchmark and chart generator |
| [tests/](tests/) | Rule checks, simulator cross-checks and benchmark consistency |
| [results/](results/) | Reproducible CSV and learning curves |
| [CI](.github/workflows/test.yml) | Node.js tests and artifact verification on pushes and pull requests |

## Model

- Draws are independent. An ace has probability 1/13 and ten-valued cards together have probability 4/13. A usable ace contributes 11 whenever possible.
- Dealer stands on all 17s. A player total of 21 automatically stands. A winning two-card 21 pays +1.5 (3:2). All equal totals including 21 push for 0. Other wins pay +1 and losses cost 1 before doubling. A player bust loses immediately.
- Doubling is optional on the initial hand only. It forces one card and scales the reward by two. Splits, surrender and insurance are excluded.
- State is the player total, usable ace flag, dealer upcard and double eligibility. This gives 260 reachable decision states without doubling and 490 with it. Hard and soft hands with the same displayed total can have different continuations.

## Algorithms

[Game](src/game.js) uses a seeded simulator. [Agent](src/agent.js) performs on-policy first-visit Monte Carlo control with undiscounted terminal rewards. Exploration decreases linearly from 0.20 to 0.02. Q starts at zero. Ties prefer stand, then hit, then double. Each update uses `Q += (reward - Q) / visits`, with constant storage per state-action pair. The low total counting aces as one increases on every hit, so a decision state cannot repeat within a hand.

[Solver](src/solver.js) integrates over dealer draws and player continuations with memoized recursion. Standing compares the player with the dealer's final total. Hitting averages the continuation over 13 ranks. Doubling averages the standing value after one draw and multiplies by two. Maximizing these values yields an optimal policy. Following a frozen greedy policy instead gives its expected return up to floating-point rounding, with no Monte Carlo evaluation noise. The naive baseline hits below 17 and never doubles.

The inspector's MC Q values average returns gathered under changing exploratory policies. Exact Q assumes optimal continuation. A disagreement can be cheap even when the displayed actions differ. The overall gap also depends on how often the state is reached.

## Verification

[Tests](tests/lab.test.js) cover ace handling, settlement, legal actions, reproducible training, reference returns and agreement between simulation and dynamic programming. The simulator and solver share card weights and hand scoring, so the cross-check alone cannot detect every possible rules error.

## Background and scope

This project revisits a university blackjack experiment in JavaScript. It uses a simplified game, so the results apply only to the rules above. The original course documents and screen recognition prototype are outside the scope of this repository. The model uses the episodic Monte Carlo control framework described in Sutton and Barto, *Reinforcement Learning: An Introduction*, 2nd edition, chapter 5. All reported results come from the included experiments.
