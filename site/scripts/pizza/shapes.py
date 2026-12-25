"""
What lies on a pizza. Everything here is a sheet: a grid of points with a colour and a roughness of its own at every one of
them, drawn from above, since that is the only side that is ever seen. The pizza is one unit from its middle to its rim,
which is fifteen centimetres.
"""
import math
import re
import numpy as np

TAU = math.tau


def lin(h):
    c = np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def step(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def mix(a, b, k):
    """Colours or numbers: `k` of b."""
    a, b, k = (np.asarray(v, float) for v in (a, b, k))
    if max(a.ndim, b.ndim) > k.ndim or a.shape[-1:] == (3,) or b.shape[-1:] == (3,):
        k = k[..., None]
    return a + (b - a) * k


def value(x, y, seed):
    """Smooth noise between 0 and 1, about one bump to a unit."""
    ix, iy = np.floor(x), np.floor(y)
    fx, fy = x - ix, y - iy
    u, v = (f * f * f * (f * (f * 6 - 15) + 10) for f in (fx, fy))

    def at(dx, dy):
        h = np.sin((ix + dx) * 127.1 + (iy + dy) * 311.7 + seed * 74.7) * 43758.5453
        return h - np.floor(h)
    return (at(0, 0) * (1 - u) + at(1, 0) * u) * (1 - v) + (at(0, 1) * (1 - u) + at(1, 1) * u) * v


def fbm(x, y, seed, octaves=4):
    out, size, a, b = 0, 0, 0.8, 0.6
    for i in range(octaves):
        out = out + value(x, y, seed + i * 13) / 2 ** i
        size += 1 / 2 ** i
        x, y = (a * x - b * y) * 2.03 + 5.1, (b * x + a * y) * 2.03 + 1.7
    return out / size


def round_noise(angle, turns, seed, octaves=3):
    """The same going round: it meets itself."""
    return fbm(np.cos(angle) * turns / TAU + 9, np.sin(angle) * turns / TAU + 9, seed, octaves)


def spots(x, y, places, seed, ragged=0.5, soft=0.35):
    """How deep in one of the round, ragged spots every point is: 0 outside, 1 well inside. `places` are x, y, radius."""
    out = np.zeros(np.shape(x))
    wobble = (fbm(x * 26, y * 26, seed, 3) - 0.5) * 2 * ragged
    for cx, cy, r in places:
        near = (np.abs(x - cx) < r * 1.8) & (np.abs(y - cy) < r * 1.8)
        d = np.hypot(x[near] - cx, y[near] - cy) / r + wobble[near]
        out[near] = np.maximum(out[near], step(1, 1 - soft, d))
    return out


class Sheet:
    def __init__(self, x, y, z, color, rough):
        self.p = np.stack(np.broadcast_arrays(x, y, z), -1).astype(float)
        self.c = np.broadcast_to(np.asarray(color, float), self.p.shape).copy()
        self.r = np.broadcast_to(np.asarray(rough, float), self.p.shape[:2]).copy()


def disc(rows, cols):
    """How far out, and which way: the last column is the first again."""
    t, a = np.meshgrid(np.linspace(0, 1, rows), np.linspace(0, TAU, cols + 1), indexing='ij')
    return t, a


def strip(rows, cols):
    """Along, 0 to 1, and across, -1 to 1."""
    return np.meshgrid(np.linspace(0, 1, rows), np.linspace(-1, 1, cols), indexing='ij')


def edge(t, power=8, how=0.5):
    """Flat on top and round at the edge."""
    return np.clip(1 - np.abs(t) ** power, 0, 1) ** how


# ---------- what is cut into rounds ----------

def pepperoni(rng, r=0.142):
    s = rng.integers(1000)
    t, a = disc(34, 72)
    out = r * (0.97 + 0.07 * round_noise(a, 5, s))
    x, y = out * t * np.cos(a), out * t * np.sin(a)
    # the edge curls up in the heat, and fat collects in the cup
    curl = 0.55 + 0.75 * round_noise(a, 4, s + 3)
    z = (0.016 + 0.046 * curl * step(0.45, 0.96, t) + 0.006 * (fbm(x * 30, y * 30, s, 3) - 0.5)) * edge(t, 22, 0.5)
    fat = step(0.58, 0.7, fbm(x * 46, y * 46, s + 5, 2)) * (1 - step(0.8, 0.95, t))
    c = mix(lin('#a92a16'), lin('#c94a22'), fbm(x * 12, y * 12, s + 7, 3))
    c = mix(c, lin('#e59a6e'), fat * 0.75)
    c = mix(c, lin('#4a0f0a'), step(0.8, 1, t) * (0.35 + 0.6 * curl / 1.3))
    pool = step(0.62, 0.2, t + 0.5 * (fbm(x * 9, y * 9, s + 9, 2) - 0.5))
    return Sheet(x, y, z, mix(c, lin('#d8551f'), pool * 0.35), 0.42 - 0.24 * pool)


def olive(rng, r=0.062, hole=0.42):
    s = rng.integers(1000)
    q, a = disc(16, 40)
    # from inside the hole over the cut face to the skin
    rad = r * (hole + (1 - hole) * q) * (1 + 0.05 * np.cos(a * 2 + s))
    x, y = rad * np.cos(a), rad * np.sin(a)
    z = 0.034 * edge(2 * q - 1, 5, 0.45)
    c = mix(lin('#6b4a55'), lin('#4a3038'), fbm(x * 60, y * 60, s, 2))
    c = mix(c, lin('#8c6a6c'), step(0.3, 0.05, q) * 0.7)
    c = mix(c, lin('#120d10'), step(0.7, 0.84, q))
    return Sheet(x, y, z, c, 0.24)


def tomato(rng, r=0.092, cut=True):
    s = rng.integers(1000)
    t, a = disc(30, 60)
    out = r * (1 + 0.05 * np.cos(a * 2 + s) + 0.03 * round_noise(a, 5, s))
    x, y = out * t * np.cos(a), out * t * np.sin(a)
    if not cut:
        z = 0.082 * np.sqrt(np.clip(1 - t ** 2.2, 0, 1)) * (1 + 0.05 * round_noise(a, 9, s))
        c = mix(lin('#c3170c'), lin('#e2491c'), fbm(x * 9, y * 9, s, 2) * 0.8)
        return Sheet(x, y, z, mix(c, lin('#6d0f08'), step(0.75, 0.9, fbm(x * 14, y * 14, s + 2, 2))), 0.16)
    # three chambers of jelly with the seeds in them, between walls of flesh
    n = 3 + s % 2
    chamber = step(0.2, 0.3, t) * step(0.84, 0.74, t) * step(0.16, 0.42, np.abs(np.sin(a * n / 2 + s)))
    z = 0.05 * edge(t, 9, 0.45) - 0.012 * chamber
    c = mix(lin('#d23a22'), lin('#ea6a45'), fbm(x * 30, y * 30, s, 3))
    c = mix(c, lin('#b8260c'), chamber * 0.85)
    c = mix(c, lin('#a80f08'), step(0.88, 0.97, t))
    for _ in range(11):
        b, d = rng.uniform(0, TAU), rng.uniform(0.4, 0.68) * r
        if abs(math.sin(b * n / 2 + s)) < 0.45:
            continue
        cx, cy = d * math.cos(b), d * math.sin(b)
        u, v = (x - cx) * math.cos(b) + (y - cy) * math.sin(b), -(x - cx) * math.sin(b) + (y - cy) * math.cos(b)
        seed = step(1, 0.6, np.hypot(u / 0.011, v / 0.0065))
        c, z = mix(c, lin('#f0cf8c'), seed), z + 0.007 * seed
    return Sheet(x, y, z, c, 0.17)


def fig(rng, r=0.15):
    s = rng.integers(1000)
    t, a = disc(40, 72)
    out = r * (0.9 + 0.16 * np.cos(a) + 0.13 * np.clip(np.cos(a), 0, 1) ** 6 + 0.03 * round_noise(a, 5, s))
    x, y = out * t * np.cos(a), out * t * np.sin(a) * 0.95
    d = t + 0.09 * (fbm(x * 24, y * 24, s, 3) - 0.5)
    grain = value(a * 11, t * 17, s) * value(x * 90, y * 90, s + 1)
    c = mix(lin('#9c1f2e'), lin('#d0604f'), fbm(x * 26, y * 26, s + 2, 3))
    c = mix(c, lin('#f1c98d'), step(0.42, 0.62, grain))
    c = mix(c, lin('#5c1322'), step(0.16, 0.02, t))
    c = mix(c, lin('#f3dfc4'), step(0.6, 0.72, d))
    c = mix(c, lin('#b7a05c'), step(0.86, 0.92, d) * 0.6)
    c = mix(c, lin('#38173a'), step(0.92, 0.965, t))
    z = 0.06 * edge(t, 7, 0.45) + 0.012 * step(0.66, 0.4, d) * (0.4 + fbm(x * 60, y * 60, s + 4, 2)) - 0.012 * step(0.14, 0, t)
    return Sheet(x, y, z, c, mix(0.2, 0.5, step(0.6, 0.72, d)))


# ---------- leaves ----------

def leaf(rng, long, wide, tip, colors, puff=0.02, veins=7, curl=0.3, rough=0.42, outline=None, bend=0.5, grain=0.0):
    """A leaf along y with its stalk at the near end. `tip` says where it is widest; the colours are of its blade, its veins and its edge."""
    s = rng.integers(1000)
    u, c = strip(64, 27)
    top = tip ** tip * (1 - tip) ** (1 - tip)
    w = (u ** tip * (1 - u) ** (1 - tip) / top) ** 0.85 if outline is None else outline(u, s)
    half = wide / 2 * (w * (1 + 0.1 * (value(u * 9, c * 0 + (c > 0), s) - 0.5)) + 0.02)
    turn = bend * rng.uniform(-1, 1) * (u - 0.5)
    x, y = c * half, long * (u - 0.5)
    x, y = x * np.cos(turn) - 0.5 * long * turn * (u - 0.5), y + x * np.sin(turn)
    vein = np.abs(((u * veins - np.abs(c) * 1.5) % 1) - 0.5) * 2
    side = step(0.86, 1, vein) * step(0.02, 0.2, np.abs(c)) * step(1, 0.7, np.abs(c)) if veins else 0 * u
    mid = step(0.09, 0.02, np.abs(c) * (half / (wide / 2)))
    z = 0.014 + puff * (1 - np.abs(c) ** 3) * (0.55 + 0.45 * (1 - vein) if veins else 1) * w - puff * 0.7 * mid
    # one side stands up, the other hangs, and the whole thing is a little wavy
    z = z + curl * half * c * c * rng.uniform(0.1, 1) + 0.5 * curl * long * rng.uniform(-0.2, 0.3) * (u - 0.4) ** 2 * 2
    z = z + 0.014 * (fbm(u * 5, c * 1.5, s + 2, 2) - 0.5) + grain * (value(x * 130, y * 130, s) - 0.5)
    k = mix(lin(colors[0]), lin(colors[2]), step(0.35, 0.75, fbm(u * 5 + 3, c * 2, s + 4, 3)))
    k = k * mix(np.array([0.8, 0.86, 0.8]), np.array([1.35, 1.2, 1.0]), rng.random())
    k = mix(k, lin(colors[1]), np.maximum(side * 0.5, mid * 0.85))
    k = mix(k, lin(colors[2]) * 0.6, step(0.86, 1, np.abs(c)) * 0.6)
    return Sheet(x, y, np.maximum(z, 0.004), k, rough)


def basil(rng, long=0.34):
    return leaf(rng, long, long * 0.62, 0.45, ('#2f7219', '#7fb046', '#1d4d12'), puff=0.032, veins=6, curl=0.35, rough=0.33)


def sage(rng, long=0.3):
    return leaf(rng, long, long * 0.34, 0.5, ('#7f9a6c', '#b9c8a2', '#5f7c55'), puff=0.016, veins=9, curl=0.3, rough=0.75, grain=0.007)


def arugula(rng, long=0.42):
    k = rng.uniform(2.6, 3.4)

    def lobes(u, s):
        blade = step(0.22, 0.4, u)
        cut = np.abs(np.sin(np.pi * ((u - 0.3) / 0.7) * k + 0.4)) ** 0.75
        return blade * (0.26 + 0.74 * mix(cut, 1, step(0.76, 0.86, u))) * step(1.02, 0.84, u) ** 0.6 * (0.55 + 0.45 * step(0.3, 0.8, u)) + 0.055
    return leaf(rng, long, long * 0.42, 0.6, ('#3f8a22', '#c2d68c', '#27600f'), puff=0.014, veins=0, curl=0.55, rough=0.4, outline=lobes, bend=1.5)


def rosemary(rng, long=0.38):
    """A sprig is many sheets: its stalk, and the needles on both sides of it."""
    out = []
    u, c = strip(24, 5)
    swing = rng.uniform(-0.25, 0.25)
    bow = lambda v: swing * long * (v - 0.5) ** 2 * 4 * 0.25
    out.append(Sheet(c * 0.006 + bow(u), long * (u - 0.5), 0.026 + 0.006 * (1 - c * c), lin('#7a5a3a'), 0.7))
    for i in range(46):
        v = 0.06 + 0.94 * i / 46
        side = 1 if i % 2 else -1
        n = long * rng.uniform(0.17, 0.25) * (1 - 0.55 * v)
        a = side * rng.uniform(0.55, 1.15)
        q, d = strip(9, 5)
        px, py = d * 0.0085 * edge(2 * q - 1, 3, 0.5), q * n
        x = px * math.cos(a) + py * math.sin(a) + bow(v)
        y = -px * math.sin(a) + py * math.cos(a) + long * (v - 0.5)
        lift = rng.uniform(0.02, 0.07)
        color = mix(lin('#33552c'), lin('#6d8a57'), np.abs(d) * 0.0 + rng.uniform(0, 0.8))
        out.append(Sheet(x, y, 0.028 + lift * q + 0.006 * (1 - d * d), mix(color, lin('#a9b98c'), step(0.3, 0, np.abs(d)) * 0.4), 0.45))
    return out


# ---------- slices and strips ----------

def mushroom(rng, r=0.17):
    s = rng.integers(1000)
    v, c = strip(56, 41)
    stalk = 0.27 * (1 + 0.25 * step(0.16, 0, v) + 0.1 * np.sin(v * 9))
    cap = np.sqrt(np.clip(1 - (np.clip(v - 0.47, 0, 1) / 0.53) ** 2, 0, 1)) ** 0.9
    half = mix(stalk, cap, step(0.4, 0.5, v)) * r
    x, y = c * half, (v - 0.55) * r * 1.75
    # the brim of the cap hangs a little lower than where the stalk goes in
    y = y - 0.16 * r * np.abs(c) ** 2 * step(0.42, 0.52, v) * step(0.9, 0.5, v)
    z = 0.026 * edge(c, 10, 0.45) * edge(2 * v - 1, 22, 0.45) + 0.008 * (fbm(x * 9, y * 9, s, 2) - 0.5)
    gills = step(0.44, 0.5, v) * step(0.64, 0.56, v) * step(0.24, 0.36, np.abs(c))
    k = mix(lin('#efe0c0'), lin('#dcc094'), fbm(x * 16, y * 16, s, 3))
    k = mix(k, lin('#7d5134'), gills * (0.62 + 0.25 * value(c * 26, v * 3, s)))
    skin = step(0.82, 0.97, np.maximum(np.abs(c), step(0.8, 1, v))) * step(0.46, 0.56, v)
    k = mix(k, lin('#8f5f38'), skin * 0.9)
    return Sheet(x, y, z, mix(k, lin('#a8682f'), step(0.58, 0.82, fbm(x * 11, y * 11, s + 4, 3)) * 0.55), 0.5)


def avocado(rng, r=0.21):
    s = rng.integers(1000)
    u, c = strip(64, 27)
    a = (u - 0.5) * 2.5
    half = 0.074 * edge(2 * u - 1, 2.3, 0.6)
    rad = r + c * half + 0.02 * np.cos(a)
    x, y = rad * np.sin(a), rad * np.cos(a) - r
    q = (c + 1) / 2
    k = mix(lin('#f0dc8a'), lin('#d5d877'), step(0.1, 0.55, q))
    k = mix(k, lin('#8fb544'), step(0.5, 0.88, q))
    k = mix(k, lin('#2c4416'), step(0.92, 0.98, q))
    z = 0.075 * edge(c, 3, 0.55) * edge(2 * u - 1, 6, 0.5) + 0.004 * (fbm(x * 30, y * 30, s, 2) - 0.5)
    return Sheet(x, y, z, mix(k, k * 0.86, fbm(x * 14, y * 14, s, 3)), 0.32)


def pepper(rng, long=0.4):
    s = rng.integers(1000)
    u, c = strip(56, 13)
    a = (u - 0.5) * rng.uniform(1.2, 2.3)
    r = long / 2
    half = 0.029 * edge(2 * u - 1, 9, 0.5) * (1 + 0.25 * (fbm(u * 6, u * 0, s, 2) - 0.5))
    x, y = (r + c * half) * np.sin(a), (r + c * half) * np.cos(a) - r
    z = 0.032 * edge(c, 2.4, 0.5) + 0.03 * fbm(u * 3, u * 0 + 4, s + 1, 2)
    k = mix(lin('#f7b90f'), lin('#ef9a0a'), fbm(x * 12, y * 12, s, 3))
    k = mix(k, lin('#fbdf7c'), step(0.55, 0.95, c) * 0.75)
    return Sheet(x, y, z, mix(k, lin('#8a4a10'), step(0.68, 0.85, fbm(x * 15, y * 15, s + 5, 3)) * 0.7), 0.2)


def ham(rng, long=0.8, wide=0.3):
    """Prosciutto, let fall in folds."""
    s = rng.integers(1000)
    u, c = strip(150, 45)
    n = rng.uniform(2.6, 3.8)
    phase = u * n + 1.5 * (fbm(u * 2.4, c * 0.9, s, 3) - 0.5) + 0.22 * c
    fold = np.sin(phase * TAU)
    pinch = 0.55 + 0.6 * fbm(u * 3.2, u * 0, s + 1, 3)
    x = c * wide / 2 * pinch * (1 + 0.12 * fold) + 0.05 * (fbm(u * 3, u * 0 + 9, s + 7, 2) - 0.5)
    y = long * (u - 0.5) + 0.03 * np.cos(phase * TAU)
    turn = rng.uniform(-0.9, 0.9) * (u - 0.5)
    x, y = x * np.cos(turn) - y * np.sin(turn) * 0.6, y + x * np.sin(turn)
    z = 0.028 + 0.062 * (fold * 0.5 + 0.5) ** 0.7 * (0.35 + 1.1 * fbm(u * 5, c * 1.6, s + 2, 3)) + 0.03 * np.abs(c) ** 3 + 0.01 * (fbm(u * 24, c * 5, s + 8, 2) - 0.5)
    k = mix(lin('#b8443c'), lin('#df8276'), fbm(c * 5, u * 5, s + 3, 3))
    fat = step(0.55, 0.66, fbm(c * 5.5 + 2 + 0.6 * fold, u * 1.6, s + 6, 3))
    k = mix(k, lin('#f6dccb'), fat * 0.75)
    k = mix(k, lin('#fbeadb'), step(0.72, 0.86, c + 0.12 * (fbm(u * 12, u * 0, s, 2) - 0.5)))
    return Sheet(x, y, z, k, 0.33)


def shaving(rng, r=0.13):
    """Hard cheese off a peeler."""
    s = rng.integers(1000)
    t, a = disc(16, 48)
    out = r * (0.45 + 0.9 * round_noise(a, 7, s, 3)) * (1 + 0.45 * np.cos(2 * a))
    x, y = out * t * np.cos(a), out * t * np.sin(a)
    roll = rng.uniform(0.6, 2.4)
    z = 0.014 + roll * y * y * 1.6 + 0.35 * x * rng.uniform(-0.5, 0.5) + 0.03 * np.abs(rng.uniform(-0.5, 0.5))
    k = mix(lin('#f6e7ae'), lin('#e6cb7e'), fbm(x * 9 + 2, y * 60, s, 3))
    return Sheet(x, y, np.maximum(z, 0.006), k, 0.5)


def dried_tomato(rng, r=0.15):
    s = rng.integers(1000)
    t, a = disc(36, 72)
    out = r * (0.8 + 0.4 * round_noise(a, 6, s, 3))
    x, y = out * t * np.cos(a), out * t * np.sin(a) * 0.62
    ridge = 1 - np.abs(fbm(x * 15, y * 15, s, 3) - 0.5) * 4
    z = (0.03 + 0.034 * np.clip(ridge, 0, 1) + 0.03 * step(0.6, 0.95, t)) * edge(t, 12, 0.5)
    k = mix(lin('#6a1009'), lin('#b92c12'), np.clip(ridge, 0, 1))
    return Sheet(x, y, z, mix(k, lin('#e08a3a'), step(0.7, 0.78, value(x * 48, y * 48, s + 2)) * step(0.75, 0.5, t) * 0.7), 0.24)


# ---------- lumps, seeds, drops ----------

def lump(rng, r, colors, rough=0.6, tall=0.7, bumpy=0.5, veins=0.0):
    s = rng.integers(1000)
    t, a = disc(18, 34)
    out = r * (0.7 + 0.6 * round_noise(a, 5, s, 3))
    x, y = out * t * np.cos(a), out * t * np.sin(a) * rng.uniform(0.7, 1)
    n = fbm(x / r * 2.2, y / r * 2.2, s, 4)
    z = r * tall * edge(t, 2.4, 0.5) * (1 - bumpy / 2 + bumpy * n)
    k = mix(lin(colors[0]), lin(colors[1]), step(0.35, 0.75, n))
    if veins:
        k = mix(k, lin(colors[2]), step(0.1, 0.02, np.abs(fbm(x * 22, y * 22, s + 8, 3) - 0.5)) * veins)
    return Sheet(x, y, z, k, rough)


def grain(rng, long, wide, colors, rough=0.45):
    """A seed or a nut: pointed at one end."""
    s = rng.integers(1000)
    t, a = disc(9, 18)
    out = 1 - 0.28 * np.cos(a)
    x, y = long / 2 * out * t * np.cos(a), wide / 2 * out * t * np.sin(a)
    z = wide * 0.75 * np.sqrt(np.clip(1 - t * t, 0, 1))
    k = mix(lin(colors[0]), lin(colors[1]), step(-0.1, 0.9, x / long * 2 + 0.7 * (value(x * 70, y * 70, s) - 0.5)))
    return Sheet(x, y, z, k, rough)


def thread(points, wide, color, rough, tall=0.75):
    """Something poured: a rounded line through the points, thick where it slowed down."""
    p = np.asarray(points, float)
    d = np.gradient(p, axis=0)
    n = np.stack([-d[:, 1], d[:, 0]], 1) / np.maximum(np.hypot(*d.T), 1e-6)[:, None]
    c = np.linspace(-1, 1, 9)
    w = np.broadcast_to(wide, len(p))
    x, y = (p[:, i, None] + n[:, i, None] * c * w[:, None] for i in (0, 1))
    return Sheet(x, y, w[:, None] * tall * np.sqrt(np.clip(1 - c * c, 0, 1)) + 0.002, lin(color), rough)


def burrata(rng, r=0.3):
    s = rng.integers(1000)
    t, a = disc(90, 150)
    out = r * (1 + 0.035 * np.cos(a * 2 + 1) + 0.03 * round_noise(a, 6, s))
    x, y = out * t * np.cos(a), out * t * np.sin(a)
    folds = np.cos(a * 9 + 5 * round_noise(a, 6, s + 1)) * step(0.02, 0.2, t) * step(0.75, 0.2, t)
    z = 0.21 * np.clip(1 - t ** 2.5, 0, 1) ** 0.52 + 0.012 * folds
    # the knot it is tied with, and the skin drawn up to it
    z = z - 0.045 * step(0.34, 0.1, t) + 0.05 * step(0.13, 0.05, t) * (0.7 + 0.6 * fbm(x * 40, y * 40, s, 2))
    z = z + 0.006 * (fbm(x * 14, y * 14, s + 2, 3) - 0.5)
    k = mix(lin('#fdf8ec'), lin('#f1e4c6'), fbm(x * 7, y * 7, s + 3, 3) * 0.7)
    oil = step(0.52, 0.66, fbm(x * 6 + 1, y * 6, s + 5, 3)) * step(0.15, 0.4, t)
    k = mix(k, lin('#dcc766'), oil * 0.4)
    for _ in range(90):
        b, d = rng.uniform(0, TAU), math.sqrt(rng.uniform(0, 0.8)) * r
        q = rng.uniform(0.003, 0.0085)
        k = mix(k, lin('#241a14'), step(1, 0.5, np.hypot(x - d * math.cos(b), y - d * math.sin(b)) / q))
    return Sheet(x, y, z, k, 0.3 - 0.16 * oil)


def blossom(rng, r=0.05, petals=6, color='#f4c21c', heart='#b8650f'):
    out = []
    for i in range(petals):
        t, a = disc(7, 14)
        q = TAU * i / petals + rng.uniform(-0.1, 0.1)
        u, v = r * (0.62 + 0.42 * t * np.cos(a)), r * 0.34 * t * np.sin(a)
        x, y = u * math.cos(q) - v * math.sin(q), u * math.sin(q) + v * math.cos(q)
        out.append(Sheet(x, y, 0.02 + 0.012 * (u / r) + 0.004 * np.cos(v / r * 9), mix(lin(color), lin(color) * 0.7, step(0.6, 0.3, u / r)), 0.6))
    t, a = disc(6, 14)
    out.append(Sheet(r * 0.3 * t * np.cos(a), r * 0.3 * t * np.sin(a), 0.028 + 0.014 * np.sqrt(np.clip(1 - t * t, 0, 1)), lin(heart), 0.7))
    return out


def lavender(rng, long=0.26):
    out = []
    u, c = strip(14, 5)
    out.append(Sheet(c * 0.005, long * (u - 0.5), 0.018 + 0.004 * (1 - c * c), lin('#7d8f5b'), 0.6))
    for i in range(26):
        v = 0.42 + 0.56 * i / 26
        b = lump(rng, 0.017 * (1.15 - 0.5 * abs(2 * (v - 0.7))), ('#8a6cc4', '#5b3f97'), 0.65, 0.9)
        b.p[..., 0] += rng.uniform(-0.016, 0.016)
        b.p[..., 1] += long * (v - 0.5)
        b.p[..., 2] += 0.012
        out.append(b)
    return out


# ---------- walls, for the floor plan ----------

def bar(rng, long, wide=0.056):
    """A stick cut from a block of mozzarella, its edges run a little."""
    s = rng.integers(1000)
    u, c = strip(max(26, int(long * 110)), 15)
    x0, y = c * wide / 2, long * (u - 0.5)
    half = 1 + 0.20 * (fbm(y * 11, c * 0 + (c > 0) * 7, s, 3) - 0.5)
    x = x0 * half * edge(2 * u - 1, 60, 0.4)
    n = fbm(x * 16, y * 16, s + 1, 3)
    z = 0.050 * edge(c, 5, 0.5) * edge(2 * u - 1, 60, 0.45) * (0.88 + 0.24 * n) + 0.002
    k = mix(lin('#fffbf2'), lin('#f6e6bd'), step(0.35, 0.75, n))
    brown = step(0.60, 0.74, fbm(x * 9 + 3, y * 9, s + 2, 3))
    k = mix(k, lin('#d9994a'), brown * 0.75)
    k = mix(k, lin('#8a4a1c'), step(0.72, 0.84, fbm(x * 12 + 3, y * 12, s + 3, 3)) * 0.6)
    return Sheet(x, y, z, mix(k, lin('#f0b98a'), step(0.82, 1, np.abs(c)) * 0.45), 0.36)


def door(rng, r=0.19, side=1):
    """As an architect draws one: the leaf, open, and the way it swings. The hinge is at the middle, and the wall runs along x."""
    a = np.linspace(0.04, math.pi / 2, 26)
    swing = thread(np.stack([side * r * np.cos(a), r * np.sin(a)], 1), 0.0085, '#fff3cf', 0.35, 1.1)
    leaf_ = thread(np.stack([np.zeros(12), np.linspace(0, r, 12)], 1), 0.014, '#f5b51a', 0.22, 1.1)
    return [swing, leaf_]


def fried(rng, r=0.15):
    """An egg."""
    s = rng.integers(1000)
    t, a = disc(56, 90)
    out = r * (0.80 + 0.42 * round_noise(a, 6, s, 3))
    x, y = out * t * np.cos(a), out * t * np.sin(a)
    q = np.hypot(x - 0.012, y + 0.006) / (r * 0.40)
    yolk = np.sqrt(np.clip(1 - q * q, 0, 1))
    n = fbm(x * 18, y * 18, s + 1, 3)
    z = 0.024 * edge(t, 9, 0.5) * (0.75 + 0.5 * n) + 0.062 * yolk ** 0.85
    k = mix(lin('#fffdf8'), lin('#f4ecd8'), n)
    k = mix(k, lin('#c98a45'), step(0.86, 1, t + 0.12 * (n - 0.5)) * 0.7)
    on = step(1.02, 0.97, q)
    k = mix(k, mix(lin('#f79a12'), lin('#ffbe32'), fbm(x * 12, y * 12, s + 2, 2)), on)
    return Sheet(x, y, z, k, mix(0.34, 0.10, on))


# ---------- what is cut out: a moon, a star and a word ----------

def curves(path):
    """The closed lines of a drawing that is made of M, L and Q, as points. A thousand of its units are one."""
    lines = []
    for verb, rest in re.findall('([MLQ])([^MLQ]*)', path):
        q = np.array(rest.split(), float).reshape(-1, 2) / 1000
        if verb == 'M':
            lines.append([q[0]])
        elif verb == 'L':
            lines[-1].append(q[0])
        else:
            a = lines[-1][-1]
            lines[-1] += [(1 - t) ** 2 * a + 2 * t * (1 - t) * q[0] + t * t * q[1] for t in np.linspace(0, 1, 6)[1:]]
    return [np.array(line) for line in lines]


def within(x, y, lines):
    """How deep inside of these closed lines every point is; less than 0 is how far outside."""
    far, inside = np.full(np.shape(x), np.inf), np.zeros(np.shape(x), bool)
    for line in lines:
        for (ax, ay), (bx, by) in zip(line, np.roll(line, -1, 0)):
            dx, dy = bx - ax, by - ay
            if dx or dy:
                t = np.clip(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0, 1)
                far = np.minimum(far, np.hypot(x - ax - t * dx, y - ay - t * dy))
            if dy:
                inside ^= ((ay > y) != (by > y)) & (x < ax + (y - ay) * dx / dy)
    return np.where(inside, far, -far)


def cut(deep, reach, tall, soft, paint, fine=0.0034):
    """A piece as thick as `tall` and round at its edge for `soft`. `deep` says how deep inside of it a point is, `reach` how far it goes to all four sides. The sheet dives away where the piece ends."""
    x, y = np.meshgrid(*(np.linspace(-r, r, int(2 * r / fine)) for r in reach), indexing='ij')
    d = deep(x, y)
    c, up, rough = paint(x, y, d)
    z = (tall + up) * edge(1 - np.clip(d / soft, 0, 1), 2.4, 0.5) + 0.002
    return Sheet(x, y, np.where(d > 0, z, np.maximum(d * 9, -0.07)), c, rough)


def moon(rng, big=0.55, small=0.462, up=0.172):
    """A crescent of saffron cheese off the grill, its horns up, as it stands on a dome. A line is scored all along its edge."""
    s = rng.integers(1000)

    def paint(x, y, d):
        n = fbm(x * 13, y * 13, s, 4)
        k = mix(lin('#ffcf45'), lin('#f0a21d'), step(0.30, 0.74, n))
        k = mix(k, lin('#b8651a'), np.clip(step(0.58, 0.76, fbm(x * 8 + 3, y * 8, s + 2, 3)) * 0.45 + step(0.030, 0.0, d) * 0.55, 0, 1))
        line = step(0.0075, 0.0030, np.abs(d - 0.040))
        return mix(k, lin('#7d3d10'), line * 0.85), 0.006 * (n - 0.5) - 0.012 * line, mix(0.30, 0.55, line)
    return cut(lambda x, y: np.minimum(big - np.hypot(x, y), np.hypot(x, y - up) - small), (big + 0.02, big + 0.02), 0.046, 0.030, paint)


def five(rng, r=0.142):
    """A star with five points: a slice of carambola, which grows like that."""
    s = rng.integers(1000)
    a = TAU / 4 + TAU * np.arange(10) / 10
    q = np.where(np.arange(10) % 2, 0.47, 1.0) * (r - 0.014)
    line = [np.stack([q * np.cos(a), q * np.sin(a)], 1)]

    def paint(x, y, d):
        n, v = fbm(x * 22, y * 22, s, 3), np.arctan2(y, x) - TAU / 4
        k = mix(lin('#ffe25a'), lin('#f6bd22'), step(0.25, 0.8, n))
        # the walls between its five chambers are paler, and in every one lies a seed
        k = mix(k, lin('#fff3b0'), step(0.10, 0.0, np.abs(np.sin(v * 5 / 2))) * step(0.012, 0.03, np.hypot(x, y)) * step(0.0, 0.02, d) * 0.75)
        k = mix(k, lin('#a8761a'), step(0.013, 0.003, d) * 0.8)
        for i in range(5):
            b = TAU / 4 + TAU * (i + 0.5) / 5
            u, w = x * math.cos(b) + y * math.sin(b) - 0.030, -x * math.sin(b) + y * math.cos(b)
            k = mix(k, lin('#6b3d16'), step(1, 0.6, np.hypot(u / 0.013, w / 0.0062)))
        return k, 0.003 * (n - 0.5), 0.16
    return cut(lambda x, y: within(x, y, line) + 0.014, (r + 0.01, r + 0.01), 0.036, 0.018, paint, 0.0026)


def written(rng, path, wide, bold=0.0):
    """A word in thick cream, squeezed out of a bag."""
    s = rng.integers(1000)
    lines = [line * wide for line in curves(path)]
    reach = np.abs(np.concatenate(lines)).max(0) + bold + 0.012

    def paint(x, y, d):
        n = fbm(x * 18, y * 18, s, 3)
        return mix(mix(lin('#fffefa'), lin('#f6ecd4'), n), lin('#e4d3a8'), step(0.007, 0.0, d) * 0.7), 0.005 * (n - 0.5), 0.34
    return cut(lambda x, y: within(x, y, lines) + bold, reach, 0.040, 0.017, paint, 0.0026)


def date(rng, long=0.20):
    """Halved, with a pistachio where the stone was."""
    s = rng.integers(1000)
    t, a = disc(34, 60)
    out = 1 + 0.05 * round_noise(a, 7, s)
    x, y = long * 0.245 * out * t * np.cos(a), long * 0.5 * out * t * np.sin(a)
    hole = step(1.05, 0.70, np.hypot(x / (long * 0.105), y / (long * 0.32)))
    n = fbm(x * 40, y * 16, s + 1, 3)
    z = 0.058 * edge(t, 4, 0.5) - 0.030 * hole + 0.006 * (n - 0.5)
    k = mix(lin('#5c2810'), lin('#a15c22'), n)
    k = mix(k, lin('#cf9650'), step(0.45, 0.9, hole) * 0.6)
    k = mix(k, lin('#2f120a'), step(0.80, 0.95, t))
    nut = grain(rng, long * 0.42, long * 0.19, ('#b6cf57', '#7f9a34'), 0.5)
    nut.p[..., 0], nut.p[..., 1] = -nut.p[..., 1].copy(), nut.p[..., 0].copy()
    nut.p[..., 2] += 0.026
    return [Sheet(x, y, z, k, 0.2), nut]


def mint(rng, long=0.24):
    return leaf(rng, long, long * 0.58, 0.44, ('#3d9a3e', '#a9dc93', '#237031'), puff=0.028, veins=9, curl=0.3, rough=0.5, grain=0.006)


# ---------- out of the sea ----------

def tentacle(rng, points, wide, tip=0.16, side=1):
    """An arm of an octopus, twisted so that one sees its suckers along one side."""
    s = rng.integers(1000)
    p = np.asarray(points, float)
    d = np.gradient(p, axis=0)
    n = np.stack([-d[:, 1], d[:, 0]], 1) / np.maximum(np.hypot(*d.T), 1e-6)[:, None] * side
    u, c = np.linspace(0, 1, len(p)), np.linspace(-1, 1, 25)
    w = wide * (1 - (1 - tip) * u ** 0.85)
    go = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
    beat = np.r_[0, np.cumsum(np.diff(go) / (0.86 * (w[1:] + w[:-1]) / 2))]
    x, y = (p[:, i, None] + n[:, i, None] * c * w[:, None] for i in (0, 1))
    z = w[:, None] * 1.25 * np.sqrt(np.clip(1 - c * c, 0, 1)) + 0.002
    noise = fbm(x * 22, y * 22, s, 3)
    k = mix(lin('#8f2a49'), lin('#c65a6c'), step(0.3, 0.75, noise))
    k = mix(k, lin('#5e1734'), step(0.62, 0.75, fbm(x * 40, y * 40, s + 1, 2)) * 0.6)
    belly = step(0.02, 0.30, c)[None] * np.ones_like(x)
    k = mix(k, lin('#f3c9bd'), belly * 0.9)
    for row, off in ((0.36, 0.0), (0.74, 0.5)):
        q = np.hypot((((beat[:, None] + off) % 1) - 0.5) * 0.86 / 0.30, (c[None] - row) / 0.19)
        cup = step(1.0, 0.75, q)
        k = mix(k, lin('#fff1e6'), cup)
        k = mix(k, lin('#b3566a'), step(0.55, 0.30, q) * 0.85)
        z = z + w[:, None] * (0.22 * cup - 0.20 * step(0.55, 0.25, q))
    return Sheet(x, y, z, k, 0.22)


def mantle(rng, r=0.17):
    """The rest of the octopus, from above: where the arms meet, and the round bag behind the eyes."""
    s = rng.integers(1000)
    t, a = disc(60, 100)
    out = r * (1 + 0.62 * np.clip(np.sin(a), 0, 1) ** 1.6 + 0.05 * (round_noise(a, 6, s) - 0.5))
    x, y = out * t * np.cos(a) * (1 - 0.10 * np.clip(np.sin(a), 0, 1)), out * t * np.sin(a)
    bag = np.sqrt(np.clip(1 - np.hypot(x / (r * 0.88), (y - 0.62 * r) / (r * 0.98)) ** 2, 0, 1))
    n = fbm(x * 18, y * 18, s + 1, 3)
    z = 0.052 * edge(t, 3, 0.5) + r * 0.78 * bag + 0.006 * (n - 0.5)
    k = mix(lin('#9a2f4d'), lin('#d0657a'), step(0.25, 0.8, n))
    k = mix(k, lin('#5e1734'), spots(x, y, [(rng.uniform(-0.8, 0.8) * r, rng.uniform(-0.2, 1.4) * r, rng.uniform(0.006, 0.016)) for _ in range(26)], s + 2, 0.5, 0.5) * 0.7)
    out_ = [Sheet(x, y, z, k, 0.2)]
    # its eyes: a pearl of mozzarella and a bit of olive each, with a crumb of the cheese for the light in them
    for e in (-1, 1):
        q, b = disc(16, 28)
        for size, up, dx, dy, color, rough in ((0.051, 0.122, 0, 0, '#fff8ec', 0.2), (0.033, 0.152, -0.006 * e, -0.004, '#17100f', 0.08), (0.0115, 0.182, 0.009, 0.011, '#ffffff', 0.2)):
            ex, ey = size * q * np.cos(b) + e * r * 0.46 + dx, size * q * np.sin(b) - r * 0.14 + dy
            out_.append(Sheet(ex, ey, up + size * 0.80 * np.sqrt(np.clip(1 - q * q, 0, 1)), lin(color), rough))
    a = np.linspace(-1.05, 1.05, 24)
    mouth = thread(np.stack([0.036 * np.sin(a), -r * 0.42 - 0.030 * np.cos(a)], 1), 0.0070, '#3c0d1d', 0.3, 1.0)
    mouth.p[..., 2] += 0.078
    return [*out_, mouth]


def shrimp(rng, r=0.092):
    """Curled up, with its tail still on."""
    s = rng.integers(1000)
    u, c = strip(80, 21)
    a = 0.35 + u * 4.25
    far = r * (1 - 0.12 * u)
    w = r * 0.50 * (0.30 + 0.70 * step(0.0, 0.14, u)) * (1 - 0.66 * u ** 1.25)
    x, y = (far + c * w) * np.cos(a), (far + c * w) * np.sin(a)
    joint = np.abs(((u * 6.2) % 1) - 0.5) * 2
    z = w * 1.25 * np.sqrt(np.clip(1 - c * c, 0, 1)) * (1 - 0.16 * step(0.75, 1, joint)) + 0.003
    n = fbm(x * 30, y * 30, s, 3)
    k = mix(lin('#fbd9c4'), lin('#f7b594'), n)
    k = mix(k, lin('#ea6a3f'), step(0.35, 0.95, joint) * (0.45 + 0.5 * step(-0.4, 0.7, c)))
    k = mix(k, lin('#d8482b'), step(0.80, 1.0, u) * 0.8)
    out = [Sheet(x, y, z, k, 0.2)]
    end, way = 0.35 + 4.25, 0.35 + 4.25 + math.pi / 2
    for i in (-1, 0, 1):
        q, d = strip(16, 9)
        long, b = r * 0.72, way + i * 0.42
        half = 0.19 * r * np.sin(np.pi * np.clip(q * 0.82 + 0.10, 0, 1)) ** 0.7
        fx, fy = q * long, d * half
        px, py = r * 0.88 * math.cos(end), r * 0.88 * math.sin(end)
        out.append(Sheet(px + fx * math.cos(b) - fy * math.sin(b), py + fx * math.sin(b) + fy * math.cos(b), 0.012 + 0.03 * q + 0.008 * (1 - d * d), mix(lin('#e2573a'), lin('#a82417'), step(0.4, 1, q)), 0.3))
    return out


def mussel(rng, long=0.25):
    """In its half of the shell."""
    s = rng.integers(1000)
    t, a = disc(48, 80)
    fat = 0.68 + 0.32 * np.sin(a)
    x, y = long * 0.29 * t * np.cos(a) * fat, long * 0.5 * t * np.sin(a)
    n = fbm(x * 26, y * 26, s, 3)
    z = 0.020 + 0.050 * step(0.55, 0.93, t) * step(1.0, 0.95, t)
    k = mix(lin('#dfe6ea'), lin('#8b98b4'), step(0.35, 0.85, t + 0.3 * (n - 0.5)))
    k = mix(k, lin('#6f6a92'), step(0.72, 0.88, t) * 0.7)
    k = mix(k, lin('#10131c'), step(0.88, 0.94, t))
    # what one eats
    d = np.hypot(x / (long * 0.165), (y - 0.02 * long) / (long * 0.33)) + 0.16 * (round_noise(a, 9, s + 1) - 0.5)
    meat = step(1.0, 0.86, d)
    k = mix(k, mix(lin('#f3a043'), lin('#d9702a'), n), meat)
    k = mix(k, lin('#6b2f16'), step(0.16, 0.05, np.abs(d - 0.90)) * 0.85)
    k = mix(k, lin('#ffc877'), step(0.45, 0.15, d) * 0.5)
    z = z + 0.045 * np.sqrt(np.clip(1 - d * d, 0, 1)) * (0.8 + 0.4 * n)
    return Sheet(x, y, z, k, mix(0.16, 0.24, meat))


def lemon(rng, r=0.105):
    s = rng.integers(1000)
    t, a = disc(34, 108)
    x, y = r * t * np.cos(a), r * t * np.sin(a)
    n = 9
    wall = step(0.20, 0.05, np.abs(np.sin(a * n / 2 + s))) * step(0.05, 0.16, t)
    juice = 0.5 * value(a * 24, t * 5, s) + 0.5 * fbm(x * 40, y * 40, s + 1, 2)
    k = mix(lin('#f3c81e'), lin('#ffe979'), juice)
    k = mix(k, lin('#fff7cf'), np.maximum(wall * 0.9, step(0.09, 0.04, t)))
    k = mix(k, lin('#fffbe6'), step(0.80, 0.84, t))
    k = mix(k, lin('#f0b50f'), step(0.90, 0.94, t))
    z = 0.030 * edge(t, 16, 0.5) + 0.004 * wall - 0.004 * juice * step(0.8, 0.7, t)
    return Sheet(x, y, z, k, mix(0.14, 0.4, step(0.80, 0.84, t)))
