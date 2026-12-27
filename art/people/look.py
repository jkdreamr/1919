"""A small software camera, to check shapes without starting the game."""
import numba as nb
import numpy as np
from PIL import Image


@nb.njit(cache=True)
def fill(xy, z, attr, tri, depth, out):
    h, w = depth.shape
    k = attr.shape[1]
    for t in range(len(tri)):
        a, b, c = tri[t]
        x0, y0, x1, y1, x2, y2 = xy[a, 0], xy[a, 1], xy[b, 0], xy[b, 1], xy[c, 0], xy[c, 1]
        area = (x1-x0)*(y2-y0)-(x2-x0)*(y1-y0)
        if abs(area) < 1e-12:
            continue
        for y in range(max(0, int(min(y0, y1, y2))), min(h-1, int(max(y0, y1, y2))+1)+1):
            for x in range(max(0, int(min(x0, x1, x2))), min(w-1, int(max(x0, x1, x2))+1)+1):
                px, py = x+.5, y+.5
                u = ((x1-px)*(y2-py)-(x2-px)*(y1-py))/area
                v = ((x2-px)*(y0-py)-(x0-px)*(y2-py))/area
                s = 1-u-v
                if u < -1e-6 or v < -1e-6 or s < -1e-6:
                    continue
                d = u*z[a]+v*z[b]+s*z[c]
                if d > depth[y, x]:
                    depth[y, x] = d
                    for i in range(k):
                        out[y, x, i] = u*attr[a, i]+v*attr[b, i]+s*attr[c, i]


def picture(parts, yaw=0., centre=(0, -.1, 0), span=1.8, size=(420, 640), light=(-.45, .6, .66)):
    """parts: (points, normals, triangles, colour or per-vertex colour)."""
    w, h = size
    depth, out = np.full((h, w), -1e9), np.zeros((h, w, 6))
    c, s = np.cos(yaw), np.sin(yaw)
    r = np.array([[c, 0, -s], [0, 1, 0], [s, 0, c]])
    for p, n, tri, color in parts:
        q, m = (p-centre)@r.T, n@r.T
        xy = np.stack([w/2+q[:, 0]*h/span, h/2-q[:, 1]*h/span], 1)
        color = np.broadcast_to(np.asarray(color, float), (len(p), 3))
        fill(xy, q[:, 2], np.concatenate([m, color], 1), np.asarray(tri), depth, out)
    n = out[:, :, :3]/np.linalg.norm(out[:, :, :3], axis=2, keepdims=True).clip(1e-9)
    n[n[:, :, 2] < 0] *= -1
    light = np.array(light)/np.linalg.norm(light)
    shade = .22+.2*(n[:, :, 1:2]*.5+.5)+.75*(n@light).clip(0)[..., None]
    image = np.where(depth[..., None] > -1e8, out[:, :, 3:]*shade, .5)
    return (image.clip(0, 1)**(1/2.2)*255).astype(np.uint8)


def save(path, *rows):
    Image.fromarray(np.concatenate([np.concatenate(r, 1) for r in rows])).save(path)
