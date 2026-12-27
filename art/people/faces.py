"""Bake public/heads.bin and public/faces.webp: two dozen people.

    HUMAN=<asset folder of the CC0 human package> python3 art/people/faces.py [folder]

The heads share the topology that art/heads.py cut from the same CC0 base, now
kept in art/people/head.npz. Shapes come from the CC0 targets, the skin from the
CC0 photographs, and the brows from the CC0 brow cards, all in the same layout.
"""
import json
import os
import struct
import subprocess
import sys

import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter

import base
from base import ASSETS, FACE_UV, FACES, UV, compose, pack, target
from look import fill
from persons import PERSONS

HERE = os.path.dirname(os.path.abspath(__file__))
TILE, WIDE, HIGH = 512, 6, 4
ADULT, YOUNG = np.array([.868, .754, .793]), np.array([.955, .87, .914])
EYE_Y = 140.
EYES = np.arange(14598, 14670), np.arange(14670, 14742)  # left, right
SKIN, LINING, TEETH, EYE, LASH, WATER = range(6)
TARGET = np.array([.604, .37, .25])
AZ, EL = 48, 24
smooth = lambda x, a, b: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a), 0, 1))
linear = lambda c: np.where(c <= .04045, c/12.92, ((np.maximum(c, 0)+.055)/1.055)**2.4)
encode = lambda c: np.where(c <= .0031308, c*12.92, 1.055*np.maximum(c, 1e-9)**(1/2.4)-.055)
LUMA = np.array([.2126, .7152, .0722])

with np.load(os.path.join(HERE, 'head.npz')) as z:
    index, coarse, tags, source, coords, paint = [z[k] for k in ('index', 'coarse', 'tag', 'source', 'uv', 'color')]
    FINE = int(z['fine'])
N = len(tags)
first = np.where(tags >= EYE)[0].min()
skin_tri = index[:FINE].reshape(-1, 3)
skin_tri = skin_tri[(tags[skin_tri] == SKIN).all(1)]
COLS, ROWS = 12, 8


def centred(v):
    return v-(v[EYES[0]].mean(0)+v[EYES[1]].mean(0))/2


def lids(v):
    """The open margin of each eye, from the nose outwards: right eye first."""
    a = source[skin_tri]
    edges = set(map(tuple, np.concatenate([a[:, [0, 1]], a[:, [1, 2]], a[:, [2, 0]]])))
    follow = {p: q for p, q in edges if (q, p) not in edges}
    loops, used = [], set()
    for p in list(follow):
        loop = []
        while p in follow and p not in used:
            used.add(p)
            loop.append(p)
            p = follow[p]
        if len(loop) == 28 and abs(v[loop][:, 1].mean()) < 25 and v[loop][:, 2].mean() > -20:
            loops.append(loop)
    assert len(loops) == 2, [len(l) for l in loops]
    out = []
    for loop in sorted(loops, key=lambda l: v[l][:, 0].mean()):
        p = v[loop]
        sign = np.sign(p[:, 0].mean())
        inner, outer = np.argmin(p[:, 0]*sign), np.argmax(p[:, 0]*sign)
        ring = np.roll(np.arange(28), -inner)
        split = list(ring).index(outer)
        up, low = [loop[i] for i in ring[:split+1]], [loop[i] for i in list(ring[split:])+[inner]][::-1]
        if v[up][:, 1].mean() < v[low][:, 1].mean():
            up, low = low, up
        out.append((sign, up, low))
    return out


def extras():
    """Which eye, column and row every eyeball, lash and waterline vertex is."""
    out = []
    for eye in range(2):
        out += [('eye', eye, i/COLS, j/ROWS) for j in range(ROWS+1) for i in range(COLS+1)]
        for kind in ('lash', 'water'):
            out += [(kind, eye, i/COLS, j/2) for j in range(3) for i in range(COLS+1)]
    return out


def curve(points, t, values=None):
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(points, axis=0), axis=1))]
    values = points if values is None else values
    return np.array([np.interp(t*d[-1], d, values[:, k]) for k in range(3)])


def by_x(points, x):
    order = np.argsort(points[:, 0])
    return np.array([np.interp(x, points[order, 0], points[order, k]) for k in range(3)])


EXTRA = extras()
assert first+len(EXTRA) == N, (first, len(EXTRA), N)


def assemble(v, field=None):
    """Positions of every vertex, or of a delta field over the same topology."""
    out = np.zeros((N, 3))
    out[:first] = (v if field is None else field)[source[:first]]
    for n, (kind, eye, s, r) in enumerate(EXTRA, first):
        sign, upper, lower = LIDS[eye]
        ball = v[EYES[1] if sign < 0 else EYES[0]]
        centre = (ball.min(0)+ball.max(0))/2
        radius = (ball[:, 1].max()-ball[:, 1].min())/2
        U, L = v[upper], v[lower]
        if kind == 'eye':
            if field is not None:
                continue
            x = U[0, 0]+(U[-1, 0]-U[0, 0])*(1.06*s-.03)
            top, bottom = by_x(U, x), by_x(L, x)
            y = bottom[1]-1.6+(top[1]-bottom[1]+3.2)*r
            d = np.array([x, y])-centre[:2]
            out[n] = x, y, centre[2]+radius*np.sqrt(max(.02, 1-min(1, d@d/radius**2)))
        elif field is None:
            p = curve(U if kind == 'lash' else L, s)
            arch = np.sin(np.pi*s)**.6
            away = p-centre
            away /= np.linalg.norm(away)
            if kind == 'lash':
                fan = np.array([sign*(s-.42)*.9, .28, 1.])
                fan /= np.linalg.norm(fan)
                p = p-away*.35+fan*r*(1.6+4.6*smooth(s, 0, .75))*(.35+.65*arch)
            else:
                p = p+away*(.1+.5*r)+np.array([0, .75-1.1*r, 0])*arch
            out[n] = p
        else:
            edge = np.array(upper if kind == 'lash' else lower)
            out[n] = curve(v[edge], s, field[edge])
    return out


def place(spec, p, body):
    """Head space: eyes at y=140, skull centred on z=0, before head.scale."""
    kid = spec['age'] < 16
    size = np.array([1.38, 1.3, 1.24]) if kid else np.array([1.06, .965, .94])*(1.04-.04*spec['male'])
    skull = body[:first][(tags[:first] == SKIN) & (body[:first, 1] > 25)]
    return (p-[0, 0, (skull[:, 2].max()+skull[:, 2].min())/2])*size/(YOUNG if kid else ADULT)+[0, EYE_Y, 0]


def normals(p):
    face = np.cross(p[skin_tri[:, 1]]-p[skin_tri[:, 0]], p[skin_tri[:, 2]]-p[skin_tri[:, 0]])
    total = np.zeros((base.SOURCE.shape[0], 3))
    for k in range(3):
        np.add.at(total, source[skin_tri[:, k]], face)
    n = np.zeros((N, 3))
    n[:first] = total[source[:first]]
    return n/(np.linalg.norm(n, axis=1, keepdims=True)+1e-9)


# --- Where each vertex lies in the photographs. A vertex on a seam has several
# places there. Take the one that lands where the head's own layout put it.
grid = np.linspace(0, .36, 400)
across = np.cumsum(.3+.7*(1-smooth(grid, .13, .22)))
across = (across-across[0])/(across[-1]-across[0])
rise = np.linspace(.62, 1, 400)
along = np.cumsum(.3+.7*smooth(rise, .69, .76))
along = 1-(along-along[0])/(along[-1]-along[0])


def layout(uv, side):
    d = (uv[:, 1]-.4836)*side
    s = .5+.5*np.sign(d)*np.interp(np.abs(d), grid, across)
    return np.stack([.004+.992*s, .004+.992*np.interp(uv[:, 0], rise, along)], 1)


def photograph_places():
    choices = {}
    for v, t in zip(FACES.ravel(), FACE_UV.ravel()):
        choices.setdefault(v, set()).add(t)
    best = None
    for side in (-1, 1):
        put = layout(UV, side)
        out, miss = np.zeros((N, 2)), np.full(N, 9.)
        for i in np.where(tags == SKIN)[0]:
            for t in choices[source[i]]:
                d = np.abs(put[t]-coords[i]).max()
                if d < miss[i]:
                    miss[i], out[i] = d, UV[t]
        if best is None or np.median(miss[tags == SKIN]) < np.median(best[1][tags == SKIN]):
            best = out, miss
    return best


# --- Skin
def photo(name):
    return linear(np.asarray(Image.open(os.path.join(ASSETS, 'textures', f'skin_{name}.jpg')).convert('RGB'))/255.)


def sample(image, uv):
    h, w = image.shape[:2]
    x, y = (uv[..., 0]*w-.5).clip(0, w-1.001), ((1-uv[..., 1])*h-.5).clip(0, h-1.001)
    i, j = x.astype(int), y.astype(int)
    s, t = (x-i)[..., None], (y-j)[..., None]
    return (image[j, i]*(1-s)+image[j, i+1]*s)*(1-t)+(image[j+1, i]*(1-s)+image[j+1, i+1]*s)*t


def brows(spec, v, size=1400, span=190.):
    """The brow cards of this person, drawn from the front."""
    meta, a = pack(f'proxies/eyebrows_eyebrow{spec["brow"]:03d}.pack')
    ref, weight, offset = [a[k].reshape(-1, 3) for k in ('refs', 'weights', 'offsets')]
    size3 = np.array([abs(v[p, k]-v[q, k])/d for k, (p, q, d) in enumerate(meta['scale'])])
    p = (v[ref]*weight[..., None]).sum(1)+offset*size3[[0, 1, 2]]
    quads, uvq = a['faceVerts'].reshape(-1, 4), a['faceUVs'].reshape(-1, 4)
    uv = a['uvs'].reshape(-1, 2)
    corner = np.arange(quads.size).reshape(-1, 4)
    tri = np.concatenate([corner[:, [0, 1, 2]], corner[:, [0, 2, 3]]])
    q, t = p[quads.ravel()], uv[uvq.ravel()]
    depth, out = np.full((size, size), -1e9), np.zeros((size, size, 2))
    fill(np.stack([(q[:, 0]/span+.5)*size, (.5-q[:, 1]/span)*size], 1), q[:, 2], t.astype(float), tri, depth, out)
    card = np.asarray(Image.open(os.path.join(ASSETS, 'textures', f'eyebrows_eyebrow{spec["brow"]:03d}.png')).convert('RGBA'))/255.
    alpha = sample(card[..., 3:], out)[..., 0]*(depth > -1e8)
    alpha = np.minimum(1, 1.35*gaussian_filter(alpha, 1.2)**.72)
    return lambda x, y: sample(alpha[..., None], np.stack([x/span+.5, y/span+.5], -1))[..., 0]


# Azimuth and elevation of the hair's edge behind the forehead: temple,
# sideburn, over the ear and down to the nape.
EDGE = np.array([[.62, .74], [.86, .46], [1.04, .1], [1.16, -.1], [1.27, -.08], [1.42, .1],
                 [1.78, .12], [2.0, -.1], [2.3, -.4], [3.15, -.5]])


def hairline(spec, rng):
    turn = np.arange(AZ)/AZ*2*np.pi-np.pi
    side = np.abs(turn)
    # A man's hair leaves the temples first.
    back = np.clip((spec['age']-28)/40, 0, 1)*(1 if spec['male'] > .5 else .3)
    front = spec['hairline']+.17*back*smooth(side, .16, .42)+.012*np.sin(turn*9+rng.uniform(0, 6))
    behind = smooth(side, .5, .85)
    edge = EDGE.copy()
    edge[0, 1] += .15*back
    return front*(1-behind)+np.interp(side, *edge.T)*behind


def bake(k, spec, v, p, n, old):
    rng = np.random.default_rng(1919+k)
    ears = set(target('ears/l-ear-scale-incr')[0]) | set(target('ears/r-ear-scale-incr')[0])
    ear = np.array([float(a in ears) for a in source])
    foot = coords[:, 1] < .064  # the plain foot of the tile, round the neck
    attr = np.concatenate([p, n, old, ear[:, None], foot[:, None].astype(float)], 1)
    depth, out = np.full((TILE, TILE), -1e9), np.zeros((TILE, TILE, attr.shape[1]))
    xy = np.stack([coords[:, 0]*TILE, (1-coords[:, 1])*TILE], 1)
    fill(xy, np.zeros(N), attr, skin_tri, depth, out)
    inside = depth > -1e8
    hole = tuple(distance_transform_edt(~inside, return_distances=False, return_indices=True))
    out = out[hole]
    P, normal, where, onEar, plain = out[..., :3], out[..., 3:6], out[..., 6:8], out[..., 8], out[..., 9]
    x, y, z = P[..., 0], P[..., 1], P[..., 2]
    forward = normal[..., 2]
    image = photo(spec['skin'])
    # Half of the photograph's detail is lost if it is only sampled once.
    step = .25/TILE*.3
    skin = sum(sample(image, where+[a, b]) for a in (-step, step) for b in (-step, step))/4
    bald = sample(photo(spec['skin']+'_bare'), where)
    crown = smooth(y, 42, 60)*(1-smooth(onEar, .02, .3))
    behind = smooth(-z, 30, 62)*(1-smooth(onEar, .02, .3))
    skin = skin*(1-np.maximum(crown, behind))[..., None]+bald*np.maximum(crown, behind)[..., None]
    face = inside & (np.abs(x) < 45) & (y < -5) & (y > -45) & (forward > .5) & (np.abs(x) > 20)
    ratio = skin/np.median(skin[face], 0)
    # Take the studio's light back out and keep the pores, veins and spots.
    mask = inside & (plain < .5)
    bright = np.log((ratio@LUMA).clip(.1, 4))
    wide = np.exp(gaussian_filter(np.where(mask, bright, 0), 30)/gaussian_filter(mask.astype(float), 30).clip(.02))
    ratio = ratio/np.clip(wide, .4, 1.7)[..., None]**.75
    grey = (ratio@LUMA)[..., None]
    fine = grey/gaussian_filter(grey, (2.2, 2.2, 0)).clip(.05)
    old_ = np.clip((spec['age']-30)/40, 0, 1)
    ratio = ratio*fine**(.55+spec['line']*(.35+.5*old_))
    # Lips lose the studio's colour.
    lip = np.exp(-((x/27)**2)**2-(((y+64)/13)**2)**2)
    red = smooth(ratio[..., 0]/ratio[..., 1].clip(.05), 1.12, 1.5)*lip
    ratio = ratio*(1-red[..., None])+(grey*np.array([1.13, .79, .76])*.95)*red[..., None]
    ratio = ratio*(1-.12*red[..., None]*(1-spec['lips']))
    ratio = ratio*(1-plain[..., None])+np.array([.93, .9, .88])*plain[..., None]
    # Blood near the surface: nose, cheeks and ears. Beard shadow and eye sockets run cooler.
    flush = .7*np.exp(-(x/15)**2-((y+42)/15)**2)+.6*np.exp(-((np.abs(x)-40)/17)**2-((y+34)/17)**2)+.7*onEar
    ratio = ratio*(1+flush[..., None]*np.array([.05, -.055, -.07]))
    socket = np.exp(-((np.abs(x)-32)/21)**2-((y+9)/12)**2)
    ratio = ratio*(1-socket[..., None]*(.05+.09*old_)*np.array([.75, 1, .9]))
    patchy = gaussian_filter(rng.normal(size=(TILE, TILE)), 17)
    patchy /= np.abs(patchy).max()
    ratio = ratio*(1+patchy[..., None]*np.array([.05, .085, .1]))
    # Years of sun: freckles on the cheekbones, then larger spots.
    spots = np.zeros((TILE, TILE))
    for _ in range(int(150*spec['marks'])):
        i, j = rng.integers(0, TILE, 2)
        size = rng.gamma(2., .75)+.5
        r = int(size*3+2)
        a, b = slice(max(0, i-r), i+r+1), slice(max(0, j-r), j+r+1)
        gy, gx = np.mgrid[a.start:min(TILE, i+r+1), b.start:min(TILE, j+r+1)]
        spots[a, b] = np.maximum(spots[a, b], rng.uniform(.15, .6)*np.exp(-(((gx-j)/size)**2+((gy-i)/size/rng.uniform(.7, 1.3))**2)))
    for _ in range(rng.integers(1, 4)):  # a mole or two
        i, j = rng.integers(150, 380), rng.integers(150, 360)
        gy, gx = np.mgrid[:TILE, :TILE]
        spots = np.maximum(spots, .95*np.exp(-((gx-j)**2+(gy-i)**2)/1.7**2))
    ratio = ratio*(1-spots[..., None]*np.array([.42, .6, .68]))
    ratio = ratio*np.array(spec['tone'])

    # Brows lie on the skin as shadowed hairs.
    alpha = brows(spec, v)(x, y)*(forward > .1)*(y > 2)
    thin = 1-.45*np.clip((spec['age']-55)/25, 0, 1)
    ratio = ratio*(1-(alpha*.86*thin)[..., None])+np.array([.075, .085, .1])*(alpha*.86*thin)[..., None]

    # Scalp under the hair
    line = hairline(spec, rng)
    q = place(spec, P.reshape(-1, 3), BODY_NOW)-[0, 150, 0]
    az, el = np.arctan2(q[:, 0], q[:, 2]), np.arctan2(q[:, 1], np.hypot(q[:, 0], q[:, 2]))
    turn = np.arange(AZ+1)/AZ*2*np.pi-np.pi
    height = (el-np.interp(az, turn, np.r_[line, line[0]])).reshape(TILE, TILE)
    ragged = gaussian_filter(rng.normal(size=(TILE, TILE)), (3., .8))
    height = height+.05*ragged/np.abs(ragged).max()
    hair = smooth(height, -.05, .06)*(1-smooth(onEar, .02, .3))*(1-plain)
    print(f"{k:2d} {spec['name']:14s} cheek", (ratio[face].mean(0)*TARGET).round(3), 'hair', hair[inside].mean().round(2))
    return np.concatenate([encode((ratio*TARGET).clip(0, 1)), (1-hair)[..., None]], 2), line


def field(name, amount=1., sides=False):
    out = np.zeros_like(base.SOURCE)
    for n in ([name, name.replace('left', 'right').replace('/l-', '/r-')] if sides else [name]):
        i, delta = target(n)
        out[i] += delta*100*amount
    return out


def scalp(q, ears):
    """Skull radius around a point between the ears, without the ears."""
    tri = skin_tri[~np.isin(source[skin_tri], list(ears)).any(1)]
    az, el = np.arange(AZ)/AZ*2*np.pi-np.pi, np.linspace(-.9, np.pi/2, EL)
    ray = np.array([[np.cos(e)*np.sin(a), np.sin(e), np.cos(e)*np.cos(a)] for e in el for a in az])
    a = q[tri[:, 0]]-[0, 150, 0]
    e1, e2 = q[tri[:, 1]]-q[tri[:, 0]], q[tri[:, 2]]-q[tri[:, 0]]
    hit = np.full(len(ray), np.nan)
    for i, d in enumerate(ray):
        h = np.cross(d, e2)
        det = (e1*h).sum(1)
        det = np.where(np.abs(det) < 1e-9, 1e-9, det)
        s1 = -(a*h).sum(1)/det
        c1 = np.cross(-a, e1)
        s2 = (c1@d)/det
        t = (e2*c1).sum(1)/det
        ok = (s1 >= -1e-4) & (s2 >= -1e-4) & (s1+s2 <= 1.0001) & (t > 5)
        if ok.any():
            hit[i] = t[ok].max()
    hit = hit.reshape(EL, AZ)
    for row in hit:
        bad = np.isnan(row)
        if bad.any() and not bad.all():
            good = np.where(~bad)[0]
            row[bad] = np.interp(np.where(bad)[0], np.r_[good-AZ, good, good+AZ], np.tile(row[good], 3))
    return hit


# --- Hair: the CC0 cards, fitted once and stretched over each skull in the game
HAIR = [('crop', 'short01', 3), ('fringe', 'short02', 3), ('combed', 'short04', 3),
        ('tousled', 'culturalibre_hair_02', 3), ('drawn', 'rehmanpolanski_hair_bun_brown', 6)]
LOCK = 768


def pieces(quads):
    """Which connected sheet every quad belongs to."""
    parent = np.arange(quads.max()+1)

    def find(a):
        while parent[a] != a:
            parent[a] = parent[parent[a]]
            a = parent[a]
        return a
    for q in quads:
        for b in q[1:]:
            parent[find(b)] = find(q[0])
    return np.array([find(q[0]) for q in quads])


def hair(name, spec, v, body, sheet, slot):
    meta, a = pack(f'proxies/hair_{name}.pack')
    ref, weight, offset = [a[k].reshape(-1, 3) for k in ('refs', 'weights', 'offsets')]
    unit = np.array([abs(v[p, k]-v[q, k])/d for k, (p, q, d) in enumerate(meta['scale'])])
    p = place(spec, (v[ref]*weight[..., None]).sum(1)+offset*unit, body)
    quads, uvq = a['faceVerts'].reshape(-1, 4).astype(int), a['faceUVs'].reshape(-1, 4).astype(int)
    uv = a['uvs'].reshape(-1, 2).astype(float)
    if name.endswith('bun_brown'):  # the knot is ours, lower on the neck
        middle = uv[uvq].mean(1)
        keep = (middle[:, 1] > .27) & ((middle[:, 0] < .65) | (middle[:, 1] > .35))
        quads, uvq = quads[keep], uvq[keep]
    area = np.linalg.norm(np.cross(p[quads[:, 1]]-p[quads[:, 0]], p[quads[:, 3]]-p[quads[:, 0]]), axis=1)
    whole = pieces(quads)
    size = np.bincount(whole, area, len(p))
    # Sheets first and loose tufts last, so that a distant head can stop early.
    order = np.argsort(-size[whole], kind='stable')
    large = size[whole[order]] > .12*size.max()
    quads, uvq = quads[order], uvq[order]
    pair, inverse = np.unique(np.stack([quads.ravel(), uvq.ravel()], 1), axis=0, return_inverse=True)
    inverse = inverse.reshape(-1, 4)
    tri = np.stack([inverse[:, [0, 1, 2]], inverse[:, [0, 2, 3]]], 1).reshape(-1, 3)
    n = np.zeros_like(p)
    face = np.cross(p[quads[:, 1]]-p[quads[:, 0]], p[quads[:, 2]]-p[quads[:, 0]])
    out = p-[0, 150, 0]
    out[:, 1] *= .8
    out /= np.linalg.norm(out, axis=1, keepdims=True)
    face *= np.where((face*out[quads[:, 0]]).sum(1) < 0, -1, 1)[:, None]
    for c in range(4):
        np.add.at(n, quads[:, c], face)
    n /= np.linalg.norm(n, axis=1, keepdims=True).clip(1e-9)
    n = .55*n+.45*out
    n /= np.linalg.norm(n, axis=1, keepdims=True)
    # Hair underneath other hair lies in its shade.
    d = p-[0, 150, 0]
    far = np.linalg.norm(d, axis=1)
    near = (d@d.T)/far[:, None]/far[None] > .985
    below = np.where(near, far[None], 0).max(1)-far
    shade = 1-.62*smooth(below, 1, 14)
    p, n, shade, t = p[pair[:, 0]], n[pair[:, 0]], shade[pair[:, 0]], uv[pair[:, 1]]

    image = np.asarray(Image.open(os.path.join(ASSETS, 'textures', f'hair_{name}.png')).convert('RGBA'))/255.
    big = image.shape[0]
    depth, used = np.full((big, big), -1e9), np.zeros((big, big, 1))
    fill(np.stack([t[:, 0]*big, (1-t[:, 1])*big], 1), np.zeros(len(t)), np.ones((len(t), 1)), tri, depth, used)
    alpha = image[..., 3]*(gaussian_filter(used[..., 0], 4) > .02)
    tone = linear(image[..., :3])@LUMA
    solid = alpha > .5
    near = distance_transform_edt(~solid, return_distances=False, return_indices=True)
    tone = tone[tuple(near)]/np.median(tone[solid])
    tone = tone/gaussian_filter(tone, big/24)**.6  # keep the strands, not the lamp
    both = Image.fromarray((np.stack([(tone*.5)**.5, alpha], -1).clip(0, 1)*255).astype(np.uint8), 'LA')
    both = np.asarray(both.resize((LOCK, LOCK), Image.LANCZOS))
    r, c = divmod(slot, 3)
    sheet[r*LOCK:(r+1)*LOCK, c*LOCK:(c+1)*LOCK] = both
    far = cluster(p, t, tri[:int(large.sum())*2])
    print('hair', name, len(p), 'points', len(tri), 'triangles', len(far), 'far')
    return p, n, shade, t, tri, far


def cluster(p, t, tri, cell=24.):
    """The same cards with one point per cell, for a head across the street."""
    key = np.concatenate([np.floor(p/cell), np.floor(t*5)], 1).astype(int)
    _, group = np.unique(key, axis=0, return_inverse=True)
    group = group.ravel()
    middle = np.stack([np.bincount(group, p[:, k])/np.bincount(group) for k in range(3)], 1)
    away = np.linalg.norm(p-middle[group], axis=1)
    order = np.lexsort((away, group))
    chosen = np.full(group.max()+1, -1)
    chosen[group[order[::-1]]] = order[::-1]
    out = chosen[group][tri]
    out = out[(out[:, 0] != out[:, 1]) & (out[:, 1] != out[:, 2]) & (out[:, 0] != out[:, 2])]
    return np.unique(out, axis=0)


def strands(sheet):
    """The last tile: combed hair for braids and knots, one repeat wide."""
    rng = np.random.default_rng(7)
    noise = rng.normal(size=(LOCK, LOCK))
    fine = gaussian_filter(noise, (60, .9), mode='wrap')
    locks = gaussian_filter(rng.normal(size=(LOCK, LOCK)), (110, 7), mode='wrap')
    tone = np.exp(.34*fine/fine.std()+.3*locks/locks.std())
    sheet[LOCK:, 2*LOCK:] = np.stack([((tone*.5)**.5).clip(0, 1)*255, np.full_like(tone, 255)], -1).astype(np.uint8)


def main(public):
    global LIDS, BODY_NOW
    bodies = [centred(compose(s)*100) for s in PERSONS]
    LIDS = lids(bodies[3])
    old, miss = photograph_places()
    print('photograph places off by', miss[tags == SKIN].max().round(4), 'lids', [(len(u), len(l)) for _, u, l in LIDS])
    ears = set(target('ears/l-ear-scale-incr')[0]) | set(target('ears/r-ear-scale-incr')[0])
    atlas = np.zeros((HIGH*TILE, WIDE*TILE, 4), np.uint8)
    units, lines, scalps, blink = [], [], [], []
    eyes = field('expression/units/asian/eye-left-closure', sides=True)
    for k, (spec, v) in enumerate(zip(PERSONS, bodies)):
        p = BODY_NOW = assemble(v)
        units.append(place(spec, p, p))
        tile, line = bake(k, spec, v, p, normals(p), old)
        lines.append(line)
        r, c = divmod(k, WIDE)
        atlas[r*TILE:(r+1)*TILE, c*TILE:(c+1)*TILE] = (tile*255+.5).clip(0, 255).astype(np.uint8)
        scalps.append(scalp(units[-1], ears))
        # The closing distance of narrower eyes differs from the base mesh.
        m = [LIDS[1][1][len(LIDS[1][1])//2], LIDS[1][2][len(LIDS[1][2])//2]]
        blink.append(float((v[m[0]]-v[m[1]])[1]/max(1., (eyes[m[1]]-eyes[m[0]])[1])))
    Image.fromarray(atlas).save(os.path.join(public, 'faces.webp'), quality=90, method=6, exact=True)
    units, scalps = np.array(units), np.array(scalps)

    X, scale = 'expression/units/asian/', np.array([1.06, .965, .94])/ADULT
    fields = [
        eyes,
        field(X+'mouth-open')*.62+field(X+'mouth-parling')*.5,
        field(X+'mouth-corner-puller')*.62,
        field(X+'mouth-pursing')*.62,
        field(X+'eyebrows-left-up', sides=True)+field(X+'eyebrows-left-extern-up', .5, sides=True),
    ]
    modes = [
        field('chin/chin-width-incr', .55)+field('head/head-square', .5),
        field('cheek/l-cheek-volume-incr', .7, sides=True)+field('head/head-fat-incr', .28),
        field('nose/nose-scale-horiz-incr', .6)+field('nose/nose-width2-incr', .3),
        field('nose/nose-hump-incr', .5)+field('nose/nose-scale-depth-incr', .35),
        field('mouth/mouth-upperlip-volume-incr', .5)+field('mouth/mouth-lowerlip-volume-incr', .5),
        field('ears/l-ear-wing-incr', .5, sides=True)+field('ears/l-ear-scale-incr', .5, sides=True),
        field('cheek/l-cheek-bones-incr', .8, sides=True),
        field('forehead/forehead-trans-forward', .4)+field('eyebrows/eyebrows-trans-forward', .5),
    ]
    deltas, modes = [np.array([assemble(bodies[3], f)*scale for f in group]) for group in (fields, modes)]

    blob, table = b'', {}

    def put(name, a, kind):
        nonlocal blob
        blob += b'\0'*(-len(blob) % 4)
        a = np.asarray(a)
        table[name] = [len(blob), a.size, kind]
        blob += a.astype({'u16': '<u2', 'i16': '<i2', 'i8': 'i1', 'u8': 'u1'}[kind]).tobytes()

    put('index', index, 'u16')
    put('coarse', coarse, 'u16')
    put('tag', tags, 'u8')
    seen = {}
    put('weld', [seen.setdefault(int(a), i) if a >= 0 else i for i, a in enumerate(source)], 'u16')
    put('uv', (coords*65535).round(), 'u16')
    put('color', paint, 'u8')
    put('positions', (units*64).round(), 'i16')
    limits = [20, 40, 20, 24, 12]
    for name, d, top in zip(['lid', 'jaw', 'smile', 'purse', 'brow'], deltas, limits):
        put(name, (d/top*127).round().clip(-127, 127), 'i8')
    put('modes', (modes*8).round().clip(-127, 127), 'i8')
    sheet = np.zeros((2*LOCK, 3*LOCK, 2), np.uint8)
    styles = {}
    for slot, (style, name, who) in enumerate(HAIR):
        body = assemble(bodies[who])
        p, n, shade, t, tri, far = hair(name, PERSONS[who], bodies[who], body, sheet, slot)
        styles[style] = dict(who=who, slot=slot)
        put(style+'Point', (p*64).round(), 'i16')
        put(style+'Normal', np.concatenate([n*127, shade[:, None]*127], 1).round(), 'i8')
        put(style+'UV', (t.clip(0, 1)*65535).round(), 'u16')
        put(style+'Index', tri, 'u16')
        put(style+'Far', far, 'u16')
    strands(sheet)
    Image.fromarray(sheet, 'LA').convert('RGBA').save(os.path.join(public, 'hair.webp'), quality=82, method=6, exact=True)
    put('scalps', (scalps*64).round(), 'u16')
    put('hairlines', (np.array(lines)*10000).round(), 'i16')
    head = json.dumps(dict(count=N, wide=WIDE, high=HIGH, azimuths=AZ, elevations=EL, limits=limits,
                           blink=np.round(blink, 3).tolist(), fine=FINE, hair=styles, table=table), separators=(',', ':')).encode()
    head += b' '*(-(len(head)+4) % 4)
    with open(os.path.join(public, 'heads.bin'), 'wb') as f:
        f.write(struct.pack('<I', len(head))+head+blob)
    print('heads.bin', len(blob)+len(head), 'faces.webp', os.path.getsize(os.path.join(public, 'faces.webp')),
          'hair.webp', os.path.getsize(os.path.join(public, 'hair.webp')))


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '../../public'))
