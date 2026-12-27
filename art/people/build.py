"""Sew the clothes of 1919 on their wearers and pack them for the game.

    HUMAN=<package>/assets python3 art/people/build.py <cache> [garment,...]

A garment that is already in the cache is not simulated again. The cache is
keyed by the code that cut it.
"""
import hashlib
import inspect
import os
import sys

import numpy as np

import base
import patterns
from base import BIND, BODY, FACES, ID, WEIGHT, compose, fit, normals, triangles
from cloth import Solid, solids

TRI = triangles(FACES)
W = WEIGHT[:BODY]
ARMS = [ID[k+s] for k in ('arm', 'fore', 'hand') for s in 'LR']
TRUNK = W[:, ARMS].sum(1) < .15

WEARER = {
    'man': dict(male=1, age=32, weight=.42, muscle=.5),
    'woman': dict(male=0, age=30, weight=.45, muscle=.4),
    'child': dict(male=.5, age=11, weight=.42, muscle=.4),
}
LEGS = {'pelvis': ['pelvis', 'waist', 'chest', 'clavL', 'clavR', 'neck', 'head'],
        'thighL': ['thighL', 'shinL', 'footL'], 'thighR': ['thighR', 'shinR', 'footR']}
# No hands: a sleeve is not to be pushed up the arm by the thumb.
LIMBS = {k+s: [k+s] for k in ('arm', 'fore') for s in 'LR'}


def still(t):
    return BIND


class Wearer:
    def __init__(self, name):
        p, self.unit = fit(compose(WEARER[name]))
        self.name, self.skin = name, p[:BODY]
        self.trunk = self.skin[TRUNK]
        self._solids, self.absent = None, False

    @property
    def legs(self):
        return self.solids and [s for s in self.solids if s.joint in LEGS]

    @property
    def solids(self):
        if self.absent:
            return None
        if self._solids is None:
            self._solids = solids(self.skin, TRI, W, {**LEGS, **LIMBS})
        return self._solids


def under(garment, joint='pelvis'):
    """Clothes already on are a surface for the next layer."""
    n = normals(garment.points, garment.triangles(), garment.point)
    return Solid(joint, garment.points[::2]+n[::2]*.002, n[::2], thin=True)


def hang(make, solids_, pose, seconds, carry=None):
    """Half the threads fall into place, then all of them settle."""
    if solids_ is None:
        return make()
    patterns.COARSE = 2
    try:
        rough = make()
        rough.run(solids_, pose, seconds, step=1/600, rounds=3, carry=carry and carry(rough))
    finally:
        patterns.COARSE = 1
    fine = make().refine(rough)
    # Nothing is drawn in twice: the ties are already tight.
    pull = carry and carry(fine)
    return fine.run(solids_, still, .3, drag=8., rounds=3, carry=pull and (lambda g, t: pull(g, t+9)))


def jacket(w, below, seconds=2.6, belt=None, **cut):
    def make():
        g = patterns.jacket((w.trunk, normals(w.skin, TRI)[TRUNK]), **cut)
        # A hand hangs beside the skirt of the jacket, not inside it.
        g.clear(['foreL', 'foreR'], ['front', 'back'])
        return g
    return hang(make, w.solids and w.solids+[under(b) for b in below], patterns.arms, seconds,
                belt and (lambda g: patterns.tied(g, w.trunk, ['front', 'back'], *belt)))


def trousers(w, seconds=1.7, tie=(), **cut):
    return hang(lambda: patterns.trousers(w.trunk, **cut), w.legs, still, seconds,
                lambda g: patterns.ankles(g, w.skin, *tie))


def skirt(w, seconds=2., **cut):
    return hang(lambda: patterns.skirt(w.trunk, **cut), w.legs, still, seconds)


# name: (wearer, what is worn below, how it is cut)
WARDROBE = {
    'baji': ('man', [], lambda w, b: trousers(w)),
    'breeches': ('man', [], lambda w, b: trousers(w, 1.5, (-.44, .007, .05), waist=.42, seat=.55, thigh=.3, knee=.2, ankle=.17,
                                                  rise=.29, long=.36, stiffness=.3)),
    'chima': ('woman', [], lambda w, b: skirt(w)),
    'jeogori': ('man', ['baji'], lambda w, b: jacket(w, b)),
    'belted': ('man', ['baji'], lambda w, b: jacket(w, b, belt=(.12,), length=.64)),
    'durumagi': ('man', ['baji'], lambda w, b: jacket(w, b, 2.8, width=.57, length=1.1, hole=.25, reach=.76, cuff=.175, flare=.6)),
    'short': ('woman', ['chima'], lambda w, b: jacket(w, b, width=.5, length=.315, hole=.2, reach=.71, cuff=.125, drop=.035, neck=.08, front=.17, flare=.12)),
    'tunic': ('man', ['breeches'], lambda w, b: jacket(w, b, belt=(.12, .014, .045), width=.52, length=.7, hole=.235, reach=.705, cuff=.125, waist=.95,
                                                       drop=0, neck=.072, front=.045, back=.012, flare=.12, stiffness=.4, slope=.2)),
    'smallbaji': ('child', [], lambda w, b: trousers(w, thigh=.32, seat=.58)),
    'smallchima': ('child', [], lambda w, b: skirt(w, top=.25, hem=2.3, long=.9)),
    'smalljeogori': ('child', ['smallbaji'], lambda w, b: jacket(w, b, width=.5, length=.52, hole=.215, reach=.69, cuff=.14)),
    'smallshort': ('child', ['smallchima'], lambda w, b: jacket(w, b, width=.49, length=.32, hole=.2, reach=.67, cuff=.12, drop=.03, neck=.075, front=.16, flare=.12)),
}


def key(name):
    """Changes whenever the cut, the cloth or the wearer does."""
    wearer, below, _ = WARDROBE[name]
    line = [l for l in inspect.getsource(sys.modules[__name__]).split('\n')]
    at = next(i for i, l in enumerate(line) if l.startswith(f"    '{name}':"))
    text = line[at]+(line[at+1] if line[at+1].startswith('     ') else '')+repr(WEARER[wearer])
    for module in ('base', 'cloth', 'patterns'):
        text += open(os.path.join(os.path.dirname(__file__), module+'.py')).read()
    return hashlib.sha1((text+''.join(key(b) for b in below)).encode()).hexdigest()[:12]


_wearers, _made = {}, {}


def sew(name, cache, fresh=True):
    if name in _made:
        return _made[name]
    wearer, below, cut = WARDROBE[name]
    if wearer not in _wearers:
        _wearers[wearer] = Wearer(wearer)
    w = _wearers[wearer]
    file = os.path.join(cache, f'{name}-{key(name)}.npy')
    if os.path.exists(file):
        # Cut it again without hanging it, then lay it where it fell.
        w.absent = True
        g = cut(w, [])
        w.absent = False
        g.x = np.load(file)
    else:
        g = cut(w, [sew(b, cache) for b in below])
        np.save(file, g.x)
        print(name, g.size, 'threads', flush=True)
    g.wearer, g.below = w, below
    _made[name] = g
    return g


if __name__ == '__main__':
    for name in (sys.argv[2].split(',') if len(sys.argv) > 2 else WARDROBE):
        sew(name, sys.argv[1])
