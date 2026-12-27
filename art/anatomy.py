"""Compose the game's twelve head shapes from MakeHuman's CC0 base mesh.

Coordinates are millimetres, +x to the character's left, +y up, +z forward.
"""
import os
from collections import defaultdict
import numpy as np

DATA = os.path.join(os.environ['MAKEHUMAN'], 'makehuman/data')
TARGETS = os.path.join(DATA, 'targets')


def load_base():
    verts, uvs, faces, group = [], [], defaultdict(list), None
    with open(os.path.join(DATA, '3dobjs/base.obj')) as f:
        for line in f:
            tag, *rest = line.split() or ['']
            if tag == 'v':
                verts.append([float(x) for x in rest[:3]])
            elif tag == 'vt':
                uvs.append([float(x) for x in rest[:2]])
            elif tag == 'g':
                group = rest[0]
            elif tag == 'f':
                faces[group].append([[int(k) - 1 for k in c.split('/')[:2]] for c in rest])
    return np.array(verts), np.array(uvs), faces


_cache = {}


def target(name):
    if name not in _cache:
        rows = []
        with open(os.path.join(TARGETS, name + '.target')) as f:
            for line in f:
                part = line.split()
                if len(part) == 4 and part[0][0] != '#':
                    rows.append([float(x) for x in part])
        a = np.array(rows).reshape(-1, 4)
        _cache[name] = a[:, 0].astype(int), a[:, 1:]
    return _cache[name]


def compose(base, spec):
    """spec: gender 0..1 (male), age in years, muscle and weight 0..1, details."""
    v = base.copy()

    def add(name, weight):
        if abs(weight) > 1e-4:
            index, delta = target(name)
            v[index] += weight * delta

    age, male = spec['age'], spec['male']
    if age < 25:
        ages = {'child': (25 - age) / 14, 'young': (age - 11) / 14}
        if age < 11:
            ages = {'baby': (11 - age) / 10, 'child': (age - 1) / 10}
    else:
        old = min(1, (age - 25) / 45)
        ages = {'young': 1 - old, 'old': old}

    def split(x, low, mid, high):
        return {low: max(0, 1 - 2 * x), mid: 1 - abs(2 * x - 1), high: max(0, 2 * x - 1)}

    muscle = split(spec.get('muscle', .5), 'minmuscle', 'averagemuscle', 'maxmuscle')
    weight = split(spec.get('weight', .5), 'minweight', 'averageweight', 'maxweight')
    for sex, s in (('male', male), ('female', 1 - male)):
        for a, wa in ages.items():
            add(f'macrodetails/asian-{sex}-{a}', s * wa)
            for m, wm in muscle.items():
                for k, wk in weight.items():
                    add(f'macrodetails/universal-{sex}-{a}-{m}-{k}', s * wa * wm * wk)
    for name, amount in spec.get('shape', {}).items():
        pair = name.split('/')
        if '|' in name:  # signed: folder/stem|negative|positive
            stem, low, high = name.split('|')
            name = stem + (high if amount > 0 else low)
            amount = abs(amount)
            pair = name.split('/')
        if pair[1].startswith('l-'):
            right = pair[0] + '/r-' + pair[1][2:]
            add(name, amount)
            add(right, amount)
        else:
            add(name, amount)
    return v * 100
