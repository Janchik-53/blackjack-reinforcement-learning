import json
import subprocess
import unittest

from research.model import Model, add, dealer, key
from research.train import METHODS, train


class ModelTest(unittest.TestCase):
    def test_aces(self):
        self.assertEqual(add(12, True, 10), (12, False))
        self.assertEqual(add(11, True, 1), (12, True))
        self.assertEqual(dealer(17, True), {17: 1.0})

    def test_cross_language(self):
        for doubles in (False, True):
            model = Model(doubles)
            js = """const m=require('./src/solver').solve(%s);
            console.log(JSON.stringify([m.ev,[...m.states.values()]]))""" % json.dumps(doubles)
            ev, states = json.loads(subprocess.check_output(['node', '-e', js]))
            self.assertAlmostEqual(model.ev, ev, places=12)
            self.assertEqual(len(states), len(model.order))
            for row in states:
                s = row['total'], row['soft'], row['up'], row['canDouble']
                self.assertEqual(key(s), row['id'])
                for a, b in zip(row['q'], model.optimal[s], strict=True):
                    self.assertAlmostEqual(a, b, places=12)
            naive = {key(s): int(s[0] < 17) for s in model.order}
            self.assertAlmostEqual(model.evaluate(naive), -0.05846773741067946, places=12)

    def test_training(self):
        model = Model()
        for method in METHODS:
            policy = train(42, 5000, method)
            self.assertEqual(policy, train(42, 5000, method))
            self.assertLess(model.evaluate(policy), model.ev)
            self.assertGreater(model.evaluate(policy), -0.35)
