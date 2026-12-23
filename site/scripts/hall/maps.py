"""
Paints the tiling pictures that need no 3D: the pressed-tin ceiling, as a height, a normal map and a
tint of its hollows. Run with any Python that has numpy and Pillow:

    python maps.py
"""
import os
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', '..', 'public', 'hall')
WORK = os.path.join(HERE, '.work')      # what only the other scripts need
N = 512


def smooth(a, b, x):
    k = np.clip((x - a) / (b - a), 0, 1)
    return k * k * (3 - 2 * k)


def bump(x, at, w):
    """A rounded bead at `at`, `w` to each side."""
    return np.sqrt(np.clip(1 - ((x - at) / w) ** 2, 0, 1))


def tin():
    """One plate: a beaded border, a coved square, a rosette in it, a quarter flower at each corner."""
    v, u = np.mgrid[0:N, 0:N] / N + 0.5 / N
    x, y = np.abs(u - 0.5) * 2, np.abs(v - 0.5) * 2           # 0 in the middle, 1 at the seam
    sq = np.maximum(x, y)
    r = np.hypot(x, y)
    a = np.arctan2(v - 0.5, u - 0.5)
    h = np.zeros((N, N))
    h += 0.45 * smooth(0.80, 0.66, sq)                         # the field stands up out of the border
    h += 0.16 * bump(sq, 0.90, 0.045) + 0.13 * bump(sq, 0.60, 0.03)
    h -= 0.35 * bump(sq, 1.0, 0.018)                            # the seam between two plates
    petals = 0.5 + 0.5 * np.cos(a * 8)
    h += 0.34 * smooth(0.47, 0.40, r) * (0.35 + 0.65 * petals ** 0.6) * smooth(0.06, 0.2, r)
    h += 0.42 * np.sqrt(np.clip(1 - (r / 0.13) ** 2, 0, 1)) + 0.12 * bump(r, 0.50, 0.025)
    cx, cy = 1 - x, 1 - y
    rc = np.hypot(cx, cy)
    ac = np.arctan2(cy, cx)
    h += 0.30 * smooth(0.19, 0.13, rc) * (0.5 + 0.5 * np.cos(ac * 8) ** 2) * smooth(0.02, 0.06, rc)
    # beads run along the border
    along = np.minimum(x, y)
    h += 0.10 * bump(sq, 0.745, 0.03) * np.abs(np.sin(along * np.pi * 14)) ** 0.7
    return h


def blur(a, r):
    k = np.exp(-0.5 * (np.arange(-3 * r, 3 * r + 1) / r) ** 2)
    k /= k.sum()
    for ax in (0, 1):
        a = sum(np.roll(a, i - 3 * r, ax) * w for i, w in enumerate(k))
    return a


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    os.makedirs(WORK, exist_ok=True)
    h = blur(tin(), 1)
    g = (h - h.min()) / (h.max() - h.min())
    Image.fromarray((g * 65535).astype(np.uint16)).save(os.path.join(WORK, 'tin-height.png'))
    k = 5.5 * N / 512
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k
    n = np.dstack([-dx, dy, np.ones_like(h)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    # blue carries how deep in a hollow the point is: the shader works z out of x and y
    deep = np.clip(1 - 1.9 * np.clip(blur(h, 9) - h, 0, None), 0.35, 1)
    px = np.dstack([n[..., 0] * 0.5 + 0.5, n[..., 1] * 0.5 + 0.5, deep])
    Image.fromarray((px * 255 + 0.5).astype(np.uint8)).save(os.path.join(OUT, 'tin.webp'), quality=88, method=6)
    print({f: os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT)})
