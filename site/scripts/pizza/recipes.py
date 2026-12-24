"""
The pizzas of the menu stand, one function to each: a base, and what lies on it. They repeat the paintings in public/art/,
so that a pizza looks the same from the road and from the counter. A recipe returns a list of sheets (shapes.py) that lie
where they are to lie.
"""
import math
import numpy as np
import shapes as s
from shapes import Sheet, TAU, fbm, lin, mix, spots, step, value

# the board things are laid on: how fine, and how far out it goes
FINE, WIDE = 640, 1.08


class Board:
    """How high everything is by now, so that the next thing lies on top."""

    def __init__(self, seed):
        self.rng = np.random.default_rng(seed)
        self.high = np.zeros((FINE, FINE))
        self.sheets = []
        self.soft = None

    def cell(self, x, y):
        return (np.clip(((v / WIDE + 1) / 2 * (FINE - 1)).round().astype(int), 0, FINE - 1) for v in (x, y))

    def add(self, sheet):
        """Remembers a sheet and how high it is. Between its points it is filled in, or it would be a sieve."""
        self.sheets.append(sheet)
        p = sheet.p
        size = np.abs(np.diff(p[..., :2], axis=0)).max(initial=0), np.abs(np.diff(p[..., :2], axis=1)).max(initial=0)
        n = [int(min(6, max(1, math.ceil(d / (2 * WIDE / FINE) * 1.3)))) for d in size]
        for i in range(n[0]):
            for j in range(n[1]):
                u, v = i / n[0], j / n[1]
                q = (p[:-1, :-1] * (1 - u) + p[1:, :-1] * u) * (1 - v) + (p[:-1, 1:] * (1 - u) + p[1:, 1:] * u) * v
                a, b = self.cell(q[..., 0], q[..., 1])
                np.maximum.at(self.high, (b, a), q[..., 2])
        self.soft = None

    def under(self, x, y):
        if self.soft is None:
            h = self.high
            for _ in range(3):
                for axis in (0, 1):
                    h = sum(np.roll(h, k, axis) for k in range(-3, 4)) / 7
            self.soft = h
        a, b = self.cell(x, y)
        return self.soft[b, a]

    def lay(self, what, x, y, turn=None, size=1.0, limp=0.5, sink=0.006, tip=0.0):
        """Puts a sheet, or several that belong together, down in one place. What is limp follows what is under it, what is stiff rests on it."""
        many = what if isinstance(what, list) else [what]
        turn = self.rng.uniform(0, TAU) if turn is None else turn
        c, d = math.cos(turn) * size, math.sin(turn) * size
        for w in many:
            px, py = w.p[..., 0].copy(), w.p[..., 1].copy()
            w.p[..., 0], w.p[..., 1] = x + px * c - py * d, y + px * d + py * c
            w.p[..., 2] = w.p[..., 2] * size + tip * py * size
        at = np.concatenate([w.p[..., :2].reshape(-1, 2) for w in many])
        low = self.under(at[:, 0], at[:, 1])
        one = np.c_[at - at.mean(0), np.ones(len(at))]
        flat = np.linalg.lstsq(one, low, rcond=None)[0]
        begin = 0
        for w in many:
            n = w.p[..., 0].size
            shape = w.p.shape[:2]
            w.p[..., 2] += mix((one[begin:begin + n] @ flat).reshape(shape), low[begin:begin + n].reshape(shape), limp) - sink
            begin += n
            self.add(w)
        return self

    def ring(self, make, n, r, turn=0.0, wobble=0.03, facing=0.0, **how):
        """One after another round the middle, each turned with its place."""
        for i in range(n):
            a = turn + TAU * i / n + self.rng.normal(0, wobble)
            q = r + self.rng.normal(0, wobble * 0.7)
            self.lay(make(self.rng), q * math.cos(a), q * math.sin(a), a - math.pi / 2 + facing + self.rng.normal(0, 0.12), **how)

    def strew(self, make, n, inner=0.0, outer=0.74, apart=0.0, turn=None, **how):
        """Anywhere, but not on top of one another."""
        put = []
        for _ in range(n * 40):
            if len(put) == n:
                break
            a, q = self.rng.uniform(0, TAU), math.sqrt(self.rng.uniform(inner ** 2, outer ** 2))
            x, y = q * math.cos(a), q * math.sin(a)
            if all(math.hypot(x - u, y - v) > apart for u, v in put):
                put.append((x, y))
                self.lay(make(self.rng), x, y, turn, **how)
        return put


GOLD = ('#f3cf8c', '#dd9a49', '#b5672a')
CREAM, TOAST = '#f8e8bd', '#d58a35'


def base(b, sauce='#b3260f', cheese=(CREAM, '#f2cf86'), cover=0.62, toast=0.5, herb=0.0, oil=0.5, swirl=None, thick=0.03):
    """Dough with a puffed, blistered rim; sauce; and melted cheese over `cover` of it, browned in places."""
    seed = int(b.rng.integers(1000))
    t, a = np.meshgrid(np.r_[np.linspace(0, 0.78, 250), np.linspace(0.783, 1, 130)], np.linspace(0, TAU, 1301), indexing='ij')
    edge = 1 + 0.016 * (s.round_noise(a, 7, seed) - 0.5) * 2 + 0.008 * (s.round_noise(a, 23, seed + 3) - 0.5) * 2
    r = t * mix(1, edge, step(0.7, 1, t))
    x, y = r * np.cos(a), r * np.sin(a)

    # where the rim begins is not a line drawn with compasses
    inner = 0.785 + 0.04 * (s.round_noise(a, 8, seed + 1) - 0.5) * 2 + 0.022 * (s.round_noise(a, 27, seed + 2) - 0.5) * 2
    k = np.clip((t - inner) / (1 - inner), 0, 1)
    puff = 0.68 + 0.7 * s.round_noise(a, 10, seed + 4) + 0.12 * (s.round_noise(a, 33, seed + 5) - 0.5)
    rim = np.sin(np.pi * k ** 0.82) ** 0.6
    lumps = fbm(x * 7, y * 7, seed + 6, 4) - 0.5
    z = 0.075 + rim * (0.1 * puff + 0.06 * lumps)
    # blisters, blown up by the heat: a few large ones, and many that are small
    g = b.rng
    many = [(q * math.cos(v), q * math.sin(v), r) for v, q, r in (
        [(TAU * (i + g.uniform(-0.4, 0.4)) / 15, g.uniform(0.89, 0.93), g.uniform(0.045, 0.095)) for i in range(15)]
        + [(g.uniform(0, TAU), g.uniform(0.85, 0.985), g.uniform(0.012, 0.04)) for _ in range(80)])]
    blown, crown, ragged = np.zeros_like(x), np.zeros_like(x), fbm(x * 15, y * 15, seed + 25, 3)
    for cx, cy, size in many:
        near = (np.abs(x - cx) < size) & (np.abs(y - cy) < size)
        # no two alike, and none of them round: they run out into the crust
        d = np.hypot(x[near] - cx, y[near] - cy) / size * (0.72 + 0.62 * ragged[near])
        ball = np.clip(1 - d * d, 0, 1) ** 1.35
        blown[near] = np.maximum(blown[near], size * 0.62 * ball)
        crown[near] = np.maximum(crown[near], ball * step(0.02, 0.07, size))
    z = z + blown * step(0.05, 0.3, k)
    z = mix(z, 0.03, step(0.97, 1, t))

    heat = np.clip(0.12 + 0.75 * np.clip((z - 0.1) / 0.12, 0, 1) + 1.1 * (fbm(x * 4.5, y * 4.5, seed + 7, 4) - 0.5) + 0.22 * crown, 0, 1)
    dough = mix(mix(lin(GOLD[0]), lin(GOLD[1]), step(0.05, 0.5, heat)), lin(GOLD[2]), step(0.45, 0.85, heat))
    dough = mix(dough, lin('#7a3b16'), step(0.72, 1, heat + 0.3 * (fbm(x * 14, y * 14, seed + 8, 3) - 0.5)) * 0.75)
    # like a leopard: dark spots, in packs
    packs = lambda cx, cy: float(value(np.array(cx * 3.1 + 7), np.array(cy * 3.1 + 7), seed + 12))
    dark = [(cx, cy, size * g.uniform(0.35, 0.8)) for cx, cy, size in many if g.random() < 0.35 + 0.5 * packs(cx, cy)]
    for _ in range(330):
        v, q = g.uniform(0, TAU), g.uniform(0.82, 0.985)
        cx, cy = q * math.cos(v), q * math.sin(v)
        if packs(cx, cy) > g.uniform(0.35, 0.8):
            dark.append((cx, cy, g.uniform(0.005, 0.021)))
    burnt = spots(x, y, dark, seed + 9, 0.7, 0.6)
    dough = mix(dough, lin('#45200f'), burnt * 0.85)
    dough = mix(dough, lin('#190e0a'), step(0.7, 1, burnt) * step(0.42, 0.66, fbm(x * 11, y * 11, seed + 10, 3)) * 0.85)
    # flour that stuck to it, and the paler side that faces outward
    dough = mix(dough, lin('#fbf0dc'), step(0.6, 0.8, fbm(x * 40, y * 40, seed + 11, 3)) * step(0.5, 0.65, fbm(x * 4, y * 4, seed + 12, 2)) * 0.3)
    dough = mix(dough, lin('#eecb8f'), step(0.955, 1, t) * 0.6)

    # the middle: sauce to the foot of the rim, and cheese
    pulp = fbm(x * 24, y * 24, seed + 13, 4)
    pools = step(0.45, 0.7, fbm(x * 5 + 2, y * 5, seed + 23, 3))
    red = mix(lin(sauce) * 0.6, lin(sauce) * 1.45, 0.65 * pulp + 0.35 * fbm(x * 3.4, y * 3.4, seed + 24, 3))
    red = mix(red, lin(sauce) * np.array([1.35, 1.7, 0.8]), pools * 0.35 * oil * 2)
    red = mix(red, lin('#2f5a1e'), step(0.71, 0.76, value(x * 60, y * 60, seed + 14)) * herb)
    # the ladle went round and round
    ladle = np.sin(r * 36 - a + 2.4 * (fbm(x * 3, y * 3, seed + 26, 2) - 0.5) * 2)
    red = red * (1 + 0.17 * ladle * (1 - pools))[..., None]
    mid = 0.075 + 0.012 * (pulp - 0.5) + 0.006 * ladle
    rough = mix(mix(0.36, 0.52, pulp), 0.14, pools * oil)
    top = red
    if cover:
        n = 0.62 * fbm(x * 4.2, y * 4.2, seed + 15, 3) + 0.38 * fbm(x * 13, y * 13, seed + 16, 3)
        line = 0.5 + 0.34 * (0.5 - cover) * 2
        on = step(line - 0.035, line + 0.035, n - 0.35 * step(0.05, -0.02, inner - t + 0.05))
        body = step(line - 0.03, line + 0.16, n)
        bumps = fbm(x * 9, y * 9, seed + 17, 4)
        curd = mix(lin(cheese[0]), lin(cheese[1]), step(0.3, 0.75, fbm(x * 6, y * 6, seed + 18, 4)))
        blister = 0.7 * fbm(x * 7.5, y * 7.5, seed + 19, 4) + 0.3 * bumps
        brown = step(0.52, 0.72, blister) * toast
        curd = mix(curd, lin(TOAST), np.clip(brown * 1.25, 0, 1))
        curd = mix(curd, lin('#8a4516'), step(0.63, 0.78, 0.8 * blister + 0.2 * fbm(x * 30, y * 30, seed + 20, 2)) * toast)
        fat = step(0.5, 0.66, fbm(x * 8 + 3, y * 8, seed + 21, 3)) * oil
        curd = mix(curd, curd * np.array([1.0, 0.82, 0.5]), fat * 0.6)
        # thin at its edge, so that the sauce shines through
        top = mix(red, curd, on * (0.72 + 0.28 * body))
        mid = mid + on * (thick * (0.35 + 0.65 * body) + 0.028 * (bumps - 0.5) * body)
        rough = mix(rough, 0.42 - 0.2 * fat, on)
    if swirl is not None:
        top, mid, rough = swirl(x, y, t, a, top, mid, rough, seed)
    into = step(0.0, 0.14, k + 0.03 * (fbm(x * 30, y * 30, seed + 22, 2) - 0.5))
    color = mix(top, dough, into)
    # the sauce has boiled up against the rim
    color = mix(color, lin(sauce) * 0.45, step(0.1, 0.0, np.abs(k - 0.05)) * 0.35 * (0.4 + pulp) if cover < 0.95 else 0 * x)
    b.add(Sheet(x, y, mix(mid, z, step(0, 0.1, k)), color, mix(rough, 0.62, into)))
    return b


def drops(b, n, color='#d9a01f', small=0.005, large=0.013, rough=0.06):
    for _ in range(n // 2):
        a, q = b.rng.uniform(0, TAU), 0.76 * math.sqrt(b.rng.random())
        r = b.rng.uniform(small, large)
        t, c = s.disc(7, 16)
        b.lay(Sheet(r * t * np.cos(c), r * t * np.sin(c), r * 0.32 * np.sqrt(np.clip(1 - t * t, 0, 1)), lin(color), rough), q * math.cos(a), q * math.sin(a), limp=1, sink=0.001)


def melted(rng, r=0.2):
    """A slice of mozzarella that has run."""
    k = rng.integers(1000)
    t, a = s.disc(44, 90)
    out = r * (0.72 + 0.5 * s.round_noise(a, 6, k, 3))
    x, y = out * t * np.cos(a), out * t * np.sin(a)
    n = fbm(x * 13, y * 13, k + 1, 4)
    z = 0.042 * s.edge(t, 3.2, 0.62) * (0.7 + 0.6 * n) + 0.002
    c = mix(lin('#fffaf0'), lin('#f7e3b2'), step(0.25, 0.8, 0.6 * t + 0.5 * n))
    brown = spots(x, y, [(rng.normal(0, r * 0.4), rng.normal(0, r * 0.4), rng.uniform(0.02, 0.05)) for _ in range(6)], k + 2, 0.8, 0.8)
    c = mix(c, lin('#d08a3a'), brown * 0.75)
    c = mix(c, lin('#7b4219'), step(0.8, 1, brown) * step(0.45, 0.65, fbm(x * 40, y * 40, k + 3, 2)) * 0.8)
    c = mix(c, lin('#e8925a'), step(0.86, 1, t) * 0.55)
    return Sheet(x, y, z, c, 0.3)


def house():
    b = base(Board(11), sauce='#b92a10', cover=0.2, toast=0.35, herb=0.25)
    b.ring(lambda g: melted(g, g.uniform(0.17, 0.215)), 5, 0.5, 0.3, 0.05, limp=0.9)
    b.lay(melted(b.rng, 0.2), 0.02, 0.0, limp=0.9)
    b.ring(lambda g: s.basil(g, g.uniform(0.3, 0.38)), 5, 0.33, 0.95, 0.06, limp=0.6)
    b.lay(s.basil(b.rng, 0.26), 0.03, 0.06, 0.8, limp=0.6, tip=0.12)
    drops(b, 46)
    return b.sheets


def fresh():
    b = base(Board(23), sauce='#b52c10', cheese=('#fdeebb', '#f6cf7c'), cover=0.56, toast=0.8)
    b.strew(lambda g: s.arugula(g, g.uniform(0.32, 0.46)), 19, 0.08, 0.72, 0.15, limp=0.6)
    b.ring(lambda g: s.avocado(g, 0.2), 4, 0.44, 0.6, 0.05, limp=0.15, size=1.05)
    b.ring(lambda g: s.tomato(g, g.uniform(0.085, 0.1), g.random() < 0.8), 8, 0.6, 0.15, 0.06, limp=0)
    for a, q in ((0.5, 0.17), (2.6, 0.2), (4.6, 0.16)):
        b.lay(s.tomato(b.rng, 0.095), q * math.cos(a), q * math.sin(a), limp=0)
    b.strew(lambda g: s.arugula(g, g.uniform(0.3, 0.42)), 13, 0.0, 0.7, 0.2, limp=0.45, tip=0.08)
    b.strew(lambda g: s.shaving(g, g.uniform(0.045, 0.078)), 15, 0.05, 0.7, 0.18, limp=0.3)
    b.strew(lambda g: s.grain(g, 0.026, 0.016, ('#f6e8c4', '#e2c58c')), 120, 0, 0.76, 0.02, limp=0.5, sink=0.002)
    drops(b, 18)
    return b.sheets


def vault():
    """jpass: the dial of a safe. Twelve olives for its marks."""
    b = base(Board(37), sauce='#e9cf8e', cheese=('#fdeec0', '#f7d489'), cover=0.8, toast=1.0)
    b.ring(lambda g: s.mushroom(g, g.uniform(0.15, 0.165)), 10, 0.46, 0.0, 0.03, limp=0.35, size=1.02)
    b.ring(lambda g: whole_olive(g), 12, 0.71, 0.0, 0.012, limp=0, sink=0.012)
    b.lay(s.burrata(b.rng, 0.27), 0, 0, 0.4, limp=0, sink=0.02)
    b.strew(lambda g: s.grain(g, 0.02, 0.016, ('#2c211a', '#4b382a'), 0.7), 60, 0.28, 0.76, 0.03, limp=0.6, sink=0.002)
    drops(b, 26)
    return b.sheets


def whole_olive(rng, r=0.066):
    """With the stone taken out: the hole looks up."""
    k = rng.integers(1000)
    t, a = s.disc(26, 44)
    out = r * (1 + 0.05 * np.cos(2 * a + k))
    x, y = out * t * np.cos(a), out * t * np.sin(a)
    z = 0.098 * np.sqrt(np.clip(1 - t ** 2.3, 0, 1)) - 0.075 * step(0.36, 0.24, t)
    c = mix(lin('#17120f'), lin('#2b1f22'), fbm(x * 30, y * 30, k, 3))
    return Sheet(x, y, z, mix(c, lin('#5b3f3a'), step(0.46, 0.34, t) * step(0.2, 0.3, t) * 0.8), 0.2)


def honey(b):
    """Off a spoon that went to and fro over it."""
    n, k = 900, int(b.rng.integers(1000))
    u = np.linspace(0, 1, n)
    way = u * TAU * 4 + 0.6
    p = np.stack([0.64 * np.sin(way) + 0.16 * (value(u * 19, u * 0, k) - 0.5), 1.2 * (u - 0.5) + 0.2 * np.sin(2 * way + 0.5) + 0.16 * (value(u * 21, u * 0 + 3, k) - 0.5)], 1)
    c, d = math.cos(0.7), math.sin(0.7)
    p = p @ np.array([[c, d], [-d, c]])
    wide = 0.0075 * (0.5 + 1.2 * value(u * 60, u * 0 + 5, k) ** 2)
    on = np.hypot(*p.T) < 0.75
    cuts = np.flatnonzero(np.diff(np.r_[0, on.astype(int), 0]))
    for i, j in zip(cuts[::2], cuts[1::2]):
        if j - i > 6:
            b.lay(s.thread(p[i:j], wide[i:j], '#e39a17', 0.05), 0, 0, 0, limp=1, sink=0.0)


def forest():
    """Lefiria: ham, figs, blue cheese and honey on white."""
    b = base(Board(41), sauce='#efd9a2', cheese=('#fdf1cd', '#f8dc9a'), cover=0.72, toast=0.85)
    for a, q, turn in ((0.2, 0.42, 0.3), (1.35, 0.45, -0.5), (2.5, 0.42, 0.5), (3.6, 0.46, 0.0), (4.7, 0.42, 0.7), (5.6, 0.38, -0.3)):
        b.lay(s.ham(b.rng, b.rng.uniform(0.56, 0.72), b.rng.uniform(0.24, 0.32)), q * math.cos(a), q * math.sin(a), a + turn, limp=0.75)
    b.strew(lambda g: s.arugula(g, g.uniform(0.3, 0.42)), 9, 0.1, 0.68, 0.26, limp=0.5, tip=0.05)
    for a, q, size in ((0.75, 0.46, 1.1), (2.0, 0.5, 1.0), (3.1, 0.4, 1.12), (4.25, 0.5, 1.0), (5.4, 0.47, 1.08), (0.2, 0.06, 1.05)):
        b.lay(s.fig(b.rng, 0.125), q * math.cos(a), q * math.sin(a), limp=0, size=size, sink=0.01)
    b.strew(lambda g: s.lump(g, g.uniform(0.026, 0.055), ('#fbf6e6', '#e9e4cd', '#5f7f8c'), 0.6, 0.75, 0.6, 0.85), 26, 0.05, 0.72, 0.09, limp=0)
    b.strew(lambda g: s.arugula(g, g.uniform(0.24, 0.34)), 5, 0.1, 0.62, 0.4, limp=0.4, tip=0.12)
    honey(b)
    return b.sheets


def signal():
    """Mobile Jarvis: rings and rays, like something that is listening."""
    b = base(Board(53), sauce='#b4290f', cheese=('#fbdc8c', '#f0b04c'), cover=0.86, toast=0.65, oil=0.9)
    b.ring(lambda g: s.pepperoni(g, g.uniform(0.118, 0.13)), 11, 0.61, 0.0, 0.02, limp=0.1)
    b.ring(lambda g: s.pepper(g, g.uniform(0.27, 0.33)), 9, 0.36, 0.2, 0.03, facing=math.pi / 2, limp=0.4)
    b.ring(lambda g: s.olive(g, 0.056), 7, 0.185, 0.4, 0.03, limp=0.1)
    b.lay(s.pepperoni(b.rng, 0.1), 0, 0, limp=0.1)
    b.strew(lambda g: s.olive(g, 0.05), 5, 0.42, 0.5, 0.3, limp=0.1)
    b.strew(lambda g: s.grain(g, 0.03, 0.013, ('#5d7a34', '#3f5a22'), 0.8), 90, 0, 0.75, 0.03, limp=0.7, sink=0.002)
    drops(b, 26, '#d9801a')
    return b.sheets


def swirl_of(first, second):
    def paint(x, y, t, a, top, mid, rough, seed):
        r = np.hypot(x, y)
        w = fbm(x * 4, y * 4, seed + 40, 3) - 0.5
        k = step(-0.42, 0.12, np.sin(a * 2 + r * 10.5 + w * 3.2))
        n, fine = fbm(x * 30, y * 30, seed + 41, 4), fbm(x * 90, y * 90, seed + 42, 3)
        green = mix(lin(first) * 0.55, lin(first) * 1.7, 0.55 * n + 0.45 * fine)
        # chopped leaves, and the oil they stand in
        green = mix(green, lin('#1f3d0c'), step(0.6, 0.68, fine) * 0.75)
        pale = mix(lin(second), lin(second) * np.array([0.92, 0.84, 0.66]), n)
        c = mix(pale, green, k)
        c = mix(c, lin('#3d6a1c'), step(0.69, 0.73, fine) * (1 - k) * 0.7)
        shine = step(0.5, 0.65, fbm(x * 9, y * 9, seed + 43, 2)) * k
        return c, 0.08 + 0.034 * k * (0.45 + n) + 0.012 * (fine - 0.5), mix(mix(0.5, 0.36, k), 0.12, shine)
    return paint


def mountain():
    """Tourricon: what grows on a mountain meadow, on a path that winds up."""
    b = base(Board(67), sauce='#e4dcae', cover=0, swirl=swirl_of('#5a8a26', '#f6ecc2'))
    b.strew(lambda g: s.lump(g, g.uniform(0.045, 0.1), ('#fffdf5', '#f2ead4'), 0.55, 0.62, 0.7), 20, 0.05, 0.7, 0.13, limp=0)
    b.ring(lambda g: s.dried_tomato(g, g.uniform(0.12, 0.14)), 5, 0.5, 0.35, 0.05, limp=0.2, facing=0.6)
    b.lay(s.dried_tomato(b.rng, 0.12), 0.08, -0.1, limp=0.2)
    b.ring(lambda g: s.rosemary(g, g.uniform(0.34, 0.4)), 3, 0.42, 1.2, 0.06, limp=0.2, facing=1.2)
    b.ring(lambda g: s.sage(g, g.uniform(0.24, 0.3)), 5, 0.56, 0.95, 0.08, limp=0.5, facing=0.5)
    b.ring(lambda g: s.basil(g, g.uniform(0.2, 0.27)), 4, 0.24, 0.1, 0.1, limp=0.5, facing=0.4)
    b.ring(lambda g: s.lavender(g, 0.27), 4, 0.6, 0.0, 0.08, limp=0.3, facing=1.1)
    b.strew(lambda g: s.blossom(g, g.uniform(0.045, 0.06)), 11, 0.1, 0.7, 0.2, limp=0.2)
    b.strew(lambda g: s.grain(g, 0.062, 0.028, ('#f4dfae', '#d9a75c')), 46, 0, 0.74, 0.06, limp=0.4, sink=0.003)
    drops(b, 30, '#c9b53a')
    return b.sheets


ALL = {'house': house, 'fit-fresh': fresh, 'jpass': vault, 'lefiria': forest, 'mobile-jarvis': signal, 'tourricon': mountain}
