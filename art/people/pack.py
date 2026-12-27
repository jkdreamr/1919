"""Turn sewn clothes into meshes and one atlas for src/figure.js.

    HUMAN=<package>/assets python3 art/people/pack.py <cache> <public>

Every outfit is one mesh on the joints of the game's rig. Its folds are baked
as normals in the pose it was sewn in, so a light mesh is lit like the full
simulation at every distance.
"""
import json
import os
import struct
import sys

import numba as nb
import numpy as np
from PIL import Image
from scipy.spatial import cKDTree

import base
from base import BIND, ID, normals
from build import TRI, W, WARDROBE, sew

# The order of the matrices in src/figure.js. Hems are not bones of a body:
# the cloth before and behind the legs swings from the hips on its own.
RIG = ['pelvis', 'waist', 'chest', 'neck', 'head', 'clavL', 'clavR', 'armL', 'armR', 'foreL', 'foreR',
       'thighL', 'thighR', 'shinL', 'shinR', 'footL', 'footR', 'hemFL', 'hemFR', 'hemBL', 'hemBR', 'lowL', 'lowR']
AT = {n: i for i, n in enumerate(RIG)}
COAT, BOTTOM, TRIM, EDGE, SKIN, BELT = range(6)
LODS = 2, 4, 8

OUTFITS = {
    'villager': ('baji', 'jeogori'), 'worker': ('baji', 'belted'), 'elder': ('baji', 'durumagi'),
    'woman': ('chima', 'short'), 'soldier': ('breeches', 'tunic'), 'partisan': ('breeches', 'belted'),
    'boy': ('smallbaji', 'smalljeogori'), 'girl': ('smallchima', 'smallshort'),
}
UPPER = {'jeogori', 'belted', 'durumagi', 'short', 'tunic', 'smalljeogori', 'smallshort'}
SKIRTS = {'chima', 'smallchima'}


def smooth(x, a, b):
    t = np.clip((x-a)/(b-a), 0, 1)
    return t*t*(3-2*t)


BODY_W = np.zeros((len(W), len(RIG)))
for name, i in ID.items():
    BODY_W[:, AT[name.replace('hand', 'fore')]] += W[:, i]


def even(garment, w, rounds):
    """Spread weights along the threads, seams included."""
    a, b = garment.a, garment.b
    near = garment.rest < .02
    a, b = a[near], b[near]
    count = np.bincount(a, minlength=len(w))+np.bincount(b, minlength=len(w))
    for _ in range(rounds):
        s = np.zeros_like(w)
        np.add.at(s, a, w[b])
        np.add.at(s, b, w[a])
        w = .4*w+.6*s/count[:, None].clip(1)
    return w


def skin(garment, name):
    """Joint weights for each welded point."""
    body, x = garment.wearer.skin, garment.x
    limb = BODY_W[:, [AT[k+s] for k in ('arm', 'fore') for s in 'LR']].sum(1)
    out = np.zeros((garment.size, len(RIG)))
    for s in garment.sheets:
        ids = np.unique(garment.point[s.ids()])
        sleeve = s.name in ('left', 'right')
        # A sleeve follows its own arm. The body of a coat may not follow a hand beside it.
        side = 1 if s.name in ('left', 'legL') else -1
        own = limb > .1 if sleeve else limb < .5
        if sleeve or s.name.startswith('leg'):
            own &= (body[:, 0]*side > -.01) | (body[:, 1] > .05)
        if sleeve:
            own |= (np.abs(body[:, 0]) > .12) & (body[:, 1] > .38) & (body[:, 0]*side > 0)
        near, k = cKDTree(body[own]).query(x[ids], k=10)
        w = 1/(near+.012)**2
        found = np.einsum('nk,nkj->nj', w/w.sum(1, keepdims=True), BODY_W[own][k])
        first = out[ids].sum(1) == 0
        out[ids] = np.where(first[:, None], found, (out[ids]+found)/2)
    out = even(garment, out, 26 if name in UPPER else 14)
    y, px, pz = x[:, 1], x[:, 0], x[:, 2]
    arms = out[:, [AT[k+s] for k in ('arm', 'fore') for s in 'LR']].sum(1)
    if name in SKIRTS:
        hang = smooth(-y, -.03, .2)
        reach = smooth(-y, .36, .5)
    else:
        # Coat tails hang from the waist. The cloth round the legs does not know them.
        hang = smooth(-y, -.02, .11)*(name in UPPER)
        reach = smooth(-y, .38, .52)*(name in UPPER)
    hang = hang*np.where(arms > .3, 0, 1)
    if hang.any():
        left, front = smooth(px, -.11, .11), smooth(pz, -.09, .09)
        hem = np.zeros_like(out)
        for s, share in (('L', left), ('R', 1-left)):
            hem[:, AT['hemF'+s]] = share*front*(1-reach)
            hem[:, AT['low'+s]] = share*front*reach
            hem[:, AT['hemB'+s]] = share*(1-front)
        sleeves = np.unique(garment.point[np.concatenate(
            [s.ids().ravel() for s in garment.sheets if s.name in ('left', 'right')] or [np.zeros(0, int)])])
        hang[sleeves] = 0
        out = out*(1-hang[:, None])+hem*hang[:, None]
        out = even(garment, out, 6)
    return out/out.sum(1, keepdims=True)


def relax(garment, rounds=40):
    """The arms were sewn on out to the side. Bringing them down crumples the
    cloth where the sleeve is set in, finer than the light meshes can follow."""
    seam = np.zeros(garment.size, bool)
    for s in garment.sheets:
        if s.name in ('left', 'right'):
            seam[garment.point[s.ids()[:, 0]]] = True
    if not seam.any() or getattr(garment, 'relaxed', False):
        return
    garment.relaxed = True
    a, b = garment.a[garment.rest < .02], garment.b[garment.rest < .02]
    near = np.linalg.norm(garment.x-garment.x[seam][cKDTree(garment.x[seam]).query(garment.x)[1]], axis=1)
    share = .55*(1-smooth(near, .008, .05))[:, None]
    count = (np.bincount(a, minlength=garment.size)+np.bincount(b, minlength=garment.size))[:, None].clip(1)
    was = garment.x.copy()
    for _ in range(rounds):
        s = np.zeros_like(was)
        np.add.at(s, a, garment.x[b])
        np.add.at(s, b, garment.x[a])
        garment.x = garment.x*(1-share)+s/count*share
    # Smoothing shrinks. Push back out of the arm and the chest.
    body = garment.wearer.skin
    n = normals(body, TRI)
    _, k = cKDTree(body).query(garment.x)
    out = ((garment.x-body[k])*n[k]).sum(1)
    garment.x += n[k]*np.maximum(0, np.minimum(.006, .006-out))[:, None]*(share > .01)


def four(w):
    """The four strongest joints, as bytes that add up to 255."""
    index = np.argsort(-w, 1)[:, :4]
    top = np.take_along_axis(w, index, 1)
    top /= top.sum(1, keepdims=True)
    bytes_ = np.floor(top*255).astype(int)
    bytes_[:, 0] += 255-bytes_.sum(1)
    return index.astype(np.uint8), bytes_.astype(np.uint8)


@nb.njit(cache=True)
def stamp(grid, low, cell, p, tri):
    for t in range(len(tri)):
        a, b, c = p[tri[t, 0]], p[tri[t, 1]], p[tri[t, 2]]
        n = int(max(np.abs(b-a).max(), np.abs(c-a).max(), np.abs(c-b).max())/cell)+2
        for i in range(n+1):
            for j in range(n+1-i):
                q = a+(b-a)*(i/n)+(c-a)*(j/n)
                k = ((q-low)/cell).astype(np.int64)
                grid[k[0], k[1], k[2]] = 1


@nb.njit(cache=True)
def open_sky(p, n, grid, low, cell, rays, reach):
    """How much of the sky and the ground each point sees past the clothes."""
    out = np.zeros(len(p))
    steps = int(reach/cell)
    for i in range(len(p)):
        seen = total = 0.
        for r in range(len(rays)):
            d = rays[r]
            facing = d[0]*n[i, 0]+d[1]*n[i, 1]+d[2]*n[i, 2]
            if facing <= .05:
                continue
            total += facing
            free = 1.
            for s in range(2, steps):
                q0 = int((p[i, 0]+n[i, 0]*cell*.9+d[0]*s*cell-low[0])/cell)
                q1 = int((p[i, 1]+n[i, 1]*cell*.9+d[1]*s*cell-low[1])/cell)
                q2 = int((p[i, 2]+n[i, 2]*cell*.9+d[2]*s*cell-low[2])/cell)
                if q0 < 0 or q1 < 0 or q2 < 0 or q0 >= grid.shape[0] or q1 >= grid.shape[1] or q2 >= grid.shape[2]:
                    break
                if grid[q0, q1, q2]:
                    free = (s/steps)**.7*.8
                    break
            seen += facing*free
        out[i] = seen/max(total, 1e-6)
    return out


def sphere(n):
    k = np.arange(n)+.5
    y, a = 1-2*k/n, np.pi*(1+5**.5)*k
    r = np.sqrt(1-y*y)
    return np.stack([np.cos(a)*r, y, np.sin(a)*r], 1)


class Sky:
    CELL = .009

    def __init__(self, shapes):
        points = np.concatenate([p for p, _ in shapes])
        self.low = points.min(0)-.05
        self.grid = np.zeros(np.ceil((points.max(0)+.05-self.low)/self.CELL).astype(int)+1, np.uint8)
        for p, tri in shapes:
            stamp(self.grid, self.low, self.CELL, p, tri)

    def at(self, p, n):
        return open_sky(p, n, self.grid, self.low, self.CELL, sphere(96), .26)


class Mesh:
    """Points, joints, colours and the index lists of three levels of detail."""
    def __init__(self):
        self.p, self.n, self.w, self.uv, self.dye, self.shade = [], [], [], [], [], []
        self.index = [[] for _ in LODS]
        self.count = 0

    def add(self, p, n, w, dye, shade=None, uv=None, index=()):
        k = len(p)
        self.p.append(p), self.n.append(n), self.w.append(w)
        self.uv.append(np.zeros((k, 2)) if uv is None else uv)
        self.dye.append(np.broadcast_to(np.asarray(dye), k).astype(np.uint8))
        self.shade.append(np.ones(k) if shade is None else shade)
        for level, tri in enumerate(index):
            if tri is not None:
                self.index[level].append(np.asarray(tri)+self.count)
        self.count += k

    def done(self):
        p, n, w, uv, dye, shade = (np.concatenate(getattr(self, k)) for k in ('p', 'n', 'w', 'uv', 'dye', 'shade'))
        lists = [np.concatenate(i) for i in self.index]
        # Fine levels first, so the buffers hold only what some level uses.
        used = np.unique(np.concatenate([i.ravel() for i in lists]))
        new = np.full(len(p), -1)
        new[used] = np.arange(len(used))
        return dict(p=p[used], n=n[used], w=w[used], uv=uv[used], dye=dye[used], shade=shade[used],
                    index=[new[i] for i in lists])


def ribbon(cloth, path, widths, thick, face, crown=0.):
    """A band sewn along a path. path: points and the outward normal at each.
    face(u) is not used for flat bands; crown lifts the middle."""
    p, out = path
    t = np.gradient(p, axis=0)
    t /= np.linalg.norm(t, axis=1, keepdims=True).clip(1e-9)
    side = np.cross(out, t)
    side /= np.linalg.norm(side, axis=1, keepdims=True).clip(1e-9)
    low, high = widths
    rows = []
    for u, lift in ((0, 0), (.04, 1), (.5, 1+crown), (.96, 1), (1, 0)):
        at = low+(high-low)*u
        rows.append(p+side*np.asarray(at)[..., None]+out*(thick*lift))
    grid = np.stack(rows, 1)
    ids = np.arange(grid.shape[0]*grid.shape[1]).reshape(grid.shape[:2])
    a, b, c, d = ids[:-1, :-1].ravel(), ids[1:, :-1].ravel(), ids[1:, 1:].ravel(), ids[:-1, 1:].ravel()
    tri = np.concatenate([np.stack([a, b, d], 1), np.stack([b, c, d], 1)])
    q = grid.reshape(-1, 3)
    n = normals(q, tri)
    if (n*np.repeat(out, 5, 0)).sum() < 0:
        tri, n = tri[:, ::-1], -n
    return q, n, tri


class Surface:
    """Where the cloth is, for things that lie on it."""
    def __init__(self, garment, sheets):
        ids = np.concatenate([s.ids().ravel() for s in garment.sheets if s.name in sheets])
        self.points, self.welded = garment.points[ids], garment.point[ids]
        self.normals = normals(garment.points, garment.triangles(), garment.point)[ids]
        self.tree = cKDTree(self.points)

    def drop(self, p, ahead=1):
        """Move points along z onto the front (or back) of the cloth."""
        on = self.normals[:, 2]*ahead > .05
        q, n = self.points[on], self.normals[on]
        d, k = cKDTree(q[:, :2]).query(p[:, :2], k=8)
        w = 1/(d+.002)**2
        w /= w.sum(1, keepdims=True)
        out = np.c_[p[:, :2], (q[k][:, :, 2]*w).sum(1)]
        normal = (n[k]*w[..., None]).sum(1)
        return out, normal/np.linalg.norm(normal, axis=1, keepdims=True)

    def weights(self, p, table):
        _, k = self.tree.query(p, k=4)
        return table[self.welded[k]].mean(1)


def curve(points, n):
    """An even, rounded path through a few points."""
    from scipy.interpolate import PchipInterpolator
    points = np.asarray(points, float)
    t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(points, axis=0), axis=1))]
    return PchipInterpolator(t, points)(np.linspace(0, t[-1], n))


def soft(x, rounds=3):
    for _ in range(rounds):
        x = np.concatenate([x[:1], (x[:-2]+2*x[1:-1]+x[2:])/4, x[-1:]])
    return x


def collar(mesh, garment, table, sky, kind):
    """The band round the neck, its white edge, and the ties that close it."""
    front, back = garment.sheets[0], garment.sheets[1]
    neck = garment.measure['neck']
    rows = np.abs(front.flat[:, 0, 0]) <= neck+1e-6
    P = garment.points
    N = normals(P, garment.triangles(), garment.point)
    f, b = front.ids()[rows, 0], back.ids()[rows, 0]
    centre = len(f)//2
    cloth = Surface(garment, ('front', 'back'))
    small = garment.wearer.name == 'child'
    if kind == 'tunic':
        # A standing collar, hooked in front.
        ring = np.r_[f[centre:], b[::-1][1:], f[1:centre+1]]
        path = soft(P[ring], 6)
        middle = path.mean(0)
        out = (path-middle)*[1, 0, 1]
        out /= np.linalg.norm(out, axis=1, keepdims=True).clip(1e-9)
        path = middle+(path-middle)*[.86, .55, .86]+[0, .006, 0]
        q, n, tri = ribbon(None, (path, out), (-.004, .034), .004, None)
        mesh.add(q, n, cloth.weights(q, table), TRIM, sky.at(q, n), index=(tri, tri, tri))
        return cloth
    # From the tie on the right breast, up round the nape, down inside the left.
    reach = .72 if small else 1
    apex = P[f[centre]]
    left = [P[i] for i in f[::-1][:centre-2:2]]
    nape = [P[i] for i in b[1:-1:2]]
    right = [P[i] for i in f[:centre-1:2]]
    end = np.array([-.118*reach, garment.measure['close'], 0])
    # One side runs on over the other to the tie.
    over = curve([left[0]]+left[1:]+[apex*[1, 1, 1]+[-.012, -.02, 0], end], 34)
    path = np.concatenate([right[::-1][-0:][::-1][::-1], nape, left])
    lap = []
    for part, ahead in ((curve([apex+[.02, -.045, 0]]+right[::-1], 18), 1), (over, 1)):
        q, n = cloth.drop(part, ahead)
        high = smooth(part[:, 1], .43, .5)[:, None]
        # Over the shoulder the band follows the seam, not the front of the cloth.
        q, n = part*high+q*(1-high), soft(n, 4)
        lap.append((q, n))
    behind = curve(nape, 14)
    centre3 = np.array([0, behind[:, 1].mean()-.1, .02])
    nb_ = behind-centre3
    nb_ /= np.linalg.norm(nb_, axis=1, keepdims=True)
    path = np.concatenate([lap[0][0], behind, lap[1][0]])
    out = np.concatenate([lap[0][1], nb_, lap[1][1]])
    keep = np.r_[True, np.linalg.norm(np.diff(path, axis=0), axis=1) > .003]
    path, out = soft(path[keep], 5), soft(out[keep], 6)
    out /= np.linalg.norm(out, axis=1, keepdims=True)
    path = path+out*.0055
    size = .8 if small else 1
    for widths, thick, dye in (((-.006*size, .037*size), .0035, COAT), ((-.013*size, .012*size), .0055, EDGE)):
        q, n, tri = ribbon(None, (path, out), widths, thick, None)
        mesh.add(q, n, cloth.weights(q, table), dye, sky.at(q, n), index=(tri, tri, tri))
    if kind != 'belted':
        ties(mesh, cloth, table, sky, cloth.drop(end[None], 1), small, kind)
    return cloth


def ties(mesh, cloth, table, sky, knot, small, kind):
    """Goreum: one loop, two tails, all of it hanging from the knot."""
    at, out = knot[0][0]+knot[1][0]*.012, knot[1][0]
    size = .75 if small else 1
    long = {'short': .4, 'smallshort': .3}.get(kind, .27)
    wide = .028*size if kind in ('short', 'smallshort') else .02*size
    parts = [
        [[0, 0, .002], [.03, .004, .012], [.062, -.012, .015], [.078, -.034, .012], [.056, -.036, .02], [.012, -.01, .016]],
        [[0, 0, 0], [-.004, -.03, .008], [-.012, -.12, .004], [-.02, -long, .002]],
        [[0, 0, .003], [.012, -.03, .012], [.022, -.13, .007], [.024, -long*.88, .004]]]
    for k, part in enumerate(parts):
        p = curve(np.array(part)*size+[at[0], at[1], 0], 20 if k else 24)
        lie, n = cloth.drop(p, 1)
        lift = curve(np.c_[np.array(part)[:, 2], np.zeros((len(part), 2))], len(p))[:, 0]
        # Below the hem of the jacket the tails hang from its edge.
        p[:, 2] = np.maximum(lie[:, 2], at[2]-.03)+.006+lift
        n = soft(n, 8)
        t = np.linspace(0, 1, len(p))
        width = wide*(.55+.45*smooth(t, 0, .25))*(1 if k else .72)
        q, m, tri = ribbon(None, (soft(p, 2), n), (-width, width), .0025, None, .8)
        w = cloth.weights(np.repeat(np.minimum(p, [9, 9, 9]), 5, 0), table)
        mesh.add(q, m, w, TRIM, sky.at(q, m), index=(tri, tri, None))
    q, n, tri = ribbon(None, (at+np.array([[-.004, .017, .006], [0, .006, .013], [.001, -.007, .013], [0, -.018, .006]])*size,
                              np.repeat(out[None], 4, 0)), (-.013*size, .013*size), .004, None, 1.)
    mesh.add(q, n, cloth.weights(q, table), TRIM, sky.at(q, n), index=(tri, tri, None))


def belt(mesh, garment, table, sky, height, wide, dye, knot):
    """A band round the waist, over the folds it gathers."""
    cloth = Surface(garment, ('front', 'back'))
    # A belt goes with the hips, whatever the arm beside it does.
    table = table.copy()
    table[:, [AT[k+s] for k in ('arm', 'fore', 'clav') for s in 'LR']] = 0
    table /= table.sum(1, keepdims=True).clip(1e-6)
    centre, radius = base.outline(garment.points[np.unique(np.concatenate(
        [s.ids().ravel() for s in garment.sheets if s.name in ('front', 'back')]))], height, room=.003)
    a = np.linspace(0, 2*np.pi, 41)
    r = np.interp(a, np.arange(len(radius)+1)/len(radius)*2*np.pi, np.r_[radius, radius[0]])
    r = np.r_[soft(r, 2)[:-1], soft(r, 2)[0]]
    out = np.stack([np.sin(a), 0*a, np.cos(a)], 1)
    p = np.stack([centre[0]+np.sin(a)*r, height+.004*np.sin(a*2+1), centre[1]+np.cos(a)*r], 1)
    q, n, tri = ribbon(None, (p, out), (-wide/2, wide/2), .004, None, .3)
    mesh.add(q, n, cloth.weights(q, table), dye, sky.at(q, n), index=(tri, tri, tri))
    if knot:
        at = np.array([-.07, height, 0])
        front = p[np.argmin(np.abs(p[:, 0]+.07)+9*(p[:, 2] < 0))]
        for k, end in enumerate(([-.012, -.19, .002], [.018, -.15, .004])):
            path = curve(np.array([[0, .012, .004], [0, -.012, .014], [end[0]*.5, -.07, .01], end])+[at[0], at[1], front[2]], 14)
            normal = np.repeat([[-.3, 0, .95]], 14, 0)
            q, n, tri = ribbon(None, (path, normal), (-.019, .019), .003, None, .6)
            mesh.add(q, n, cloth.weights(np.repeat(np.maximum(path, [-9, height-.05, -9]), 5, 0), table), dye, sky.at(q, n), index=(tri, tri, None))


def bare(mesh, wearer, sky, chest):
    """The skin an open collar and a loose cuff show."""
    p = wearer.skin
    n = normals(p, TRI)
    fore = BODY_W[:, [AT['foreL'], AT['foreR']]].sum(1) > .6
    down = np.minimum(np.linalg.norm(p-BIND['foreL'][:3, 3], axis=1), np.linalg.norm(p-BIND['foreR'][:3, 3], axis=1))
    throat = (p[:, 1] > chest) & (p[:, 1] < .55) & (np.abs(p[:, 0]) < .115) & (p[:, 1]-.2*np.abs(p[:, 0]) < .51)
    wrist = fore & (down > .13) & (down < base.WRIST+.012)
    on = throat | wrist
    tri = TRI[on[TRI].all(1)]
    # Under the cloth by a hair, so that it never shows through a thin fold.
    # It sinks under the neck of the head, which turns by itself.
    sink = np.where(p[:, 1] < .455, .004, .004+.012*smooth(p[:, 1], .455, .5))*~wrist
    mesh.add(p-n*sink[:, None], n, BODY_W, SKIN, sky.at(p, n), index=(tri, tri, tri))


class Atlas:
    """Rectangles of cloth, packed in shelves."""
    def __init__(self, width):
        self.width, self.x, self.y, self.shelf, self.tiles = width, 0, 0, 0, []

    def add(self, tile):
        h, w = tile.shape[:2]
        if self.x+w > self.width:
            self.x, self.y, self.shelf = 0, self.y+self.shelf, 0
        at = self.x, self.y
        self.tiles.append((at, tile))
        self.x += w
        self.shelf = max(self.shelf, h)
        return at

    def image(self):
        out = np.zeros((self.y+self.shelf, self.width, 3), np.uint8)+128
        for (x, y), t in self.tiles:
            out[y:y+t.shape[0], x:x+t.shape[1]] = t
        return out


TEXELS, PAD = 2, 2


def tile(value, turned):
    """Enlarge a grid of threads smoothly and add a gutter."""
    from scipy.ndimage import zoom
    h, w = value.shape[:2]
    big = zoom(value, (((h-1)*TEXELS+1)/h, ((w-1)*TEXELS+1)/w, 1), order=3, mode='nearest', grid_mode=False)
    big = np.pad(big, ((PAD, PAD), (PAD, PAD), (0, 0)), 'edge')
    return big.transpose(1, 0, 2) if turned else big


def sheet_mesh(mesh, atlas, garment, name, table, sky, dye, unseen=None):
    P = garment.points
    tri = garment.triangles()
    N = normals(P, tri, garment.point)
    coarse = normals(garment.x, garment.point[garment.triangles(4)])
    shade = sky.at(garment.x+0, np.nan_to_num(normals(garment.x, garment.point[tri])))
    shade = even(garment, shade[:, None], 2)[:, 0]
    for s in garment.sheets:
        ids = s.ids()
        # The length of the baked normal carries how much sky the cloth sees.
        value = N[ids]*(.3+.7*shade[garment.point[ids]].clip(0, 1))[..., None]
        turned = ids.shape[0] < ids.shape[1]
        t = tile(value, turned)
        x, y = atlas.add(np.round(t.clip(-1, 1)*127+128).clip(0, 255).astype(np.uint8))
        i, j = np.meshgrid(np.arange(ids.shape[0]), np.arange(ids.shape[1]), indexing='ij')
        u, v = (i, j) if turned else (j, i)
        uv = np.stack([x+PAD+u*TEXELS+.5, y+PAD+v*TEXELS+.5], -1).reshape(-1, 2).astype(float)
        index = []
        for stride in LODS:
            g = np.arange(ids.size).reshape(ids.shape)[::stride, ::stride]
            a, b, c, d = g[:-1, :-1].ravel(), g[1:, :-1].ravel(), g[1:, 1:].ravel(), g[:-1, 1:].ravel()
            f = np.concatenate([np.stack([a, d, b], 1), np.stack([b, d, c], 1)])
            f = f[:, ::-1] if getattr(s, 'flip', False) else f
            q = P[ids.ravel()]
            flat = np.linalg.norm(np.cross(q[f[:, 1]]-q[f[:, 0]], q[f[:, 2]]-q[f[:, 0]]), axis=1) > 1e-8
            if unseen is not None:
                flat &= ~unseen[ids.ravel()[f]].all(1)
            index.append(f[flat])
        point = garment.point[ids.ravel()]
        mesh.add(P[ids.ravel()], N[ids.ravel()], table[point], dye, shade[point], uv, index)


def hidden(low, high):
    """Points of the lower garment that nobody sees under the upper one."""
    p, q = low.points, high.points[np.concatenate([s.ids().ravel() for s in high.sheets if s.name in ('front', 'back')])]
    turn = lambda v: np.floor((np.arctan2(v[:, 0], v[:, 2])/(2*np.pi) % 1)*24).astype(int) % 24
    hem = np.full(24, 9.)
    np.minimum.at(hem, turn(q), q[:, 1])
    hem = np.maximum(hem, np.maximum(np.roll(hem, 1), np.roll(hem, -1)))
    return p[:, 1] > np.maximum(hem[turn(p)]+.05, .02)


def depth(garment):
    """How far the cloth stands before and behind the spine, on a 1 cm grid."""
    x, y = np.arange(-.3, .301, .01), np.arange(-.3, .561, .01)
    at = np.stack(np.meshgrid(x, y, [0.], indexing='ij'), -1).reshape(-1, 3)
    cloth = Surface(garment, ('front', 'back'))
    return np.stack([cloth.drop(at, k)[0][:, 2] for k in (1, -1)]).reshape(2, len(x), len(y))


def main(cache, public, only=None):
    atlas, meshes, maps = Atlas(1024), {}, {}
    table, sheets = {}, {}
    for outfit, (low, high) in OUTFITS.items():
        if only and outfit not in only:
            continue
        below, above = sew(low, cache), sew(high, cache)
        relax(above)
        above.measure['close'] = {'short': .3, 'smallshort': .3, 'smalljeogori': .28}.get(high, .265)
        wearer = above.wearer
        sky = Sky([(wearer.skin, TRI), (below.points, below.triangles(2)), (above.points, above.triangles(2))])
        mesh = Mesh()
        for g, name, dye in ((below, low, BOTTOM), (above, high, COAT)):
            w = skin(g, name)
            sheet_mesh(mesh, atlas, g, name, w, sky, dye, hidden(below, above) if g is below else None)
        kind = {'smalljeogori': 'jeogori', 'elder': 'durumagi'}.get(high, high)
        collar(mesh, above, w, sky, kind)
        if high == 'belted':
            belt(mesh, above, w, sky, .12, .05, TRIM, True)
        if high == 'tunic':
            belt(mesh, above, w, sky, .12, .045, BELT, False)
        bare(mesh, wearer, sky, .27 if high in ('short', 'smallshort') else .33)
        meshes[outfit] = mesh.done()
        maps[outfit] = depth(above)
        print(outfit, len(meshes[outfit]['p']), 'points', [len(i) for i in meshes[outfit]['index']], 'triangles', flush=True)
    image = atlas.image()
    size = 1024 if image.shape[0] <= 1024 else 2048
    full = np.zeros((size, 1024, 3), np.uint8)+128
    full[:image.shape[0]] = image
    Image.fromarray(full).save(os.path.join(public, 'figures.webp'), lossless=True, quality=90, method=6, exact=True)
    write(os.path.join(public, 'figures.bin'), meshes, maps, full.shape)
    return meshes, full


def write(path, meshes, maps, shape):
    """A length, a JSON header, then arrays on 4-byte boundaries."""
    blob, table = bytearray(), {}

    def put(a):
        at = len(blob)
        blob.extend(a.tobytes())
        blob.extend(b'\0'*(-len(blob) % 4))
        return [at, int(a.size)]
    for name, m in meshes.items():
        joints, share = four(m['w'])
        uv = m['uv']/[shape[1], shape[0]]
        table[name] = dict(
            points=len(m['p']),
            position=put(np.round(m['p']/1.25*32767).astype('<i2')),
            normal=put(np.round(np.c_[m['n'], np.zeros(len(m['n']))]*127).astype('i1')),
            joints=put(joints), share=put(share),
            uv=put(np.round(uv*65535).astype('<u2')),
            look=put(np.stack([m['dye'], np.round(m['shade'].clip(0, 1)*255)], 1).astype('u1')),
            index=[put(i.ravel().astype('<u2')) for i in m['index']],
            depth=put(np.round(maps[name]*1e4).astype('<i2')))
    bind = {}
    for n in RIG:
        joint = BIND.get(n)
        if joint is None:
            side = 1 if n[-1] == 'L' else -1
            joint = base.matrix(np.eye(3), [side*.089, -.41 if n.startswith('low') else 0, 0])
        bind[n] = np.linalg.inv(joint).T.ravel().round(6).tolist()
    head = json.dumps(dict(rig=RIG, unbind=[bind[n] for n in RIG], outfits=table)).encode()
    head += b' '*(-len(head)-4 & 3)
    with open(path, 'wb') as f:
        f.write(struct.pack('<I', len(head))+head+blob)
    print(path, os.path.getsize(path), 'bytes')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], sys.argv[3].split(',') if len(sys.argv) > 3 else None)
