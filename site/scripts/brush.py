"""A painter's hand for pictures that come out of Blender: used for the pizzas' (pizza/picture.py) and the posters (world/poster.py)."""
import numpy as np

LUM = [0.3, 0.59, 0.11]


def box(a, r):
    """The mean of a picture over a square of 2r+1 dots."""
    a = np.pad(a, ((r + 1, r), (r + 1, r)) + ((0, 0),) * (a.ndim - 2), 'edge').cumsum(0).cumsum(1)
    n = 2 * r + 1
    return (a[n:, n:] - a[:-n, n:] - a[n:, :-n] + a[:-n, :-n]) / (n * n)


def soft(a, r):
    """Three boxes make a bell."""
    for _ in range(3):
        a = box(a, max(1, round(r)))
    return a


def step(a, b, x):
    """From 0 at `a` to 1 at `b`, gently."""
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def ramp(t, colours):
    """The colour at `t`, 0 to 1, on a scale of evenly spaced ones."""
    at = np.linspace(0, 1, len(colours))
    return np.stack([np.interp(t, at, [c[i] for c in colours]) for i in range(3)], -1)


def strokes(rgb, r, sharp=8):
    """
    Kuwahara's filter in eight directions: every dot takes the mean colour of that neighbour patch which is the most even, so
    that surfaces run together into strokes and edges stay where they are.
    """
    lum = rgb @ LUM
    mean, var = box(rgb, r), np.maximum(box(lum * lum, r) - box(lum, r) ** 2, 0)
    top, under = 0, 0
    for k in range(8):
        a = k * np.pi / 4
        dy, dx = round(np.sin(a) * r), round(np.cos(a) * r)
        m, v = np.roll(mean, (dy, dx), (0, 1)), np.roll(var, (dy, dx), (0, 1))
        w = 1 / (1e-5 + v) ** (sharp / 4)
        top, under = top + m * w[..., None], under + w
    return top / under[..., None]


def clouds(rng, shape, r):
    """Noise in patches about r dots wide, mostly between -1 and 1."""
    v = soft(rng.normal(0, 1, shape), r)
    return v / (v.std() * 2)
