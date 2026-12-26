"""Bake public/heads.bin and public/faces.webp.

    MAKEHUMAN=<makehuman checkout> SKINS=<skins folder of the CC0 system assets>
    LANDMARKER=<face_landmarker.task> python3 art/heads.py

Shapes and expressions come from MakeHuman's CC0 base mesh and targets. The
front of every face is the game's own portrait sheet, fitted to the sculpt
with facial landmarks. The CC0 skins fill the ears, sides, neck and scalp.
"""
import glob
import json
import os
import struct
import sys

import mediapipe as mp
import moderngl
import numpy as np
from mediapipe.tasks.python import BaseOptions, vision
from PIL import Image
from scipy.interpolate import RBFInterpolator
from scipy.ndimage import distance_transform_edt, gaussian_filter

from anatomy import compose, load_base, target
from specs import SPECS

HERE = os.path.dirname(os.path.abspath(__file__))
PUBLIC = os.path.join(HERE, '../public')
TILE = 768
ADULT, YOUNG = np.array([.868, .754, .793]), np.array([.955, .87, .914])
EYE_Y = 140.
smooth = lambda x, a, b: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a), 0, 1))
linear = lambda c: np.where(c <= .04045, c/12.92, ((np.maximum(c, 0)+.055)/1.055)**2.4)
encode = lambda c: np.where(c <= .0031308, c*12.92, 1.055*np.maximum(c, 1e-9)**(1/2.4)-.055)

base, uvs, groups = load_base()
eyeL, eyeR = np.arange(14598, 14670), np.arange(14670, 14742)
heads = [compose(base, s) for s in SPECS]
mean = heads[3]
eye0 = (mean[eyeL].mean(0)+mean[eyeR].mean(0))/2

# --- Topology: the skin above the collarbones and the lining of the mouth
quads = np.array(groups['body'])
corner = mean[quads[:, :, 0]]-eye0
u, vv = uvs[quads[:, :, 1]][:, :, 0], uvs[quads[:, :, 1]][:, :, 1]
skin = (u.min(1) > .63) & (vv.min(1) > .13) & (vv.max(1) < .83) & (corner[:, :, 1].max(1) > -212)
skin &= np.abs(corner[:, :, 0]).min(1) < 92
mouth = (corner[:, :, 1].min(1) > -110) & (corner[:, :, 1].max(1) < -20) & ~skin & (np.abs(corner[:, :, 0]).max(1) < 45) \
    & (corner[:, :, 2].min(1) > -75) & (u.min(1) > .7)
neck = ~skin & ~mouth & (u.max(1) < .69) & (corner[:, :, 1].max(1) > -205) & (np.abs(corner[:, :, 0]).min(1) < 74)
neck &= corner[:, :, 1].max(1) < -20
print('faces', skin.sum(), 'mouth', mouth.sum(), 'neck', neck.sum())


# --- The lid folds back into the socket. Peel off the two hidden rings so the
# open edge of the skin is the margin that meets the eye.
edges = {}
for f in quads[skin | mouth | neck]:
    for a, b in zip(f[:, 0], np.roll(f[:, 0], -1)):
        edges[(a, b)] = edges.get((a, b), 0)+1
border = [e for e in edges if (e[1], e[0]) not in edges]
nxt = {a: b for a, b in border}
loops, used = [], set()
for a in nxt:
    if a in used:
        continue
    loop = []
    while a in nxt and a not in used:
        used.add(a)
        loop.append(a)
        a = nxt[a]
    loops.append(loop)
print('loops', [(len(l), (mean[l].mean(0)-eye0).round().tolist()) for l in loops])
if '--loops' in sys.argv:
    sys.exit()

link = {}
for f in quads[skin][:, :, 0]:
    for a, b in zip(f, np.roll(f, -1)):
        link.setdefault(a, set()).add(b)
        link.setdefault(b, set()).add(a)
rims = []
for loop in loops:
    if len(loop) != 28:
        continue
    for _ in range(2):
        hidden = set(loop)
        skin &= ~np.isin(quads[:, :, 0], loop).any(1)
        out = [next(iter(link[a]-hidden)) for a in loop]
        for a in loop:
            for b in link[a]:
                link[b].discard(a)
        loop = out
    rims.append(loop)


def triangles(q):
    return np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]])


side_sign = np.sign(np.corrcoef(corner[skin][:, :, 0].ravel(), vv[skin].ravel())[0, 1])
grid = np.linspace(0, .36, 400)
across = np.cumsum(.3+.7*(1-smooth(grid, .13, .22)))
across = (across-across[0])/(across[-1]-across[0])
rise = np.linspace(.62, 1, 400)
along = np.cumsum(.3+.7*smooth(rise, .69, .76))
along = 1-(along-along[0])/(along[-1]-along[0])


def layout(uv):
    d = (uv[:, 1]-.4836)*side_sign
    s = .5+.5*np.sign(d)*np.interp(np.abs(d), grid, across)
    return np.stack([.004+.992*s, .004+.992*np.interp(uv[:, 0], rise, along)], 1)


source, tags, coords, oldUV, color, seen = [], [], [], [], [], {}


def add(point, uv, tag, tint=(1, 1, 1), old=(0, 0)):
    source.append(point)
    coords.append(uv)
    tags.append(tag)
    color.append(tint)
    oldUV.append(old)
    return len(source)-1


def weld(faces, tag, tint=(1, 1, 1), below=False):
    out = []
    for tri in triangles(faces):
        for p, t in tri:
            key = (p, t, tag)
            if key not in seen:
                old = uvs[t]
                place = layout(old[None])[0] if tag == 0 else (0, 0)
                if below:
                    # The base of the neck belongs to the torso's texture
                    # island. Wrap it around the plain foot of the tile.
                    x, y, z = mean[p]-eye0
                    place = .5+.4*np.arctan2(x, z+75)/np.pi, .012+.05*np.clip((y+205)/110, 0, 1)
                seen[key] = add(p, place, tag, tint, old)
            out.append(seen[key])
    return out


SKIN, LINING, TEETH, EYE, LASH, WATER = range(6)
fine = weld(quads[skin], SKIN)
island = len(fine)
fine += weld(quads[neck], SKIN, below=True)
rest = weld(quads[mouth], LINING, (.34, .085, .075))
for name in ('helper-upper-teeth', 'helper-lower-teeth'):
    rest += weld(np.array(groups[name]), TEETH, (.62, .54, .42))
rest += weld(np.array([f for f in groups['helper-tongue'] if len(f) == 4]), LINING, (.42, .13, .12))

# --- Eyeballs, lash strips and the wet edge of the lower lid
ctx = moderngl.create_context(standalone=True, backend='egl')
ctx.enable(moderngl.DEPTH_TEST)
rims.sort(key=lambda l: mean[l][:, 0].mean())  # right eye first
lids = []
for loop in rims:
    p = mean[loop]
    sign = np.sign(p[:, 0].mean())
    inner, outer = np.argmin(p[:, 0]*sign), np.argmax(p[:, 0]*sign)
    ring = np.roll(np.arange(28), -inner)
    split = list(ring).index(outer)
    first, second = [loop[i] for i in ring[:split+1]], [loop[i] for i in list(ring[split:])+[inner]][::-1]
    if mean[first][:, 1].mean() < mean[second][:, 1].mean():
        first, second = second, first
    lids.append((sign, first, second))  # upper, lower from the nose outwards

ROWS, COLS = 8, 12
extra = []  # (kind, eye, column, row) resolved for each likeness
for eye, (sign, upper, lower) in enumerate(lids):
    start = len(source)
    for j in range(ROWS+1):
        for i in range(COLS+1):
            add(-1, (0, 0), EYE)
            extra.append(('eye', eye, i/COLS, j/ROWS))
    for j in range(ROWS):
        for i in range(COLS):
            a = start+j*(COLS+1)+i
            quad = [a, a+1, a+COLS+2, a, a+COLS+2, a+COLS+1]
            rest += quad if sign > 0 else quad[::-1]
    for kind, tag, edge in (('lash', LASH, upper), ('water', WATER, lower)):
        start = len(source)
        for j in range(3):
            for i in range(COLS+1):
                add(-1, (0, 0), tag)
                extra.append((kind, eye, i/COLS, j/2))
        for j in range(2):
            for i in range(COLS):
                a = start+j*(COLS+1)+i
                quad = [a, a+1, a+COLS+2, a, a+COLS+2, a+COLS+1]
                rest += quad if sign > 0 else quad[::-1]

source, tags = np.array(source), np.array(tags)
coords, color, oldUV = np.array(coords, float), np.array(color, float), np.array(oldUV, float)
N, firstExtra = len(source), len(source)-len(extra)
print('vertices', N)


def curve(points, t):
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(points, axis=0), axis=1))]
    return np.array([np.interp(t*d[-1], d, points[:, k]) for k in range(3)])


def by_x(points, x):
    order = np.argsort(points[:, 0])
    return np.array([np.interp(x, points[order, 0], points[order, k]) for k in range(3)])


def assemble(v, field=None):
    """Positions of every vertex, or of a delta field over the same topology."""
    out = np.zeros((N, 3))
    out[:firstExtra] = (v if field is None else field)[source[:firstExtra]]
    apertures = []
    for n, (kind, eye, s, r) in enumerate(extra, firstExtra):
        sign, upper, lower = lids[eye]
        ball = v[eyeR if sign < 0 else eyeL]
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
            q = min(1, d@d/radius**2)
            z = centre[2]+radius*np.sqrt(max(.02, 1-q))
            out[n] = x, y, z
            coords[n] = (d[0]*.011, d[1]*.011)
            # Height in the opening, for the shadow of the upper lid.
            color[n] = (np.clip((y-bottom[1])/max(1.2, top[1]-bottom[1]), 0, 1),)*3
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
            coords[n] = (s, r)
        else:
            edge = np.array(upper if kind == 'lash' else lower)
            out[n] = curve_field(v[edge], field[edge], s)
    return out


def curve_field(points, values, t):
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(points, axis=0), axis=1))]
    return np.array([np.interp(t*d[-1], d, values[:, k]) for k in range(3)])


def normals(p, index):
    t = np.array(index).reshape(-1, 3)
    face = np.cross(p[t[:, 1]]-p[t[:, 0]], p[t[:, 2]]-p[t[:, 0]])
    n = np.zeros_like(p)
    for k in range(3):
        np.add.at(n, t[:, k], face)
    # Share normals across the seams of the texture layout.
    if len(p) == N:
        shared = np.zeros((len(base), 3))
        np.add.at(shared, source[:firstExtra], n[:firstExtra])
        n[:firstExtra] = shared[source[:firstExtra]]
    return n/(np.linalg.norm(n, axis=1, keepdims=True)+1e-9)


# --- GPU passes: a frontal photograph for the landmarks and a UV-space map
photo = ctx.program(vertex_shader='''#version 330
  in vec3 p;in vec3 n;in vec2 t;out vec3 N;out vec2 T;
  void main(){gl_Position=vec4(p.xy/130.,-p.z/400.,1.);N=n;T=t;}''', fragment_shader='''#version 330
  in vec3 N;in vec2 T;uniform sampler2D map;out vec4 o;
  void main(){vec3 a=T.x<0.?vec3(.85):T.x>1.5?vec3(.09,.06,.05):texture(map,T).rgb;
    o=vec4(a*(.45+.6*max(0.,dot(normalize(N),normalize(vec3(-.2,.4,1.))))),1.);}''')
unwrap = ctx.program(vertex_shader='''#version 330
  in vec2 t;in vec3 p;in vec3 n;in vec2 o;in float e;out vec3 P;out vec3 N;out vec2 O;out float E;
  void main(){gl_Position=vec4(t*2.-1.,0.,1.);P=p;N=n;O=o;E=e;}''', fragment_shader='''#version 330
  in vec3 P;in vec3 N;in vec2 O;in float E;layout(location=0) out vec4 a;layout(location=1) out vec4 b;
  layout(location=2) out vec4 c;uniform sampler2D map;
  void main(){a=vec4(P,1.);b=vec4(normalize(N),E);c=vec4(texture(map,O).rgb,1.);}''')
detector = vision.FaceLandmarker.create_from_options(vision.FaceLandmarkerOptions(
    base_options=BaseOptions(model_asset_path=os.environ['LANDMARKER']),
    min_face_detection_confidence=.05, min_face_presence_confidence=.05))
OVAL = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149,
        150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109]


def landmarks(a):
    found = detector.detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=np.ascontiguousarray(a)))
    return np.array([[q.x*a.shape[1], q.y*a.shape[0]] for q in found.face_landmarks[0]])


sheet = np.asarray(Image.open(os.path.join(PUBLIC, 'portraits.webp')).convert('RGB'))
atlas = np.zeros((3*TILE, 4*TILE, 4), np.uint8)
points, blink = [], []
ears = set(target('ears/l-ear-scale-incr')[0]) | set(target('ears/r-ear-scale-incr')[0])
ear = np.array([float(a in ears) for a in source])
hairlines = np.zeros((len(SPECS), 48))


def place(k, p):
    """Head space: eyes at y=140, skull centred on z=0, before head.scale."""
    kid = SPECS[k]['age'] < 16
    # Children are drawn at the scale of an adult head on a shorter body.
    size = np.array([1.38, 1.3, 1.24]) if kid else np.array([1.06, .965, .94])*(1.04-.04*SPECS[k]['male'])
    skull = points[k][:firstExtra][(tags[:firstExtra] == SKIN) & (points[k][:firstExtra, 1] > 25)]
    return (p-[0, 0, (skull[:, 2].max()+skull[:, 2].min())/2])*size/(YOUNG if kid else ADULT)+[0, EYE_Y, 0]


# Azimuth and elevation of the hair's edge behind the forehead: temple,
# sideburn, over the ear and down to the nape.
EDGE = np.array([[.62, .74], [.86, .46], [1.04, .1], [1.16, -.1], [1.27, -.08], [1.42, .1],
                 [1.78, .12], [2.0, -.1], [2.3, -.4], [3.15, -.5]])


def finish(row):
    turn = np.arange(48)/48*2*np.pi-np.pi
    side = np.abs(turn)
    row = np.median([np.roll(row, i) for i in (-1, 0, 1)], 0)
    front = side < .6
    middle = np.median(row[front])
    row = np.clip(gaussian_filter(row, .8, mode='wrap'), middle-.1, middle+.12)
    behind = smooth(side, .5, .8)
    return row*(1-behind)+np.interp(side, *EDGE.T)*behind


TARGET = np.array([.604, .37, .25])
for k, spec in enumerate(SPECS):
    v = heads[k]-(heads[k][eyeL].mean(0)+heads[k][eyeR].mean(0))/2
    p = assemble(v)
    points.append(p)
    if '--geometry' in sys.argv:
        continue
    n = normals(p, list(fine))
    image = Image.open(glob.glob(os.path.join(os.environ['SKINS'], spec['skin'], '*.png'))[0]).convert('RGB')
    texture = ctx.texture(image.size, 3, image.transpose(Image.FLIP_TOP_BOTTOM).tobytes())
    texture.build_mipmaps()
    texture.use()

    fbo = ctx.simple_framebuffer((900, 900))
    fbo.use()
    ctx.clear(.55, .6, .65)
    t = oldUV.copy()
    ball = np.where(tags == EYE)[0]
    t[ball] = np.where((np.linalg.norm(coords[ball], axis=1) < .07)[:, None], 2., -1.)
    index = np.array(fine+rest)
    index = index[np.isin(tags[index].reshape(-1, 3).min(1).repeat(3), (SKIN, EYE))]
    data = np.concatenate([p-[0, -25, 0], n, t], 1)[index].astype('f4')
    ctx.vertex_array(photo, [(ctx.buffer(data.tobytes()), '3f 3f 2f', 'p', 'n', 't')]).render()
    shot = np.frombuffer(fbo.read(), np.uint8).reshape(900, 900, 3)[::-1]
    here = landmarks(shot)
    if '--debug' in sys.argv:
        Image.fromarray(shot).save(f'/tmp/shot{k}.png')
    here = np.stack([(here[:, 0]/450-1)*130, (1-here[:, 1]/450)*130-25], 1)

    tile = sheet[k//4*512:k//4*512+512, k % 4*512:k % 4*512+512].copy()
    marked = tile.copy()
    yy, xx = np.mgrid[:512, :512]
    for x in (-37, 37):
        marked[(xx-256-x*512/232)**2+(yy-512+148*512/292)**2 < 169] = (30, 18, 14)
    there = landmarks(marked)
    fit = RBFInterpolator(here[:468], there[:468], kernel='thin_plate_spline', smoothing=40)

    fbo = ctx.framebuffer([ctx.texture((TILE, TILE), 4, dtype='f4') for _ in range(3)])
    fbo.use()
    ctx.clear()
    ctx.disable(moderngl.DEPTH_TEST)
    data = np.concatenate([coords, p, n, oldUV, ear[:, None]], 1)[np.array(fine[:island])].astype('f4')
    ctx.vertex_array(unwrap, [(ctx.buffer(data.tobytes()), '2f 3f 3f 2f 1f', 't', 'p', 'n', 'o', 'e')]).render()
    ctx.enable(moderngl.DEPTH_TEST)
    P, normal, albedo = [np.frombuffer(a.read(), 'f4').reshape(TILE, TILE, 4)[::-1] for a in fbo.color_attachments]
    inside = P[:, :, 3] > .5
    hole = distance_transform_edt(~inside, return_distances=False, return_indices=True)
    P, normal, albedo = P[tuple(hole)], normal[tuple(hole)], albedo[tuple(hole)]

    # Project the portrait from the front.
    where = fit(P[:, :, :2].reshape(-1, 2).clip(-110, 140)).reshape(TILE, TILE, 2)
    px, py = where[:, :, 0].clip(0, 510.99), where[:, :, 1].clip(0, 510.99)
    ix, iy = px.astype(int), py.astype(int)
    fx, fy = (px-ix)[..., None], (py-iy)[..., None]
    lin = linear(tile/255.)
    front = (lin[iy, ix]*(1-fx)+lin[iy, ix+1]*fx)*(1-fy)+(lin[iy+1, ix]*(1-fx)+lin[iy+1, ix+1]*fx)*fy

    mhs = linear(albedo[:, :, :3].astype(float))
    x, y, z = P[:, :, 0], P[:, :, 1], P[:, :, 2]
    forward = normal[:, :, 2]
    face = (np.abs(x) < 45) & (y < -5) & (y > -45) & (forward > .5)
    cheek = np.median(front[face], 0)
    luma = np.array([.2126, .7152, .0722])

    # Hair on the CC0 scalp, and at the painted hairline of the portrait.
    skinTone = np.median(mhs[face], 0)
    grey = gaussian_filter((mhs@luma)/(skinTone@luma), 3)
    scalp = smooth(y, 8, 40)*smooth(-z, -45, -5)+smooth(y, 48, 62)
    scalp = np.maximum(scalp, smooth(-z, 5, 40)*smooth(y, -62, -30)).clip(0, 1)
    back = (1-smooth(grey, .52, .8))*scalp*(1-smooth(normal[:, :, 3], .02, .3))
    mhs = mhs/skinTone
    fill = np.maximum(back, 0)[..., None]
    mhs = mhs*(1-fill)+np.array([.93, .9, .88])*fill

    # Take the soft studio shading back out of the photograph.
    ratio = front/cheek
    mask = (forward > .25) & inside
    light = np.exp(gaussian_filter(np.where(mask, np.log((ratio@luma).clip(.12, 3)), 0), 26)
                   / gaussian_filter(mask.astype(float), 26).clip(.02))
    ratio = ratio/np.clip(light, .5, 1.5)[..., None]**.62
    side = np.abs(px-256)
    keep = smooth(forward, .16, .5)*(1-smooth(side, 128, 158))*(1-smooth(py, 440, 474))*smooth(py, 58, 84)
    dark = (1-smooth(ratio@luma, .16, .5))*(1-smooth(py, 92, 128))*smooth(forward, .1, .4)
    ratio = np.where(dark[..., None] > .02, ratio*(1-dark[..., None])+np.array([.97, .95, .93])*dark[..., None], ratio)
    # Close the gap at the temples between the photograph and the scalp.
    temple = smooth(y, 50, 64)*smooth(np.abs(x), 40, 54)
    back = np.maximum(back, temple)
    front_hair = dark*(1-smooth(side, 130, 165))
    d = place(k, P[:, :, :3].reshape(-1, 3))-[0, 150, 0]
    az = np.arctan2(d[:, 0], d[:, 2])
    el = np.arctan2(d[:, 1], np.hypot(d[:, 0], d[:, 2]))
    covered = (np.maximum(back*(1-keep), front_hair).ravel() > .6) & inside.ravel()
    for i in range(48):
        near = np.abs(np.angle(np.exp(1j*(az-(i/48*2*np.pi-np.pi))))) < .07
        rows = np.histogram(el[near & covered], bins=60, range=(-1, 1.571))[0] / \
            np.maximum(1, np.histogram(el[near & inside.ravel()], bins=60, range=(-1, 1.571))[0])
        # The lowest band that stays covered all the way to the crown
        bald = np.where(rows < .5)[0]
        bald = bald[bald < 52]
        hairlines[k, i] = -1+((bald.max()+1) if len(bald) else 0)*2.571/60
    hairlines[k] = finish(hairlines[k])
    turn = np.arange(49)/48*2*np.pi-np.pi
    height = (el-np.interp(az, turn, np.r_[hairlines[k], hairlines[k, 0]])).reshape(TILE, TILE)
    result = mhs*(1-keep[..., None])+ratio*keep[..., None]
    grown = smooth(height, -.035, .07)*(1-smooth(normal[:, :, 3], .02, .3))
    hair = np.maximum(grown, front_hair*smooth(height, -.13, -.02))
    result = result*TARGET
    hair[int(TILE*.915):] = 0  # the plain foot of the tile, for the neck
    out = np.concatenate([encode(result.clip(0, 1)), (1-hair)[..., None]], 2)
    r, c = divmod(k, 4)
    atlas[r*TILE:(r+1)*TILE, c*TILE:(c+1)*TILE] = (out*255+.5).clip(0, 255).astype(np.uint8)

if '--geometry' not in sys.argv:
    Image.fromarray(atlas).save(os.path.join(PUBLIC, 'faces.webp'), quality=88, method=6, exact=True)
    Image.fromarray(atlas).resize((1536, 1152)).save('/tmp/atlas.png')

units = []
for k, p in enumerate(points):
    q = place(k, p)
    units.append(q)
    mid = (np.abs(p[:, 0]) < 4) & (tags == SKIN) & (p[:, 2] > 5)
    nose = q[mid & (p[:, 1] < -25) & (p[:, 1] > -60)]
    print(k, 'chin', q[mid & (p[:, 1] < -60)][:, 1].min().round(1), 'top', q[:, 1].max().round(1),
          'nose', nose[nose[:, 2].argmax()].round(1).tolist(), 'eye', q[tags == EYE][:, 2].max().round(1),
          'lips', q[(tags == TEETH)][:, 1].mean().round(1), 'neck', q[:, 1].min().round(1))
units = np.array(units)


def field(name, amount=1., sides=False):
    out = np.zeros_like(base)
    for n in ([name, name.replace('left', 'right').replace('/l-', '/r-')] if sides else [name]):
        index, delta = target(n)
        out[index] += delta*100*amount
    return out


unitScale = np.array([1.06, .965, .94])/ADULT
X = 'expression/units/asian/'
eyes = field(X+'eye-left-closure', sides=True)
fields = [
    eyes,
    field(X+'mouth-open')*.62+field(X+'mouth-parling')*.5,
    field(X+'mouth-corner-puller')*.62,
    field(X+'mouth-pursing')*.62,
    field(X+'eyebrows-left-up', sides=True)+field(X+'eyebrows-left-extern-up', .5, sides=True),
]
deltas = [assemble(heads[3]-eye0, f)*unitScale for f in fields]
# The closing distance of the narrower eyes differs from the base mesh.
for k, v in enumerate(heads):
    m = [lids[1][1][len(lids[1][1])//2], lids[1][2][len(lids[1][2])//2]]
    blink.append(float((v[m[0]]-v[m[1]])[1]/max(1., (eyes[m[1]]-eyes[m[0]])[1])))
print('blink', np.round(blink, 2))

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
modes = [assemble(heads[3]-eye0, f)*unitScale for f in modes]

# --- Skull radius around a point between the ears, without the ears
AZ, EL = 48, 24
tri = np.array(fine).reshape(-1, 3)
tri = tri[[not (set(source[t]) & ears) for t in tri]]
az = np.arange(AZ)/AZ*2*np.pi-np.pi
el = np.linspace(-.9, np.pi/2, EL)
ray = np.array([[np.cos(e)*np.sin(a), np.sin(e), np.cos(e)*np.cos(a)] for e in el for a in az])
scalps = []
for q in units:
    a = q[tri[:, 0]]-[0, 150, 0]
    e1, e2 = q[tri[:, 1]]-q[tri[:, 0]], q[tri[:, 2]]-q[tri[:, 0]]
    hit = np.zeros(len(ray))
    for i, d in enumerate(ray):
        h = np.cross(d, e2)
        det = (e1*h).sum(1)
        det = np.where(np.abs(det) < 1e-9, 1e-9, det)
        s1 = -(a*h).sum(1)/det
        c1 = np.cross(-a, e1)
        s2 = (c1@d)/det
        t = (e2*c1).sum(1)/det
        ok = (s1 >= -1e-4) & (s2 >= -1e-4) & (s1+s2 <= 1.0001) & (t > 5)
        hit[i] = t[ok].max() if ok.any() else np.nan
    hit = hit.reshape(EL, AZ)
    for row in hit:
        bad = np.isnan(row)
        if bad.any() and not bad.all():
            good = np.where(~bad)[0]
            row[bad] = np.interp(np.where(bad)[0], np.r_[good-AZ, good, good+AZ], np.tile(row[good], 3))
    scalps.append(hit)
scalps = np.array(scalps)
print('hairline', hairlines[3].round(2).tolist())

np.savez('/tmp/heads.npz', units=units, fine=np.array(fine), rest=np.array(rest), tags=tags)
import subprocess
coarse = json.loads(subprocess.run(['node', os.path.join(HERE, 'simplify.mjs')], input=json.dumps({
    'index': [int(i) for i in fine+rest], 'position': units[3].round(3).ravel().tolist(),
    'tags': tags.tolist()}), capture_output=True, text=True, check=True).stdout)
print('fine', (len(fine)+len(rest))//3, 'coarse', len(coarse)//3)

blob, layoutTable = b'', {}


def put(name, a, kind):
    global blob
    blob += b'\0'*(-len(blob) % 4)
    a = np.asarray(a)
    layoutTable[name] = [len(blob), a.size, kind]
    blob += a.astype({'u16': '<u2', 'i16': '<i2', 'i8': 'i1', 'u8': 'u1'}[kind]).tobytes()


put('index', fine+rest, 'u16')
put('coarse', coarse, 'u16')
put('tag', tags, 'u8')
first = {}
put('weld', [first.setdefault(int(a), i) if a >= 0 else i for i, a in enumerate(source)], 'u16')
put('uv', (np.where((tags == EYE)[:, None], coords*4+.5, coords).clip(0, 1)*65535).round(), 'u16')
put('color', (color.clip(0, 1)*255).round(), 'u8')
put('positions', (units*64).round(), 'i16')
LIMIT = [20, 40, 20, 24, 12]
for name, d, top in zip(['lid', 'jaw', 'smile', 'purse', 'brow'], deltas, LIMIT):
    print(name, np.abs(d).max().round(1))
    put(name, (d/top*127).round().clip(-127, 127), 'i8')
put('modes', (np.array(modes)*8).round().clip(-127, 127), 'i8')
print('modes', [np.abs(m).max().round(1) for m in modes])
put('scalps', (scalps*64).round(), 'u16')
put('hairlines', (hairlines*10000).round(), 'i16')
head = json.dumps(dict(count=N, azimuths=AZ, elevations=EL, limits=LIMIT, blink=np.round(blink, 3).tolist(),
                       fine=len(fine), table=layoutTable), separators=(',', ':')).encode()
head += b' '*(-(len(head)+4) % 4)
with open(os.path.join(PUBLIC, 'heads.bin'), 'wb') as f:
    f.write(struct.pack('<I', len(head))+head+blob)
print('heads.bin', len(blob)+len(head))
