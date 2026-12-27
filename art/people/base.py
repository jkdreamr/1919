"""The CC0 human base: its pack files, its shape targets, and its fit to the rig.

Source space is decimetres. Rig space is metres from the hip joint, which is
where src/cast.js hangs the torso and the legs. +x is the person's left, +z is
ahead, and every joint of the bind pose has a known matrix (see BIND).
"""
import gzip
import json
import os
import struct

import numpy as np

ASSETS = os.environ.get('HUMAN', '')
TYPES = dict(Uint32Array='<u4', Uint16Array='<u2', Uint8Array='u1', Float32Array='<f4')
BODY = 13380  # the vertices of the skin. The rest carries joints and helpers.


def pack(name):
    """A pack is a tag, a length, a JSON header and then plain arrays."""
    with gzip.open(os.path.join(ASSETS, name)) as f:
        data = f.read()
    if data[:4] != b'MHP1':
        raise ValueError(name + ' is not an asset pack')
    size = struct.unpack('<I', data[4:8])[0]
    head, blob = json.loads(data[8:8+size]), data[8+size:]
    return head['meta'], {a['name']: np.frombuffer(blob, TYPES[a['type']], a['length'], a['offset'])
                          for a in head['arrays']}


META, BASE = pack('base.pack')
SOURCE = BASE['positions'].reshape(-1, 3).astype(float)
FACES = BASE['faceVerts'].reshape(-1, 4).astype(int)
FACE_UV = BASE['faceUVs'].reshape(-1, 4).astype(int)
UV = BASE['uvs'].reshape(-1, 2).astype(float)
JOINTS = {k: np.array(v) for k, v in META['joints'].items()}
BONES = [b['name'] for b in META['bones']]

_meta, _targets = pack('targets.pack')
_table = _meta['targets']
_cache = {}


def target(name):
    """Vertex numbers and offsets of one shape target. Both are stored as steps
    from the entry before, the offsets as 16 bits split over two planes."""
    if name not in _cache:
        start, count, unit = _table[name]
        s = slice(start, start+count)
        axes = [(_targets[k+'lo'][s].astype(np.uint16) | (_targets[k+'hi'][s].astype(np.uint16) << 8)).astype(np.int16)
                for k in 'xyz']
        index = np.cumsum(_targets['idx'][s].astype(int))
        _cache[name] = index, np.cumsum(np.stack(axes, 1).astype(int), 0)*unit
    return _cache[name]


def compose(spec):
    """spec: male 0..1, age in years, muscle and weight 0..1, shape details."""
    v = SOURCE.copy()

    def add(name, amount):
        if abs(amount) > 1e-4:
            index, delta = target(name)
            v[index] += amount*delta

    age, male = spec['age'], spec['male']
    if age < 25:
        ages = {'child': min(1, (25-age)/14), 'young': max(0, (age-11)/14)}
    else:
        old = min(1, (age-25)/45)
        ages = {'young': 1-old, 'old': old}

    def split(x, *names):
        return dict(zip(names, (max(0, 1-2*x), 1-abs(2*x-1), max(0, 2*x-1))))

    muscle = split(spec.get('muscle', .5), 'minmuscle', 'averagemuscle', 'maxmuscle')
    weight = split(spec.get('weight', .5), 'minweight', 'averageweight', 'maxweight')
    for sex, s in (('male', male), ('female', 1-male)):
        for a, wa in ages.items():
            add(f'macrodetails/asian-{sex}-{a}', s*wa)
            for m, wm in muscle.items():
                for k, wk in weight.items():
                    add(f'macrodetails/universal-{sex}-{a}-{m}-{k}', s*wa*wm*wk)
    for name, amount in spec.get('shape', {}).items():
        side = 0
        if name[0] in '<>':  # one side only: a crooked nose is nobody's twin
            side, name = (1 if name[0] == '<' else -1), name[1:]
        if '|' in name:  # signed: folder/stem|negative|positive
            stem, low, high = name.split('|')
            name, amount = stem+(high if amount > 0 else low), abs(amount)
        folder, leaf = name.rsplit('/', 1)
        if leaf.startswith('l-'):
            if side >= 0:
                add(name, amount)
            if side <= 0:
                add(folder+'/r-'+leaf[2:], amount)
        elif '-left-' in leaf:
            add(name, amount)
            add(name.replace('-left-', '-right-'), amount)
        else:
            add(name, amount)
    return v


# --- The rig of src/cast.js, posed as somebody standing at ease
BONE = ['pelvis', 'waist', 'chest', 'neck', 'head', 'clavL', 'clavR', 'armL', 'armR', 'foreL', 'foreR',
        'handL', 'handR', 'thighL', 'thighR', 'shinL', 'shinR', 'footL', 'footR']
ID = {n: i for i, n in enumerate(BONE)}
# Elbow to wrist is WRIST. The solver's hand target is as far below the elbow
# as the elbow is below the shoulder.
SHOULDER, ELBOW, WRIST = np.array([.168, .442, 0]), .295, .238
NECK = np.array([0, .568, .014])


def turn(x=0, y=0, z=0):
    """three.js XYZ Euler order."""
    cx, sx, cy, sy, cz, sz = np.cos(x), np.sin(x), np.cos(y), np.sin(y), np.cos(z), np.sin(z)
    return (np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])
            @ np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
            @ np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]]))


def matrix(rotation, position):
    m = np.eye(4)
    m[:3, :3], m[:3, 3] = rotation, position
    return m


def bind(arm=(.06, 0, .15), fore=(-.2, 0, .07)):
    """World matrix of every joint in the pose the clothes were sewn for."""
    out = {n: np.eye(4) for n in BONE}
    out['neck'] = matrix(np.eye(3), NECK*[1, .84, 1])
    out['head'] = matrix(np.eye(3), NECK)
    for k, s in (('L', 1), ('R', -1)):
        at = SHOULDER*[s, 1, 1]
        upper, lower = turn(arm[0], 0, s*arm[2]), turn(fore[0], 0, s*fore[2])
        elbow = at+upper@[0, -ELBOW, 0]
        out['clav'+k] = matrix(np.eye(3), [s*.03, .43, .01])
        out['arm'+k] = matrix(upper, at)
        out['fore'+k] = out['hand'+k] = matrix(lower, elbow)
        out['thigh'+k] = matrix(np.eye(3), [s*.089, 0, 0])
        out['shin'+k] = matrix(np.eye(3), [s*.089, -.41, 0])
        out['foot'+k] = matrix(np.eye(3), [s*.089, -.765, 0])
    return out


BIND = bind()


def group(name):
    """Which joints of the rig a source bone follows, and how much."""
    stem, side = name.split('.')[0], name[-1] if name[-2:] in ('.L', '.R') else ''
    if stem in ('root', 'pelvis', 'spine05'):
        return {'pelvis': 1}
    if stem == 'spine04':
        return {'pelvis': .35, 'waist': .65}
    if stem == 'spine03':
        return {'waist': .7, 'chest': .3}
    if stem in ('spine02', 'spine01', 'breast'):
        return {'chest': 1}
    if stem in ('clavicle', 'shoulder01'):
        return {'clav'+side: 1}
    if stem.startswith('upperarm'):
        return {'arm'+side: 1}
    if stem == 'lowerarm01':
        return {'fore'+side: 1}
    if stem == 'lowerarm02':
        return {'fore'+side: .5, 'hand'+side: .5}
    if stem.startswith(('wrist', 'metacarpal', 'finger')):
        return {'hand'+side: 1}
    if stem.startswith('upperleg'):
        return {'thigh'+side: 1}
    if stem.startswith('lowerleg'):
        return {'shin'+side: 1}
    if stem.startswith(('foot', 'toe')):
        return {'foot'+side: 1}
    if stem == 'neck01':
        return {'chest': .45, 'neck': .55}
    if stem == 'neck02':
        return {'neck': 1}
    if stem == 'neck03':
        return {'neck': .45, 'head': .55}
    return {'head': 1}


def weights():
    """Dense joint weights for every source vertex."""
    out = np.zeros((len(SOURCE), len(BONE)))
    owner = np.repeat(np.arange(len(SOURCE)), np.diff(BASE['wOff'].astype(int)))
    for b, name in enumerate(BONES):
        on = BASE['wBone'] == b
        for joint, share in group(name).items():
            np.add.at(out, (owner[on], ID[joint]), BASE['wVal'][on]*share)
    return out/out.sum(1, keepdims=True).clip(1e-9)


WEIGHT = weights()


def frame(along, ahead):
    """Columns: across, up the bone, ahead."""
    y = -along/np.linalg.norm(along)
    z = ahead-y*(ahead@y)
    z /= np.linalg.norm(z)
    return np.stack([np.cross(y, z), y, z], 1)


def fit(v):
    """Bend the source pose into BIND and stretch each limb onto its joints."""
    at = {k: v[i].mean(0) for k, i in JOINTS.items()}
    j = lambda name: at[name+'____head']
    hip = (j('upperleg01.L')+j('upperleg01.R'))/2
    ankle = j('foot.L')
    unit = .765/(hip[1]-ankle[1])
    tall = SHOULDER[1]/(j('upperarm01.L')[1]-hip[1])
    move = {}
    trunk = np.diag([unit, tall, unit])
    centre = (hip+j('spine05'))/2
    shift = -trunk@[0, hip[1], centre[2]]
    for n in ('pelvis', 'waist', 'chest'):
        move[n] = matrix(trunk, shift)
    # The head keeps its own proportions and sets its eyes where the rig looks.
    eyes = (j('eye.L')+j('eye.R'))/2
    face = np.eye(3)*unit
    move['head'] = matrix(face, NECK+[0, .106, .058]-face@eyes)
    low, high = shift+trunk@j('neck01'), (move['head']@np.r_[j('head'), 1])[:3]
    a, b = j('neck01'), j('head')
    stretch = np.diag([unit, (high-low)[1]/(b-a)[1], unit])
    slide = (high-low)-stretch@(b-a)
    shear = stretch.copy()
    shear[:, 1] += slide/(b-a)[1]
    move['neck'] = matrix(shear, low-shear@a)
    for k, s in (('L', 1), ('R', -1)):
        shoulder, elbow, wrist = j('upperarm01.'+k), j('lowerarm01.'+k), j('wrist.'+k)
        up, down = elbow-shoulder, wrist-elbow
        # The elbow's hinge says which way is ahead. The knuckles say it for the hand.
        knuckle = j('finger2-1.'+k)-j('finger5-1.'+k)
        middle = j('finger3-1.'+k)-wrist
        def bone(name, start, vector, ahead, length, girth=1.):
            size = np.diag([unit*girth, length/np.linalg.norm(vector), unit*girth])
            r = BIND[name][:3, :3]@size@frame(vector, ahead).T
            return r, start
        r, _ = bone('arm'+k, shoulder, up, down, ELBOW)
        move['arm'+k] = matrix(r, BIND['arm'+k][:3, 3]-r@shoulder)
        r, _ = bone('fore'+k, elbow, down, down+0*up+np.cross(np.cross(up, down), down), WRIST)
        move['fore'+k] = matrix(r, BIND['fore'+k][:3, 3]-r@elbow)
        joint = BIND['fore'+k]@[0, -WRIST, 0, 1]
        r = BIND['hand'+k][:3, :3]@(np.eye(3)*unit*1.02)@frame(middle, knuckle).T
        move['hand'+k] = matrix(r, joint[:3]-r@wrist)
        # Lift the collarbone to the rig's shoulder without shearing the neck.
        r = trunk.copy()
        inner = shift+trunk@j('clavicle.'+k)
        reach = BIND['arm'+k][:3, 3]-inner
        was = trunk@(shoulder-j('clavicle.'+k))
        r[:, 0] += (reach-was)/(shoulder-j('clavicle.'+k))[0]
        move['clav'+k] = matrix(r, inner-r@j('clavicle.'+k))
        top, knee, heel = j('upperleg01.'+k), j('lowerleg01.'+k), j('foot.'+k)
        ahead = np.array([0, 0, 1.])
        for name, start, vector, length in (('thigh', top, knee-top, .41), ('shin', knee, heel-knee, .355)):
            r, _ = bone(name+k, start, vector, ahead, length)
            move[name+k] = matrix(r, BIND[name+k][:3, 3]-r@start)
        toe = (j('toe3-1.'+k)-heel)*[1, 0, 1]
        toe /= np.linalg.norm(toe)
        yaw = np.arctan2(toe[0], toe[2])
        r = turn(0, -yaw+s*.14, 0)*unit
        move['foot'+k] = matrix(r, BIND['foot'+k][:3, 3]-r@heel)
    stack = np.stack([move[n] for n in BONE])
    blend = np.einsum('vb,bij->vij', WEIGHT, stack)
    h = np.concatenate([v, np.ones((len(v), 1))], 1)
    out = np.einsum('vij,vj->vi', blend, h)[:, :3]
    # An arm brought down from the side leaves its muscle heaped on the shoulder.
    for s in (1, -1):
        peak = np.exp(-(((out-[s*.176, .5, -.005])/[.062, .05, .09])**2).sum(1))
        out[:, 1] -= .021*peak
        out[:, 0] -= s*.008*peak
    return out, unit


def outline(p, y, reach=.012, room=.0, parts=96):
    """The convex girth of a body at one height, as radius by angle from ahead."""
    from scipy.spatial import ConvexHull
    q = p[np.abs(p[:, 1]-y) < reach][:, [0, 2]]
    hull = q[ConvexHull(q).vertices]
    centre = (hull.max(0)+hull.min(0))/2
    a = np.arange(parts)/parts*2*np.pi
    ray = np.stack([np.sin(a), np.cos(a)], 1)
    edge, off = np.roll(hull, -1, 0)-hull, hull-centre
    cross = lambda u, v: u[..., 0]*v[..., 1]-u[..., 1]*v[..., 0]
    d = cross(ray[:, None], edge[None])
    d = np.where(np.abs(d) < 1e-9, 1e-9, d)
    t, k = cross(off[None], edge[None])/d, cross(off[None], ray[:, None])/d
    radius = np.where((k > -1e-6) & (k < 1+1e-6) & (t > 0), t, 0).max(1)
    return centre, radius+room


def girdle(p, y, angle, room=.0):
    """Points on that outline."""
    centre, radius = outline(p, y, room=room)
    r = np.interp(np.asarray(angle) % (2*np.pi), np.arange(len(radius)+1)/len(radius)*2*np.pi, np.r_[radius, radius[0]])
    return np.stack([centre[0]+np.sin(angle)*r, np.full(np.shape(angle), y), centre[1]+np.cos(angle)*r], -1)


def triangles(quads):
    return np.concatenate([quads[:, [0, 1, 2]], quads[:, [0, 2, 3]]])


def normals(p, tri, weld=None):
    n = np.zeros_like(p)
    f = np.cross(p[tri[:, 1]]-p[tri[:, 0]], p[tri[:, 2]]-p[tri[:, 0]])
    for k in range(3):
        np.add.at(n, tri[:, k], f)
    if weld is not None:
        shared = np.zeros((weld.max()+1, 3))
        np.add.at(shared, weld, n)
        n = shared[weld]
    return n/np.linalg.norm(n, axis=1, keepdims=True).clip(1e-12)
