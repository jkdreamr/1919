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


# Skin of the arms, without the hands.
ON_ARM = W[:, [base.ID[k+s] for k in ('arm', 'fore') for s in 'LR']].sum(1) > .6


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


def under(garment, joint='pelvis', turns=72):
    """Clothes already on are a surface for the next layer: their outline at
    every height, without the pleats that would catch a falling hem."""
    p = garment.points
    top = p[:, 1].max()
    if garment.name.endswith('chima'):
        # Arms and sleeves hang over a skirt. Only its band is in the way.
        p = p[p[:, 1] > top-.12]
    centre, trunk = base.outline(garment.wearer.trunk, top+.05, room=0.)
    off = p[:, [0, 2]]-centre
    r = np.linalg.norm(off, axis=1)
    at = np.floor(np.arctan2(off[:, 0], off[:, 1])/(2*np.pi) % 1*turns).astype(int) % turns
    angle = (np.arange(turns)+.5)/turns*2*np.pi
    out = np.stack([np.sin(angle), np.cos(angle)], 1)
    soft = np.array([1, 4, 6, 4, 1])/16
    heights, rings = np.arange(p[:, 1].min(), top, .01), []
    for y in heights:
        near = np.abs(p[:, 1]-y) < .012
        ring = np.zeros(turns)
        np.maximum.at(ring, at[near], r[near])
        known = np.flatnonzero(ring)
        ring = np.interp(np.arange(turns), known, ring[known], period=turns)
        # The widest thread within ten degrees decides.
        ring = np.max([np.roll(ring, k) for k in (-2, -1, 0, 1, 2)], 0)
        rings.append(sum(w*np.roll(ring, k) for w, k in zip(soft, range(-2, 3))))
    # The waistband ends in an open edge. Close it with a slope to the body.
    body = np.interp(angle, np.arange(len(trunk))/len(trunk)*2*np.pi, trunk, period=2*np.pi)
    edge = rings[-1]
    for k in np.linspace(.1, 1, 10):
        heights = np.r_[heights, top+.1*k]
        rings.append(edge*(1-k)+np.minimum(edge, body)*k)
    rings = np.array(rings)
    fine = []
    for part in (0, .5):
        # Two rows of points for every bin, so that no thread slips between.
        turned = rings*(1-part)+np.roll(rings, -1, 1)*part
        a = angle+part/turns*2*np.pi
        way = np.stack([np.sin(a), np.cos(a)], 1)
        steep = np.gradient(turned, heights, axis=0)
        q = np.stack([centre[0]+turned*way[:, 0], np.broadcast_to(heights[:, None], turned.shape), centre[1]+turned*way[:, 1]], -1)
        n = np.stack([np.broadcast_to(way[:, 0], turned.shape), -steep, np.broadcast_to(way[:, 1], turned.shape)], -1)
        fine.append((q.reshape(-1, 3), (n/np.linalg.norm(n, axis=2, keepdims=True)).reshape(-1, 3)))
    return Solid(joint, np.concatenate([q for q, _ in fine]), np.concatenate([n for _, n in fine]), thin=True)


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


def jacket(w, below, seconds=2.6, belt=None, room=.02, **cut):
    def make():
        g = patterns.jacket((w.trunk, normals(w.skin, TRI)[TRUNK]), **cut)
        # A hand hangs beside the skirt of the jacket, not inside it.
        g.clear(['foreL', 'foreR'], ['front', 'back'])
        return g
    if belt:
        seconds = 3.3

    def dress(g):
        steps = [patterns.sleeves(g, w.skin[ON_ARM], room)]
        steps.append(patterns.falls(g, .46 if belt else .3 if cut.get('length', 1) > .4 else .14))
        if belt:
            steps.append(patterns.tied(g, np.concatenate([w.trunk]+[b.points for b in below]), ['front', 'back'], *belt, after=1.7))
        return lambda g, t: [s(g, t) for s in steps]
    return hang(make, w.solids and w.solids+[under(b) for b in below], patterns.arms, seconds, dress)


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
    'belted': ('man', ['baji'], lambda w, b: jacket(w, b, belt=(.12, .007, .03), length=.66, waist=.82)),
    'durumagi': ('man', ['baji'], lambda w, b: jacket(w, b, 2.8, width=.57, length=1.1, hole=.25, reach=.76, cuff=.175, flare=.6, room=.03)),
    'short': ('woman', ['chima'], lambda w, b: jacket(w, b, width=.5, length=.315, hole=.2, reach=.71, cuff=.125, drop=.035, neck=.08, front=.17, flare=.12)),
    'tunic': ('man', ['breeches'], lambda w, b: jacket(w, b, belt=(.12, .008, .045), width=.52, length=.7, hole=.235, reach=.705, cuff=.125, waist=.95,
                                                       drop=0, neck=.072, front=.045, back=.012, flare=.12, stiffness=.4, slope=.2)),
    'smallbaji': ('child', [], lambda w, b: trousers(w, thigh=.32, seat=.58)),
    'smallchima': ('child', [], lambda w, b: skirt(w, top=.25, hem=2.3, long=.9)),
    'smalljeogori': ('child', ['smallbaji'], lambda w, b: jacket(w, b, width=.5, length=.52, hole=.215, reach=.69, cuff=.14)),
    'smallshort': ('child', ['smallchima'], lambda w, b: jacket(w, b, width=.49, length=.35, hole=.2, reach=.67, cuff=.12, drop=.03, neck=.075, front=.16, flare=.12)),
}


def key(name):
    """Changes whenever the cut, the cloth or the wearer does."""
    wearer, below, _ = WARDROBE[name]
    line = [l for l in inspect.getsource(sys.modules[__name__]).split('\n')]
    at = next(i for i, l in enumerate(line) if l.startswith(f"    '{name}':"))
    text = line[at]+(line[at+1] if line[at+1].startswith('     ') else '')+repr(WEARER[wearer])
    for module in ('base', 'cloth', 'patterns'):
        text += open(os.path.join(os.path.dirname(__file__), module+'.py')).read()
    text += inspect.getsource(under)+inspect.getsource(hang)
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
    g.wearer, g.below, g.name = w, below, name
    _made[name] = g
    return g


if __name__ == '__main__':
    for name in (sys.argv[2].split(',') if len(sys.argv) > 2 else WARDROBE):
        sew(name, sys.argv[1])
