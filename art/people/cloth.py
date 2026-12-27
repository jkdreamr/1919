"""Cloth that is cut flat, sewn round a body and left to fall.

Every piece is a grid of threads with a flat pattern. Its edges keep the
lengths they have on the cutting table, so folds come from the cut and gravity.
"""
import numba as nb
import numpy as np
from scipy.spatial import cKDTree

import base

CELL = .01


class Solid:
    """Signed distance around one rigid part of the body, in its joint's space."""
    def __init__(self, joint, points, normal, room=.05, thin=False):
        self.joint = joint
        self.low = points.min(0)-room
        shape = np.ceil((points.max(0)+room-self.low)/CELL).astype(int)+1
        axes = [self.low[k]+np.arange(shape[k])*CELL for k in range(3)]
        cells = np.stack(np.meshgrid(*axes, indexing='ij'), -1).reshape(-1, 3)
        near, index = cKDTree(points).query(cells, k=4)
        w = 1/(near+.002)**2
        w /= w.sum(1, keepdims=True)
        plane = (np.einsum('nkj,nkj->nk', cells[:, None]-points[index], normal[index])*w).sum(1)
        far = near[:, 0]
        # The tangent plane close by, the true distance further out.
        d = np.where(far < .02, plane, np.sign(plane)*np.maximum(np.abs(plane), far*.92))
        # A limb was cut off here. Beyond the cut there is no inside.
        beside = np.sqrt(np.maximum(0, far**2-plane**2))
        d = np.where(beside > .45*far+.012, far, d)
        if thin:
            # Clothing is a sheet with open edges, not a body with an inside.
            d = np.where((np.abs(plane) < .022) & (beside < .012), plane, 1.)
        self.grid = d.reshape(shape).astype(np.float32)


def solids(points, tri, weight, pieces, bind=base.BIND):
    """pieces: {joint: [joints whose skin belongs to it]}"""
    n = base.normals(points, tri)
    out = []
    for joint, owned in pieces.items():
        on = weight[:, [base.ID[o] for o in owned]].sum(1) > .3
        inverse = np.linalg.inv(bind[joint])
        p = points[on]@inverse[:3, :3].T+inverse[:3, 3]
        out.append(Solid(joint, p, n[on]@inverse[:3, :3].T))
    return out


class Sheet:
    """A grid of (nu+1) x (nv+1) threads. flat gives pattern metres."""
    def __init__(self, name, flat, start):
        self.name, self.flat, self.start = name, flat, start
        self.nu, self.nv = flat.shape[0]-1, flat.shape[1]-1

    def ids(self):
        return self.first+np.arange((self.nu+1)*(self.nv+1)).reshape(self.nu+1, self.nv+1)


@nb.njit(cache=True)
def relax(x, w, a, b, rest, stiff, order):
    for k in order:
        i, j = a[k], b[k]
        dx, dy, dz = x[j, 0]-x[i, 0], x[j, 1]-x[i, 1], x[j, 2]-x[i, 2]
        length = (dx*dx+dy*dy+dz*dz)**.5
        total = w[i]+w[j]
        if length < 1e-9 or total == 0:
            continue
        gap = length-rest[k]
        # Threads pull hard and push back softly. That is why cloth folds.
        s = stiff[k]*(1. if gap > 0 else .35)*gap/(length*total)
        x[i, 0] += w[i]*s*dx
        x[i, 1] += w[i]*s*dy
        x[i, 2] += w[i]*s*dz
        x[j, 0] -= w[j]*s*dx
        x[j, 1] -= w[j]*s*dy
        x[j, 2] -= w[j]*s*dz


@nb.njit(cache=True)
def strings(x, w, a, b, longest):
    """Hanging cloth hardly stretches: nothing gets further from its band than
    the cloth between them is long."""
    for k in range(len(a)):
        i, j = a[k], b[k]
        d0, d1, d2 = x[j, 0]-x[i, 0], x[j, 1]-x[i, 1], x[j, 2]-x[i, 2]
        d = (d0*d0+d1*d1+d2*d2)**.5
        if d > longest[k] and w[j] > 0:
            s = longest[k]/d
            x[j, 0], x[j, 1], x[j, 2] = x[i, 0]+d0*s, x[i, 1]+d1*s, x[i, 2]+d2*s


@nb.njit(cache=True)
def sample(grid, x, y, z):
    i, j, k = int(x), int(y), int(z)
    if x < 0 or y < 0 or z < 0 or i >= grid.shape[0]-1 or j >= grid.shape[1]-1 or k >= grid.shape[2]-1:
        return 1.
    u, v, w = x-i, y-j, z-k
    c = 0.
    for a in range(2):
        for b in range(2):
            for d in range(2):
                c += grid[i+a, j+b, k+d]*(u if a else 1-u)*(v if b else 1-v)*(w if d else 1-w)
    return c


@nb.njit(cache=True)
def rest_on(x, old, w, grid, low, r, t, gap, grip):
    """Push points out of one solid. r and t place the solid in the world."""
    for i in range(len(x)):
        if w[i] == 0:
            continue
        p0, p1, p2 = x[i, 0]-t[0], x[i, 1]-t[1], x[i, 2]-t[2]
        q0 = (r[0, 0]*p0+r[1, 0]*p1+r[2, 0]*p2-low[0])/CELL
        q1 = (r[0, 1]*p0+r[1, 1]*p1+r[2, 1]*p2-low[1])/CELL
        q2 = (r[0, 2]*p0+r[1, 2]*p1+r[2, 2]*p2-low[2])/CELL
        d = sample(grid, q0, q1, q2)
        if d >= gap[i]:
            continue
        g0 = sample(grid, q0+1, q1, q2)-sample(grid, q0-1, q1, q2)
        g1 = sample(grid, q0, q1+1, q2)-sample(grid, q0, q1-1, q2)
        g2 = sample(grid, q0, q1, q2+1)-sample(grid, q0, q1, q2-1)
        size = (g0*g0+g1*g1+g2*g2)**.5
        if size < 1e-6:
            continue
        g0, g1, g2 = g0/size, g1/size, g2/size
        n0 = r[0, 0]*g0+r[0, 1]*g1+r[0, 2]*g2
        n1 = r[1, 0]*g0+r[1, 1]*g1+r[1, 2]*g2
        n2 = r[2, 0]*g0+r[2, 1]*g1+r[2, 2]*g2
        push = min(gap[i]-d, .01)
        x[i, 0] += push*n0
        x[i, 1] += push*n1
        x[i, 2] += push*n2
        # Cloth clings to what it lies on.
        m0, m1, m2 = x[i, 0]-old[i, 0], x[i, 1]-old[i, 1], x[i, 2]-old[i, 2]
        along = m0*n0+m1*n1+m2*n2
        x[i, 0] -= grip*(m0-along*n0)
        x[i, 1] -= grip*(m1-along*n1)
        x[i, 2] -= grip*(m2-along*n2)


@nb.njit(cache=True)
def apart(x, w, piece, near, size):
    """Keep two layers of cloth from sinking into each other."""
    n = len(x)
    low0, low1, low2 = x[:, 0].min(), x[:, 1].min(), x[:, 2].min()
    k0 = int((x[:, 0].max()-low0)/size)+2
    k1 = int((x[:, 1].max()-low1)/size)+2
    k2 = int((x[:, 2].max()-low2)/size)+2
    head = np.full(k0*k1*k2, -1, np.int64)
    chain = np.full(n, -1, np.int64)
    for i in range(n):
        c0, c1, c2 = int((x[i, 0]-low0)/size), int((x[i, 1]-low1)/size), int((x[i, 2]-low2)/size)
        for a in range(max(0, c0-1), min(k0, c0+2)):
            for b in range(max(0, c1-1), min(k1, c1+2)):
                for c in range(max(0, c2-1), min(k2, c2+2)):
                    j = head[(a*k1+b)*k2+c]
                    while j >= 0:
                        if piece[i] != piece[j] and piece[i] >= 0 and piece[j] >= 0:
                            d0, d1, d2 = x[i, 0]-x[j, 0], x[i, 1]-x[j, 1], x[i, 2]-x[j, 2]
                            d = (d0*d0+d1*d1+d2*d2)**.5
                            total = w[i]+w[j]
                            if 1e-7 < d < near and total > 0:
                                s = .4*(near-d)/(d*total)
                                x[i, 0] += w[i]*s*d0
                                x[i, 1] += w[i]*s*d1
                                x[i, 2] += w[i]*s*d2
                                x[j, 0] -= w[j]*s*d0
                                x[j, 1] -= w[j]*s*d1
                                x[j, 2] -= w[j]*s*d2
                        j = chain[j]
        cell = (c0*k1+c1)*k2+c2
        chain[i] = head[cell]
        head[cell] = i


class Garment:
    def __init__(self, sheets, sewn, stiffness=.12, seed=1):
        self.sheets = sheets
        first = 0
        for s in sheets:
            s.first = first
            first += (s.nu+1)*(s.nv+1)
        self.count = first
        a, b, rest, stiff = [], [], [], []

        def tie(i, j, p, q, k):
            a.append(i.ravel()), b.append(j.ravel())
            rest.append(np.linalg.norm(p-q, axis=-1).ravel())
            stiff.append(np.full(i.size, k))
        for s in sheets:
            g, f = s.ids(), s.flat
            bend = getattr(s, 'stiffness', stiffness)
            tie(g[1:], g[:-1], f[1:], f[:-1], 1.)
            tie(g[:, 1:], g[:, :-1], f[:, 1:], f[:, :-1], 1.)
            tie(g[1:, 1:], g[:-1, :-1], f[1:, 1:], f[:-1, :-1], .3)
            tie(g[1:, :-1], g[:-1, 1:], f[1:, :-1], f[:-1, 1:], .3)
            tie(g[2:], g[:-2], f[2:], f[:-2], bend)
            tie(g[:, 2:], g[:, :-2], f[:, 2:], f[:, :-2], bend)
            tie(g[4:], g[:-4], f[4:], f[:-4], bend*.3)
            tie(g[:, 4:], g[:, :-4], f[:, 4:], f[:, :-4], bend*.3)
        self.sewn = [(np.asarray(i).ravel(), np.asarray(j).ravel()) for i, j in sewn]
        self.piece = np.concatenate([np.full((s.nu+1)*(s.nv+1), getattr(s, 'layer', i)) for i, s in enumerate(sheets)])
        # Cloth beside a seam lies against its neighbour and may not push it off.
        for i, j in self.sewn:
            for s in sheets:
                g = s.ids()
                at = np.isin(g, i) | np.isin(g, j)
                for _ in range(4):
                    at[1:] |= at[:-1].copy()
                    at[:-1] |= at[1:].copy()
                    at[:, 1:] |= at[:, :-1].copy()
                    at[:, :-1] |= at[:, 1:].copy()
                self.piece[g[at]] = -1
        # A seam makes one point of two. Everything below counts these points.
        self.point = self.weld()
        self.size = self.point.max()+1
        share = np.bincount(self.point, minlength=self.size)
        gather = lambda values: np.stack([np.bincount(self.point, v, self.size)/share for v in values.T], 1)
        self.x = gather(np.concatenate([s.start.reshape(-1, 3) for s in sheets]).astype(float))
        piece = np.full(self.size, -2)
        np.maximum.at(piece, self.point, self.piece)
        piece[self.point[self.piece < 0]] = -1
        self.piece = piece
        self.a, self.b = self.point[np.concatenate(a)], self.point[np.concatenate(b)]
        self.rest, self.stiff = np.concatenate(rest), np.concatenate(stiff)
        self.w = np.ones(self.size)
        self.gap = np.full(self.size, .005)
        self.hang = None
        self.meets = {}
        rng = np.random.default_rng(seed)
        self.order = rng.permutation(len(self.a))
        self.x += rng.normal(0, .0004, self.x.shape)
        self.v = np.zeros_like(self.x)

    def pin(self, ids, at=None):
        ids = self.point[np.asarray(ids).ravel()]
        self.w[ids] = 0
        if at is not None:
            self.x[ids] = at.reshape(-1, 3)
        # Tie every thread below to the point of the band it hangs from.
        a, b, longest = [], [], []
        for s in self.sheets:
            g = self.point[s.ids()]
            if not (self.w[g[:, 0]] == 0).all():
                continue
            run = np.cumsum(np.linalg.norm(np.diff(s.flat, axis=1), axis=2), axis=1)
            for n in range(1, s.nv+1):
                a.append(g[:, 0]), b.append(g[:, n]), longest.append(run[:, n-1]*1.012)
        if a:
            self.hang = np.concatenate(a), np.concatenate(b), np.concatenate(longest)

    def clear(self, joints, sheets):
        """Let some pieces pass through some limbs: hands do not brush the hem."""
        for joint in joints:
            gap = self.meets.setdefault(joint, self.gap.copy())
            for s in self.sheets:
                if s.name in sheets:
                    gap[self.point[s.ids().ravel()]] = -9

    def run(self, solids, pose, seconds, gravity=9.8, drag=3., grip=.25, step=1/900, rounds=2, layers=True, carry=None):
        """pose(t) gives the world matrix of each joint at time t."""
        steps = int(seconds/step)
        for n in range(steps):
            if n % 6 == 0:
                world = pose((n+1)*step)
            old = self.x.copy()
            self.v[:, 1] -= gravity*step*(self.w > 0)
            self.v *= np.exp(-drag*step)
            self.x += self.v*step*(self.w > 0)[:, None]
            if carry:
                carry(self, (n+1)*step)
            for _ in range(rounds):
                relax(self.x, self.w, self.a, self.b, self.rest, self.stiff, self.order)
                if self.hang:
                    strings(self.x, self.w, *self.hang)
            if layers and n % 5 == 0:
                apart(self.x, self.w, self.piece, .006, .012)
            for s in solids:
                m = world[s.joint]
                rest_on(self.x, old, self.w, s.grid, s.low, m[:3, :3].copy(), m[:3, 3].copy(), self.meets.get(s.joint, self.gap), grip)
            self.v = (self.x-old)/step
            speed = np.linalg.norm(self.v, axis=1, keepdims=True)
            self.v *= np.minimum(1, 2.5/speed.clip(1e-6))
        return self

    def refine(self, coarse):
        """Lay the threads between those of a cloth that already hangs."""
        out = []
        for s, c in zip(self.sheets, coarse.sheets):
            p = coarse.points[c.ids()]
            for axis in (0, 1):
                p = np.moveaxis(p, axis, 0)
                q = np.zeros((2*len(p)-1,)+p.shape[1:])
                q[::2] = p
                # A thread between two others follows the curve, not the chord.
                pad = np.concatenate([2*p[:1]-p[1:2], p, 2*p[-1:]-p[-2:-1]])
                q[1::2] = (9*(pad[1:-2]+pad[2:-1])-pad[:-3]-pad[3:])/16
                p = np.moveaxis(q, 0, axis)
            out.append(p.reshape(-1, 3))
        p, share = np.concatenate(out), np.bincount(self.point, minlength=self.size)
        held = self.w == 0
        x = np.stack([np.bincount(self.point, v, self.size)/share for v in p.T], 1)
        self.x[~held] = x[~held]
        return self

    @property
    def points(self):
        """Every corner of every sheet, with both sides of a seam together."""
        return self.x[self.point]

    def weld(self):
        """One number for every group of points that a seam has made one."""
        parent = np.arange(self.count)

        def root(i):
            while parent[i] != i:
                parent[i] = parent[parent[i]]
                i = parent[i]
            return i
        for i, j in self.sewn:
            for p, q in zip(i, j):
                p, q = root(p), root(q)
                parent[max(p, q)] = min(p, q)
        roots = np.array([root(i) for i in range(self.count)])
        return np.unique(roots, return_inverse=True)[1]

    def triangles(self, stride=1):
        out = []
        for s in self.sheets:
            g = s.ids()[::stride, ::stride]
            a, b, c, d = g[:-1, :-1].ravel(), g[1:, :-1].ravel(), g[1:, 1:].ravel(), g[:-1, 1:].ravel()
            t = np.concatenate([np.stack([a, d, b], 1), np.stack([b, d, c], 1)])
            out.append(t[:, ::-1] if getattr(s, 'flip', False) else t)
        return np.concatenate(out)
