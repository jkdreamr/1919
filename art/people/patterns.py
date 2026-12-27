"""Clothes of 1919, as flat pieces.

Measures are finished centimetres from surviving garments, for the rig's
adult of 166 cm. A jacket is laid out over arms held straight to the side,
the way it is cut, and the arms come down while it falls.
"""
import numpy as np

import base
from cloth import Garment, Sheet

STEP = .0095
COARSE = 1  # 2 while a cloth is first hung with every second thread


def threads(length, step=STEP):
    """Multiples of eight, so that a light mesh can take every second, fourth
    or eighth thread and still meet its neighbour along each seam."""
    return max(1, int(round(length/step/8)))*8//COARSE


def spaced(a, b, step=STEP):
    return np.linspace(a, b, threads(b-a, step)+1)


def smooth(x, a, b):
    t = np.clip((x-a)/(b-a), 0, 1)
    return t*t*(3-2*t)


def arms(t, span=1.3, start=1.5):
    """Joint matrices while the arms come down from the side to the bind pose."""
    k = float(smooth(t, .25, .25+span))
    upper = (.06*k, 0, start+(.15-start)*k)
    fore = (-.2*k, 0, start+(.07-start)*k)
    return base.bind(upper, fore)


def jacket(body, width=.56, length=.6, hole=.24, reach=.75, cuff=.165, flare=0., neck=.085, front=.2, back=.022,
           waist=1., drop=.03, depth=.16, stiffness=.07, slope=0.):
    """Front, back and two sleeves. width is the flat width across the chest,
    hole the depth of the armhole, reach centre back to wrist."""
    half = width/2
    top = base.SHOULDER[1]+.105
    xs = np.unique(np.concatenate([spaced(-half, -neck), spaced(-neck, neck), spaced(neck, half)]).round(6))
    down = np.concatenate([spaced(0, hole), spaced(hole, length)[1:]])
    armhole = len(spaced(0, hole))-1
    sheets = []
    for name, sign in (('front', 1), ('back', -1)):
        cut = front if sign > 0 else back
        open_ = np.clip(1-np.abs(xs)/neck, 0, 1)
        # A straight collar makes a V in front and barely dips behind.
        line = cut*(open_ if sign > 0 else 1-(1-open_)**2)
        rows = down/length
        y = line[:, None]*(1-rows)+down[None]
        wide = 1+flare*smooth(y, hole, 1.1*length)*(y-hole)/max(.01, length-hole)
        nip = 1-(1-waist)*np.exp(-((y-.4)/.1)**2)
        x = xs[:, None]*wide*nip
        flat = np.stack([x, -y], -1)
        fall = slope*np.maximum(0, np.abs(x)-neck)
        start = np.stack([x, top-y-fall, np.full_like(x, sign*depth)*(1-.45*np.exp(-(y/.05)**2))], -1)
        s = Sheet(name, flat, start)
        s.flip = sign < 0
        s.stiffness = stiffness
        s.layer = 0
        sheets.append(s)
    f, b = sheets
    ring = 2*armhole
    long = spaced(half, reach)
    for name, side in (('left', 1), ('right', -1)):
        u = np.arange(ring+1)/ring
        along = (long-half)/(reach-half)
        # The underside of a hanbok sleeve is one long curve.
        round_ = 2*(hole+(cuff-hole)*along**1.35+drop*np.sin(np.pi*along**.8))
        a = u*2*np.pi
        r = round_/(2*np.pi)
        flat = np.stack([(u[:, None]-.5)*round_[None], np.broadcast_to(-long, (ring+1, len(long)))], -1)
        start = np.stack([np.broadcast_to(side*long, flat.shape[:2]),
                          top-.105+np.cos(a)[:, None]*r[None]-slope*(long-neck)*.4, np.sin(a)[:, None]*r[None]], -1)
        s = Sheet(name, flat, start)
        s.flip = side > 0
        s.layer = 1 if side > 0 else 2
        s.stiffness = stiffness
        sheets.append(s)
    g = Garment(sheets, [], stiffness)
    F, B, L, R = [s.ids() for s in sheets]
    keep = np.abs(xs) >= neck-1e-6
    sewn = [(F[keep, 0], B[keep, 0]), (F[0, armhole:], B[0, armhole:]), (F[-1, armhole:], B[-1, armhole:])]
    for S, edge in ((L, -1), (R, 0)):
        # Ring 0 is the shoulder, a quarter turn is ahead, half is the armpit.
        sewn += [(S[:armhole+1, 0], F[edge, :armhole+1]), (S[armhole:, 0], B[edge, :armhole+1][::-1]), (S[0], S[-1])]
    g = Garment(sheets, sewn, stiffness)
    # The collar is the one stiff part. It is fitted, the rest hangs from it.
    inside = np.abs(xs) <= neck+1e-6
    line = neckline(body, xs[inside], neck, front, back)
    g.pin(np.r_[F[inside, 0], B[inside, 0]], np.concatenate(line))
    g.measure = dict(width=width, length=length, hole=hole, neck=neck, front=front, back=back, reach=reach)
    return g


def neckline(body, x, neck, front, back, room=.009):
    """Where the edge of the neck lies: round the nape, over the slope of the
    shoulders and down the breast. Returns its front and its back half."""
    from scipy.spatial import cKDTree
    points, normal = body
    below = points[:, 1] < .53  # the ears are above this
    points, normal = points[below], normal[below]
    side = np.abs(np.abs(points[:, 0])-neck) < .008
    high = points[side, 1].max()
    share = 1-np.abs(x)/neck
    # The seam at the side of the neck sits a little behind the middle.
    guess = [np.stack([x, high-front*share, .13*np.sin(share*np.pi/2)-.014], 1),
             np.stack([x, high+(.012-back)*share, -.014-.075*np.sin(share*np.pi/2)], 1)]
    tree = cKDTree(points)
    for g in guess:
        for _ in range(12):
            d, k = tree.query(g, k=6)
            w = 1/(d+.002)**2
            w /= w.sum(1, keepdims=True)
            away = (np.einsum('nkj,nkj->nk', g[:, None]-points[k], normal[k])*w).sum(1)
            n = (normal[k]*w[..., None]).sum(1)
            step = n*(room-away)[:, None]
            # Slide in depth on the breast and the nape, in height on the shoulder.
            g[:, 2] += step[:, 2]
            g[:, 1] += step[:, 1]*(1-share).clip(0, 1)
        for _ in range(2):
            g[1:-1] = (g[:-2]+2*g[1:-1]+g[2:])/4
    guess[1][[0, -1]] = guess[0][[0, -1]]
    return guess


def trousers(body, waist=.46, seat=.6, thigh=.33, knee=.28, ankle=.12, top=.165, rise=.33, long=.62, stiffness=.1):
    """Two legs, each one sheet from the centre front round to the centre back.
    Widths are flat. The band and the ties at the ankle hold it."""
    across = np.arange(threads(thigh*2)+1)
    across = across/across[-1]
    down = np.concatenate([spaced(0, rise), spaced(rise, rise+long)[1:]])
    crotch = len(spaced(0, rise))-1
    below = np.maximum(0, down-rise)/long
    half = np.where(down < rise, waist/2+(seat/2-waist/2)*np.sqrt((down/rise).clip(0, 1))+(thigh-seat/2)*smooth(down, rise*.55, rise),
                    np.interp(below, [0, .45, .92, 1], [thigh, knee, max(ankle, knee*.72), ankle]))
    sheets = []
    for name, side in (('legL', 1), ('legR', -1)):
        flat = np.stack([(across[:, None]-.5)*2*half[None], np.broadcast_to(-down, (len(across), len(down)))], -1)
        a = (across-.5)*2*np.pi  # 0 is the outer side
        legs = smooth(down, rise*.6, rise*1.25)
        cx = side*(.045+.052*legs)
        rx = np.where(down < rise, .15-.055*legs, half/np.pi*1.02)
        rz = np.where(down < rise, .155-.05*legs, half/np.pi*1.02)
        x = cx+side*np.cos(a)[:, None]*rx
        inner = np.abs(across-.5)[:, None] > .25
        x = np.where((down < rise) & inner, side*np.maximum(0, side*x)*(1-(1-legs)*.0), x)
        z = -np.sin(a)[:, None]*rz*1.05
        y = np.broadcast_to(top-down, x.shape)
        start = np.stack([x, y, z], -1)
        # From the front seam round the hip to the back one.
        start[:, 0] = base.girdle(body, top, side*across*np.pi, .008)
        s = Sheet(name, flat, start)
        s.flip = side < 0
        s.layer = 4 if side > 0 else 5
        s.stiffness = stiffness
        sheets.append(s)
    n = len(across)*len(down)
    L = np.arange(n).reshape(len(across), len(down))
    R = L+n
    sewn = [(L[0, :crotch+1], R[0, :crotch+1]), (L[-1, :crotch+1], R[-1, :crotch+1]),
            (L[0, crotch:], L[-1, crotch:]), (R[0, crotch:], R[-1, crotch:])]
    g = Garment(sheets, sewn, stiffness)
    g.pin(np.r_[L[:, 0], R[:, 0]])
    g.measure = dict(top=top, rise=rise, long=long)
    return g


def tied(garment, body, sheets, height, room=.012, band=.03):
    """Hold a garment in with a belt or a tie. Returns a step for run()."""
    ids = np.unique(garment.point[np.concatenate([s.ids().ravel() for s in garment.sheets if s.name in sheets])])
    centre, radius = base.outline(body, height, room=room)
    turn = np.arange(len(radius)+1)/len(radius)*2*np.pi

    def step(g, t):
        p = g.x[ids]
        near = np.abs(p[:, 1]-height) < band/2
        if not near.any():
            return
        q = p[near][:, [0, 2]]-centre
        r = np.linalg.norm(q, axis=1)
        limit = np.interp(np.arctan2(q[:, 0], q[:, 1]) % (2*np.pi), turn, np.r_[radius, radius[0]])
        # Draw it in over the first half second.
        limit = limit+.12*max(0, 1-t/.6)
        k = np.minimum(1, limit/r.clip(1e-6))
        g.x[ids[near], 0] = centre[0]+q[:, 0]*k
        g.x[ids[near], 2] = centre[1]+q[:, 1]*k
    return step


def ankles(garment, body, height=-.70, room=.006, band=.022):
    """The ties round both ankles."""
    left = body[(body[:, 0] > .01) & (body[:, 1] < -.3)]
    right = body[(body[:, 0] < -.01) & (body[:, 1] < -.3)]
    pair = [tied(garment, left, ['legL'], height, room, band), tied(garment, right, ['legR'], height, room, band)]

    def step(g, t):
        for s in pair:
            s(g, t)
    return step


def skirt(body, top=.262, hem=2.7, long=1.02, stiffness=.08, step=.0125):
    """A chima: a wide length of cloth gathered into the flat band that holds
    it round the chest. The band is out of sight under the jacket."""
    across = np.arange(threads(hem, step)+1)
    across = across/across[-1]
    down = spaced(0, long, step)
    a = across*2*np.pi
    band = base.girdle(body, top, a, .012)
    waist = np.linalg.norm(np.diff(band, axis=0), axis=1).sum()
    # The cloth is one straight length. Only its top edge is drawn together.
    flat = np.stack(np.broadcast_arrays((across[:, None]-.5)*hem, -down[None]), -1)
    ripple = 1+.05*np.sin(a*26+1.5*np.sin(3*a))[:, None]*np.clip(down/.1, 0, 1)
    # Start as a cone outside the hips and let it fall in.
    spread = 1+.62*(down/long)**.75
    x = band[:, None, 0]*spread*ripple*(1+.08*np.clip(down/.12, 0, 1))
    z = band[:, None, 2]*spread*ripple*(1+.16*np.clip(down/.12, 0, 1))
    start = np.stack([x, np.broadcast_to(top-down, flat.shape[:2]), z], -1)
    s = Sheet('skirt', flat, start)
    s.layer = 6
    s.stiffness = stiffness
    g = np.arange(flat.shape[0]*flat.shape[1]).reshape(flat.shape[:2])
    garment = Garment([s], [(g[0], g[-1])], stiffness)
    garment.pin(g[:, 0], start[:, 0])
    garment.measure = dict(top=top, long=long)
    return garment
