"""
Land for the little worlds: a round of ground as a field of heights, worn down by rain, and painted by what would grow
there. One unit is a pizza from its middle to its rim; x is to the right, y away from the visitor and z up.
"""
import os
import sys
import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'pizza'))
from shapes import fbm, lin, mix, step, value  # noqa: E402,F401

# how far a world reaches from the middle: up to the crust of the pizza it comes out of
EDGE = 0.86


def ridged(x, y, seed, octaves=5):
    """Noise with sharp crests, 0 to 1: every finer layer only roughens the crests of the one before."""
    out, size, w = 0, 0, 1.0
    for i in range(octaves):
        n = 1 - np.abs(2 * value(x, y, seed + i * 17) - 1)
        n = n * n * w
        w = np.clip(n * 1.7, 0, 1)
        out = out + n / 2 ** i
        size += 1 / 2 ** i
        x, y = (0.8 * x - 0.6 * y) * 2.07 + 3.7, (0.6 * x + 0.8 * y) * 2.07 + 8.1
    return out / size


def grid(n):
    """Points `n` by `n` over the square a world lies in, a little past its edge."""
    a = np.linspace(-EDGE - 0.02, EDGE + 0.02, n)
    return np.meshgrid(a, a, indexing='xy')


def slope(h, cell):
    gy, gx = np.gradient(h, cell)
    return np.hypot(gx, gy)


def rain(h, cell, drops=120000, seed=0, wide=3, life=36, dig=0.32, leave=0.3, carry=4.0):
    """
    Lets rain fall on it: every drop runs downhill, takes ground along where it is quick and leaves it where it slows
    down. Returns the heights, and how much water went by.
    """
    rng = np.random.default_rng(seed)
    n = h.shape[0]
    b, went = (h / cell).ravel().copy(), np.zeros(n * n)
    # a drop is as wide as this, and digs the most in its middle
    o = np.arange(-wide, wide + 1)
    ox, oy = (a.ravel() for a in np.meshgrid(o, o))
    w = np.clip(wide - np.hypot(ox, oy), 0, None)
    ox, oy, w = ox[w > 0], oy[w > 0], w[w > 0] / w.sum()
    batch = 6000
    for _ in range(max(1, drops // batch)):
        px, py = rng.uniform(1, n - 2, batch), rng.uniform(1, n - 2, batch)
        dx, dy = np.zeros(batch), np.zeros(batch)
        speed, water, load = np.ones(batch), np.ones(batch), np.zeros(batch)
        for _ in range(life):
            i, k = px.astype(int), py.astype(int)
            u, v, at = px - i, py - k, k * n + i
            a, c, d, e = b[at], b[at + 1], b[at + n], b[at + n + 1]
            here = (a * (1 - u) + c * u) * (1 - v) + (d * (1 - u) + e * u) * v
            gx, gy = (c - a) * (1 - v) + (e - d) * v, (d - a) * (1 - u) + (e - c) * u
            dx, dy = dx * 0.08 - gx * 0.92, dy * 0.08 - gy * 0.92
            far = np.maximum(np.hypot(dx, dy), 1e-6)
            dx, dy = dx / far, dy / far
            qx, qy = np.clip(px + dx, 1, n - 2.01), np.clip(py + dy, 1, n - 2.01)
            i2, k2 = qx.astype(int), qy.astype(int)
            u2, v2, at2 = qx - i2, qy - k2, k2 * n + i2
            there = (b[at2] * (1 - u2) + b[at2 + 1] * u2) * (1 - v2) + (b[at2 + n] * (1 - u2) + b[at2 + n + 1] * u2) * v2
            fall = here - there
            can = np.maximum(fall, 0.01) * speed * water * carry
            drop = np.where(fall < 0, np.minimum(load, -fall), np.where(load > can, (load - can) * leave, 0))
            take = np.where((fall > 0) & (load <= can), np.minimum((can - load) * dig, fall), 0)
            for off, share in ((0, (1 - u) * (1 - v)), (1, u * (1 - v)), (n, (1 - u) * v), (n + 1, u * v)):
                b += np.bincount(at + off, drop * share, n * n)
                went += np.bincount(at + off, water * share, n * n)
            bx, by = np.clip(i[:, None] + ox, 0, n - 1), np.clip(k[:, None] + oy, 0, n - 1)
            b -= np.bincount((by * n + bx).ravel(), (take[:, None] * w).ravel(), n * n)
            load += take - drop
            speed = np.sqrt(np.maximum(speed * speed + fall * 1.2, 0.05))
            water *= 0.985
            px, py = qx, qy
    return b.reshape(n, n) * cell, went.reshape(n, n) / went.mean()


def dots(x, y, per, seed, share, size=0.32):
    """Round spots strewn about, `per` to a unit each way: `share` of the places have one. 0 beside them, 1 on them."""
    u, v = x * per, y * per
    out = np.zeros_like(x)
    hash_ = lambda i, j, k: np.modf(np.abs(np.sin(i * 127.1 + j * 311.7 + (seed + k) * 74.7) * 43758.5453))[0]
    i0, j0 = np.floor(u), np.floor(v)
    for di in (-1, 0, 1):
        for dj in (-1, 0, 1):
            i, j = i0 + di, j0 + dj
            r = size * (0.6 + 0.8 * hash_(i, j, 3))
            d = np.hypot(u - i - hash_(i, j, 1), v - j - hash_(i, j, 2))
            out = np.maximum(out, step(r, r * 0.55, d) * (hash_(i, j, 4) < share))
    return out


def shrink(mask, n):
    """Takes the outermost `n` points off a patch; a negative number adds as many."""
    for _ in range(abs(n)):
        m = mask if n > 0 else ~mask
        m = m & np.roll(m, 1, 0) & np.roll(m, -1, 0) & np.roll(m, 1, 1) & np.roll(m, -1, 1)
        mask = m if n > 0 else ~m
    return mask


def soft(a, times=1):
    for _ in range(times):
        a = (np.roll(a, 1, 0) + 2 * a + np.roll(a, -1, 0)) / 4
        a = (np.roll(a, 1, 1) + 2 * a + np.roll(a, -1, 1)) / 4
    return a
