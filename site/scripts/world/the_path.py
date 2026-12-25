"""
The Path: the road from the app's own icon. It winds from the front up to a tiled arch, with a lantern at each of the five
stages, and a crescent comes up over the lantern whose lesson is learnt. A snow leopard cub in an orange scarf goes along it.
Over the land the day passes on a wire, as it does in the app: the sun until dusk, with a ring for noon and one for the
afternoon, and the moon after that. There is no writing here and nobody at prayer: that is not for a toy.
"""
import math
import bmesh
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
from ground import EDGE, dots, fbm, grid, lin, mix, soft, step
from little import TAU, Charts, World, along, ball, blob, box, cyl, land, lathe, limb, metal, new_object, paint, painted, plate, slabs, spline, tint, torus, tube

FLOOR = 0.10
# the road from the front to the arch, and how wide it is to either side
ROAD = [(0.31, -0.85), (0.17, -0.665), (-0.10, -0.580), (-0.335, -0.440), (-0.265, -0.265), (0.035, -0.185), (0.315, -0.090), (0.365, 0.065), (0.160, 0.165), (0.015, 0.265), (0.045, 0.440)]
HALF = 0.050
# the lessons of each stage. Every one is a stone in the road, and a lantern stands after the last of a stage: on which side of it
LESSONS, SIDES = (6, 7, 7, 12, 6), (-1, 1, 1, 1, 1)
FIRST, LAST = 0.055, 0.965
LAKE, LEVEL = (-0.535, 0.050, 0.225, 0.150), 0.166
GATE = (0.050, 0.490)
# the compass in the grass, and an apricot tree in flower with a bench before it
STONE, TREE = (0.555, -0.470), (0.560, -0.150)
# the wire that the day goes by on: its middle, how far it reaches to either side, and how high
WIRE, REACH, HIGH = (0.0, 0.470, 0.10), 0.700, 0.735
# the hills: where, how far they reach, how high, and which green
HILLS = ((-0.66, -0.45, 0.36, 0.26, 0.050, 0), (0.56, -0.45, 0.42, 0.27, 0.075, 1), (0.72, 0.06, 0.32, 0.26, 0.105, 0), (-0.06, 0.020, 0.27, 0.120, 0.030, 1), (-0.60, 0.40, 0.40, 0.20, 0.090, 2), (0.50, 0.42, 0.36, 0.20, 0.075, 2), (0.03, 0.47, 0.27, 0.16, 0.050, 1))
GREENS = (('#93d998', '#5fbd82'), ('#6fc687', '#40a475'), ('#4bab7d', '#2a8464'))
PEAKS = ((-0.665, 0.450, 0.200, 0.165), (-0.465, 0.590, 0.330, 0.215), (-0.215, 0.655, 0.470, 0.250), (0.075, 0.700, 0.330, 0.200), (0.325, 0.640, 0.510, 0.265), (0.575, 0.545, 0.320, 0.205))


def evenly(points, n):
    """The same line with as much way from each of its points to the next."""
    p = np.array([v[:2] for v in spline([(a, b, 0) for a, b in points], 16)])
    go = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
    at = np.linspace(0, go[-1], n)
    return np.c_[np.interp(at, go, p[:, 0]), np.interp(at, go, p[:, 1])]


WAY = evenly(ROAD, 72)


def rise(x, y):
    """The bare land: it climbs toward the back, in round hills."""
    k = np.clip((y + 0.55) / 1.0, 0, 1)
    h, tone, up = FLOOR + 0.150 * k * k * (3 - 2 * k), np.zeros(np.shape(x), int), np.zeros(np.shape(x))
    for cx, cy, rx, ry, tall, green in HILLS:
        q = tall * (1 - ((x - cx) / rx) ** 2 - ((y - cy) / ry) ** 2)
        tone = np.where(q > up, green, tone)
        up = np.maximum(up, q)
    return h + up, tone, up


def climb(share):
    """How high the road is: it only ever goes up."""
    h = rise(WAY[:, 0], WAY[:, 1])[0]
    for _ in range(6):
        h = np.r_[h[0], (h[:-2] + 2 * h[1:-1] + h[2:]) / 4, h[-1]]
    return np.interp(share, np.linspace(0, 1, len(h)), np.maximum.accumulate(h)) + 0.004


def stage(i):
    """How far along the road a stage ends."""
    return FIRST + (LAST - FIRST) * sum(LESSONS[:i + 1]) / sum(LESSONS)


def on(share, side=0.0):
    """A place on the road, or beside it, and which way the road goes there."""
    i = share * (len(WAY) - 1)
    k = min(len(WAY) - 2, int(i))
    a, b = WAY[k], WAY[k + 1]
    p, d = a + (b - a) * (i - k), (b - a) / np.hypot(*(b - a))
    return p[0] - d[1] * side, p[1] + d[0] * side, d


def ground():
    x, y = grid(820)
    r = np.hypot(x, y)
    n1, n2, n3 = fbm(x * 8, y * 8, 31, 4), fbm(x * 42, y * 42, 32, 3), fbm(x * 3.2, y * 3.2, 33, 3)
    h, tone, up = rise(x, y)
    d, share = along([tuple(p) for p in WAY], x, y, 1)
    way = climb(share)

    # every hill has a green of its own, lighter on top
    c = np.zeros((*x.shape, 3))
    for i, (top, foot) in enumerate(GREENS):
        c = np.where((tone == i)[..., None], mix(lin(foot), lin(top), step(0.0, 0.055, up + 0.012 * (n1 - 0.5))), c)
    c = np.where((up <= 0)[..., None], mix(lin('#6ec488'), lin('#93d998'), step(0.3, 0.7, n3)), c)
    c = c * (0.90 + 0.20 * n2)[..., None]
    # flowers in the grass
    grass = step(0.42, 0.55, n1)
    c = mix(c, lin('#fff6d8'), dots(x, y, 54, 5, 0.16, 0.24) * grass * 0.95)
    c = mix(c, lin('#ffd05a'), dots(x + 3, y, 46, 9, 0.10, 0.22) * grass)

    # petals under the apricot tree
    c = mix(c, lin('#ffd3dc'), dots(x + 5, y, 60, 21, 0.45, 0.26) * step(0.165, 0.05, np.hypot(x - TREE[0], (y - TREE[1] + 0.03) * 1.25)))

    # the lake, in a bowl of its own
    lx, ly, rx, ry = LAKE
    shore = np.hypot((x - lx) / rx, (y - ly) / ry) * (1 + 0.16 * (fbm(x * 5, y * 5, 34, 2) - 0.5))
    k = step(0.98, 1.42, shore)
    h = (LEVEL + 0.004 - 0.048 * np.clip(1 - shore, 0, 1)) * (1 - k) + h * k
    c = mix(c, lin('#f5e3b0') * (0.92 + 0.16 * n2)[..., None], step(1.17, 1.10, shore + 0.05 * (n1 - 0.5)))

    # mountains, folded once down the middle, with snow that ends in waves
    for i, (px, py, tall, wide) in enumerate(PEAKS):
        dx, dy = x - px, y - py
        a = np.arctan2(dy, dx)
        q = np.hypot(dx, dy) / (wide * (1 + 0.10 * np.cos(3 * a + i * 2.1) + 0.06 * np.cos(5 * a + i)))
        q = np.sqrt(q * q + 0.0016) - 0.012
        m = FLOOR + 0.05 + tall * np.clip(1 - q, 0, 1) ** 1.08 - 0.4 * np.clip(q - 1, 0, 1)
        m = m + 0.012 * tall / 0.4 * np.abs(np.sin(a * 4 + i + 2.2 * q)) * step(0.05, 0.5, q)
        there = m > h
        level = (m - FLOOR - 0.05) / tall
        rock = mix(lin('#3c8a9b'), lin('#9accd6'), step(0.05, 0.80, level + 0.10 * (n1 - 0.5)))
        rock = rock * (0.93 + 0.14 * n2)[..., None]
        wave = 0.665 + 0.055 * np.sin(a * 7 + i * 1.3) + 0.05 * (n1 - 0.5)
        rock = mix(rock, np.array([0.93, 0.97, 1.0]), step(wave - 0.012, wave + 0.012, level))
        c = np.where(there[..., None], rock, c)
        h = np.maximum(h, m)

    # the road lies in the land, a little hollow
    k = step(HALF + 0.095, HALF + 0.008, d)
    h = h * (1 - k) + (way - 0.004 * step(HALF, 0.0, d)) * k
    sand = mix(lin('#fbe7b6'), lin('#efd08f'), step(0.35, 0.75, n1)) * (0.93 + 0.14 * n2)[..., None]
    # worn lighter where one walks
    sand = mix(sand, lin('#fff3d2'), step(0.030, 0.008, d + 0.010 * (n3 - 0.5)) * 0.55)
    edge = d + 0.006 * (n2 - 0.5)
    c = mix(c, lin('#d9b06a'), step(HALF + 0.007, HALF + 0.003, edge))
    c = mix(c, sand, step(HALF + 0.001, HALF - 0.002, edge))
    c = mix(c, lin('#c99f5c'), dots(x, y, 70, 14, 0.12, 0.20) * step(HALF, HALF - 0.01, d) * 0.7)
    # and a level place before the arch
    g = np.maximum(np.abs(x - GATE[0]) / 0.225, np.abs(y - GATE[1]) / 0.085)
    flat = step(1.45, 1.0, g)
    h = h * (1 - flat) + climb(1.0) * flat

    k = step(EDGE - 0.07, EDGE - 0.004, r)
    h = h * (1 - k) + 0.085 * k
    return x, y, r, soft(h, 1), c, shore


# ---------- the cub

def lay(name, tree, shapes, mat, lift):
    """
    Shapes cut out of felt and laid on a skin, which they follow. Each is a point in front of the skin, the way in, and a
    list of patches: rows of places on the felt, a quad between any two next to each other.
    """
    bm = bmesh.new()
    ch = Charts(bm)
    for eye, into, patches in shapes:
        into = Vector(into).normalized()
        hit, n, _, _ = tree.ray_cast(Vector(eye), into)
        if hit is None:
            continue
        up = Vector((0, 0, 1))
        v = (up - n * up.dot(n)).normalized() if abs(n.z) < 0.98 else Vector((0, 1, 0))
        u = v.cross(n)
        for rows in patches:
            o = ch.page()
            grid_ = []
            for row in rows:
                line = []
                for a, b in row:
                    p = hit + u * a + v * b
                    at, m, _, _ = tree.ray_cast(p + n * 0.03, -n)
                    q = bm.verts.new((at + m * lift) if at is not None and (at - p).length < 0.03 else p + n * lift)
                    line.append((q, o + Vector((a, b))))
                grid_.append(line)
            for one, two in zip(grid_, grid_[1:]):
                for i in range(len(one) - 1):
                    four = [one[i], one[i + 1], two[i + 1], two[i]]
                    f = bm.faces.new([q[0] for q in four])
                    ch.lay(f, dict(four))
    bm.normal_update()
    return new_object(name, bm, mat, 60)


def spot(rx, rz, seg=12, turn=0.0, rings=(0.0, 0.55, 1.0), at=(0, 0)):
    """A round of felt."""
    c, s = math.cos(turn), math.sin(turn)
    rows = []
    for q in rings:
        q = max(q, 0.02)
        rows.append([(at[0] + math.cos(-a) * rx * q * c - math.sin(-a) * rz * q * s, at[1] + math.cos(-a) * rx * q * s + math.sin(-a) * rz * q * c) for a in (TAU * i / seg for i in range(seg + 1))])
    return rows


def rosette(r, turn):
    """What a snow leopard wears: a ring with two gaps in it."""
    out = []
    for start, long in ((0.2, 2.5), (3.4, 1.9)):
        rows = []
        for q in (0.62, 1.0):
            rows.append([(math.cos(-a) * r * q * 1.08, math.sin(-a) * r * q) for a in (turn + start + long * i / 5 for i in range(6))])
        out.append(rows)
    return out


def tree_of(obs):
    v, f = [], []
    for ob in obs:
        n = len(v)
        v.extend(ob.matrix_basis @ q.co for q in ob.data.vertices)
        f.extend([i + n for i in q.vertices] for q in ob.data.polygons)
    return BVHTree.FromPolygons(v, f)


def egg(name, at, radii, mat, seg=14, rows=10):
    ob = ball(name, 1.0, mat, seg, rows)
    ob.data.transform(Matrix.Translation(Vector(at)) @ Matrix.Diagonal((*radii, 1)))
    return ob


def cub(k):
    """The app's own hero, who sits and looks up at the visitor: `k` high to the tips of its ears."""
    fur, dim, mark = paint('fur', '#f4f8fa', 0.02, 60, glow=0.03), paint('fur shade', '#dfe8ee', 0.03, 60), paint('mark', '#5d7585', 0.04)
    pink, nose, ink = paint('ear', '#f2a9a0', 0.02), paint('nose', '#e9836d', 0.0), paint('mouth', '#234653', 0.0)
    scarf, fringe = paint('scarf', '#f26b31', 0.05, 60), paint('scarf edge', '#ffb98f', 0.0)
    q = lambda *v: tuple(a * k for a in v)
    out = []
    # the body, sitting
    body = blob('body', [q(0, 0.03, 0.165, 0.205), q(0, 0.0, 0.28, 0.185), q(0, -0.015, 0.37, 0.155), q(-0.13, 0.03, 0.12, 0.13), q(0.13, 0.03, 0.12, 0.13)], dim, 2, 80, 760)
    out.append(body)
    out.append(egg('belly', q(0, -0.105, 0.25), q(0.125, 0.105, 0.165), fur, 12, 8))
    for s in (-1, 1):
        out.append(egg('hind', q(s * 0.200, -0.105, 0.060), q(0.090, 0.125, 0.066), dim, 12, 8))
        out.append(limb('leg', q(s * 0.082, -0.135, 0.255), q(s * 0.088, -0.205, 0.060), 0.066 * k, fur, 0.058 * k, 10))
        out.append(egg('paw', q(s * 0.090, -0.235, 0.048), q(0.075, 0.085, 0.054), fur, 12, 8))
        for t in (-0.022, 0.022):
            out.append(tube('toe', [q(s * 0.090 + t, -0.3165 + abs(t) * 0.35, 0.036), q(s * 0.090 + t, -0.300, 0.075)], 0.0045 * k, mark, 4))
    skin = tree_of([body])
    shapes = []
    for z, r, turns in ((0.10, 0.040, (0.55, 0.95, 1.5, 2.05, 2.6)), (0.205, 0.040, (0.38, 0.80, 1.25, 1.75, 2.2, 2.7)), (0.305, 0.034, (0.55, 1.05, 1.57, 2.1, 2.6))):
        for i, a in enumerate(turns):
            for s in (-1, 1) if a < 1.2 or a > 1.9 else (1,):
                # the angle is counted from the side, round behind
                x, y = math.cos(a) * s, math.sin(a)
                shapes.append((q(x * 0.8, 0.03 + y * 0.8, z + 0.02), (-x, -y, 0), rosette(r * k * (0.9 + 0.2 * ((i * 7) % 3) / 2), i * 1.9 + s)))
    out.append(lay('rosettes', skin, shapes, mark, 0.0011))
    # the tail, thick, in rings, the end of it dark
    line = [Vector(p) for p in spline([q(0.10, 0.17, 0.085), q(0.27, 0.16, 0.062), q(0.405, 0.065, 0.085), q(0.445, -0.02, 0.200), q(0.400, -0.055, 0.330), q(0.395, -0.06, 0.440), q(0.435, -0.06, 0.525)], 6)]
    cuts = [0, 9, 11, 15, 17, 21, 23, 27, 29, 32, len(line) - 1]
    for i, (a, b) in enumerate(zip(cuts, cuts[1:])):
        last = i == len(cuts) - 2
        out.append(tube('tail', line[a:b + 1], 0.057 * k, mark if i % 2 or last else dim, 9, caps=last))
    out.append(egg('tail end', line[-1], (0.057 * k,) * 3, mark, 9, 7))

    # the head is as big as the rest of it
    top = []
    head = blob('head', [q(0, 0, 0.015, 0.265), q(-0.085, 0, 0.005, 0.250), q(0.085, 0, 0.005, 0.250), q(-0.200, -0.025, -0.095, 0.150), q(0.200, -0.025, -0.095, 0.150)], fur, 3, 80, 1100)
    top.append(head)
    top.append(egg('muzzle', q(0, -0.205, -0.115), q(0.128, 0.085, 0.078), fur, 14, 9))
    top.append(egg('nose', q(0, -0.283, -0.070), q(0.042, 0.026, 0.026), nose, 10, 7))
    for s in (-1, 1):
        top.append(tube('smile', [q(0, -0.2915, -0.105), q(0, -0.290, -0.128), q(s * 0.022, -0.286, -0.148), q(s * 0.052, -0.274, -0.142), q(s * 0.066, -0.264, -0.122)], 0.0068 * k, ink, 5))
        top.append(egg('ear', q(s * 0.232, 0.015, 0.205), q(0.098, 0.050, 0.100), dim, 12, 8))
        top.append(egg('inner', q(s * 0.230, -0.024, 0.200), q(0.060, 0.026, 0.064), pink, 10, 7))
    face = tree_of([head])
    front = lambda x, z: (q(x, -0.8, z), (0, 1, 0))
    dark, iris, white, blush = paint('eye', '#0f2c37', 0.0), paint('iris', '#2f7f8c', 0.0), paint('sparkle', '#ffffff', 0.0, glow=0.35, night=0.5), paint('blush', '#ffc4b9', 0.0)
    both = [(-1, front(-0.148, 0.020)), (1, front(0.148, 0.020))]
    top.append(lay('eye', face, [(*f, [spot(0.066 * k, 0.074 * k, 16)]) for _, f in both], dark, 0.0012))
    top.append(lay('iris', face, [(*f, [spot(0.044 * k, 0.030 * k, 12, at=(0, -0.030 * k))]) for _, f in both], iris, 0.0019))
    top.append(lay('sparkle', face, [(*f, [spot(0.0215 * k, 0.0225 * k, 10, at=(0.020 * k, 0.028 * k)), spot(0.0105 * k, 0.0105 * k, 8, at=(-0.022 * k, -0.026 * k))]) for _, f in both], white, 0.0026))
    top.append(lay('blush', face, [(*front(s * 0.245, -0.100), [spot(0.052 * k, 0.031 * k, 12)]) for s in (-1, 1)], blush, 0.0012))
    marks = [(*front(0, 0.170), [spot(0.018 * k, 0.026 * k, 9)])]
    for s in (-1, 1):
        marks += [(q(s * 0.068, -0.8, 0.44), (0, 0.87, -0.32), [spot(0.018 * k, 0.029 * k, 9, s * 0.15)]), (q(s * 0.150, -0.8, 0.375), (0, 0.87, -0.28), [spot(0.018 * k, 0.027 * k, 9, s * 0.3)])]
        marks += [(q(s * 0.9, -0.30, 0.055), (-s, 0.18, 0), [spot(0.021 * k, 0.021 * k, 8)]), (q(s * 0.9, -0.24, -0.030), (-s, 0.18, 0), [spot(0.019 * k, 0.019 * k, 8)])]
    # and behind, where it is seen when the pizza is turned
    for i, (x, z) in enumerate(((0, 0.17), (-0.13, 0.10), (0.13, 0.10), (-0.06, 0.0), (0.07, -0.01), (-0.20, -0.04), (0.20, -0.04), (0, -0.12), (-0.12, -0.12), (0.13, -0.13))):
        marks.append((q(x, 0.8, z), (0, -1, 0), [spot(0.026 * k, 0.024 * k, 9, i)]))
    top.append(lay('marks', face, marks, mark, 0.0012))
    # it looks up
    m = Matrix.Translation(q(0, -0.030, 0.700)) @ Matrix.Rotation(math.radians(-13), 4, 'X')
    for ob in top:
        ob.data.transform(m)
    out += top
    # the scarf goes round its neck, and an end of it hangs down
    ring = torus('scarf', 0.168 * k, 0.062 * k, scarf, 22, 8)
    ring.data.transform(Matrix.Translation(q(0, -0.025, 0.425)) @ Matrix.Rotation(math.radians(-7), 4, 'X') @ Matrix.Diagonal((1.12, 1.0, 0.92, 1)))
    out.append(ring)
    ends = []
    for t, x, y, z, wide in ((0, 0.085, -0.205, 0.425, 0.045), (0.35, 0.112, -0.262, 0.360, 0.052), (0.7, 0.128, -0.278, 0.285, 0.056), (1, 0.136, -0.272, 0.215, 0.060)):
        ends.append((Vector(q(x, y, z)), wide * k))
    bm = bmesh.new()
    ch = Charts(bm)
    o = ch.page()
    rows = []
    for j, (p, wide) in enumerate(ends):
        rows.append([[(bm.verts.new(p + Vector((a * wide, b * 0.014 * k, 0))), o + Vector((a * wide + (0.3 * k if b > 0 else 0), j * 0.07 * k))) for a in (-1, 1)] for b in (-1, 1)])
    for one, two in zip(rows, rows[1:]):
        for four in ((one[0][0], one[0][1], two[0][1], two[0][0]), (one[1][1], one[1][0], two[1][0], two[1][1]), (one[0][1], one[1][1], two[1][1], two[0][1]), (one[1][0], one[0][0], two[0][0], two[1][0])):
            f = bm.faces.new([v[0] for v in four])
            if four[0][0] in (one[0][0], one[1][1]):
                ch.lay(f, dict(four))
    bm.normal_update()
    out.append(new_object('scarf end', bm, scarf, 50))
    p, wide = ends[-1]
    out.append(slabs('fringe', [(p.x, p.y - 0.013 * k, p.z + 0.022 * k, wide * 2 * 0.98, 0.012 * k, 0.001)], fringe))
    return out


# ---------- what stands there

def crescent(r, lean, cut=0.84, off=0.48, n=20):
    """A new moon: a circle with a smaller one cut out of its side. It is open to the right, and leans by so many degrees."""
    # where the two meet
    ax = (1 - cut * cut + off * off) / (2 * off)
    t0, t1 = math.acos(ax), math.acos((ax - off) / cut)
    line = [(math.cos(v), math.sin(v)) for v in np.linspace(t0, TAU - t0, n)] + [(off + cut * math.cos(v), cut * math.sin(v)) for v in np.linspace(TAU - t1, t1, n)[1:-1]]
    c, s = r * math.cos(math.radians(lean)), r * math.sin(math.radians(lean))
    return [(x * c - y * s, x * s + y * c) for x, y in line]


def five(r, up=0.0):
    """A star with five points."""
    return [(math.cos(a) * q, math.sin(a) * q + up) for i in range(10) for a, q in ((TAU / 4 + TAU * i / 10, r if i % 2 == 0 else r * 0.45),)]


def bud(r, n=18):
    """A drop with its point up, as on old tiles and felt."""
    return [(-0.86 * r * math.sin(t) * math.sin(t / 2) ** 1.4, r * math.cos(t)) for t in np.linspace(0, TAU, n, endpoint=False)]


def sunny(r, turn=0.0, petals=12):
    """A flower that is a sun as well: twelve petals round a middle."""
    return [(math.cos(a + turn) * q, math.sin(a + turn) * q) for a in np.linspace(0, TAU, petals * 8, endpoint=False) for q in (r * (0.80 + 0.20 * abs(math.cos(a * petals / 2)) ** 0.8),)]


def pointed(a, spring, high, n=9):
    """The outline of an arch: up, and in two bows to a point."""
    c = ((high - spring) ** 2 - a * a) / (2 * a)
    far = math.atan2(high - spring, c)
    right = [(-c + (a + c) * math.cos(far * i / n), spring + (a + c) * math.sin(far * i / n)) for i in range(n + 1)]
    return [(a, 0.0), *right, *[(-x, z) for x, z in reversed(right[:-1])], (-a, 0.0)]


def lantern(k, glass, brass):
    """An old lantern with six panes, hung by its ring: the ring is at 0, its foot at -k."""
    out = [torus('ring', 0.055 * k, 0.012 * k, brass, 10, 5)]
    out[0].rotation_euler, out[0].location = (math.pi / 2, 0, 0), (0, 0, -0.045 * k)
    out.append(lathe('dome', [(0.018 * k, -0.09 * k), (0.030 * k, -0.15 * k), (0.095 * k, -0.225 * k), (0.225 * k, -0.300 * k), (0.300 * k, -0.375 * k), (0.300 * k, -0.40 * k), (0.21 * k, -0.415 * k)], brass, 12, 40))
    out.append(lathe('glass', [(0.205 * k, -0.41 * k), (0.255 * k, -0.60 * k), (0.175 * k, -0.855 * k)], glass, 6, 20))
    for i in range(6):
        a = TAU * i / 6
        c, s = math.cos(a), math.sin(a)
        out.append(tube('bar', [(0.212 * k * c, 0.212 * k * s, -0.41 * k), (0.262 * k * c, 0.262 * k * s, -0.60 * k), (0.180 * k * c, 0.180 * k * s, -0.86 * k)], 0.016 * k, brass, 4))
    out.append(lathe('foot', [(0.175 * k, -0.85 * k), (0.205 * k, -0.875 * k), (0.205 * k, -0.90 * k), (0.10 * k, -0.93 * k), (0.15 * k, -0.985 * k), (0.15 * k, -1.0 * k), (0, -1.0 * k)], brass, 10, 40))
    return out


def lamps(w):
    """One for every stage: its post, the lantern on it, and the crescent over it, with a star between its horns."""
    brass, wood = paint('brass', '#d9a033', 0.06, 40), paint('post', '#8a5a35', 0.15, 60)
    glass = paint('lantern light', '#ffdf96', 0.0, glow=0.55, night=9.0)
    gold, pale = paint('gold crescent', '#ffbe2e', 0.02, glow=0.35, night=1.7), paint('star', '#ffe08a', 0.0, glow=0.45, night=2.2)
    h = lambda x, y: float(rise(np.array(x), np.array(y))[0])
    for i, side in enumerate(SIDES):
        share = stage(i)
        x, y, d = on(share, side * 0.112)
        cx, cy, _ = on(share)
        z = max(climb(share), 0) - 0.004
        # the arm reaches out over the road
        to = Vector((cx - x, cy - y, 0)).normalized()
        k = 0.086
        post = spline([(0, 0, -0.02), (0, 0, 0.10), (0, 0, 0.185), tuple(to * 0.014 + Vector((0, 0, 0.212))), tuple(to * 0.040 + Vector((0, 0, 0.214)))], 4)
        late = 0.34 + 0.09 * i
        parts = [tube('post', post, 0.0062, wood, 7, caps=True), lathe('stone', [(0.024, -0.01), (0.022, 0.010), (0.012, 0.016), (0, 0.016)], paint('pebble', '#e9ddc4', 0.1), 9, 40)]
        light = lantern(k, glass, brass)
        for ob in light:
            ob.location = Vector(ob.location) + to * 0.040 + Vector((0, 0, 0.212))
        w.set(parts + light, (x, y, z), 0, late=late, fine=1.4)
        at = (x + to.x * 0.040, y + to.y * 0.040, z + 0.212 - 0.055)
        w.lamp((at[0], at[1] - 0.03, at[2] - 0.02), '#ffc46e', 0.34, 0, 0.022)
        over = (at[0], at[1], z + 0.290)
        sign = plate('crescent', crescent(0.050, 90, 0.80, 0.40), 0.014, gold, 0.0022, seg=1)
        sign.location.y = -0.007
        star = plate('star', five(0.0205, 0.030), 0.011, pale, 0.0016, seg=1)
        star.location.y = -0.0055
        w.set([sign, star], over, 0, move=f'crescent{i}', foot=at, late=late + 0.1)
        w.pivot(f'crescent{i}', over)
        w.mark(f'stage{i}', (cx, cy, climb(share)))
        w.mark(f'lamp{i}', (x, y, z))


def stones(w):
    """A stone for every lesson. The first stage is behind the visitor already: those are gold."""
    done, next_, rim = paint('stone done', '#f5b82e', 0.05, 60, glow=0.05, night=0.25), paint('stone', '#19a3a6', 0.08, 60), paint('stone rim', '#fffaf0', 0.04)
    n = 0
    for i, many in enumerate(LESSONS):
        for _ in range(many):
            x, y, d = on(FIRST + (LAST - FIRST) * (n + 0.5) / sum(LESSONS))
            z = climb(FIRST + (LAST - FIRST) * (n + 0.5) / sum(LESSONS)) - 0.005
            parts = [lathe('rim', [(0.0185, -0.004), (0.0185, 0.0035), (0.0150, 0.0050)], rim, 12, 40), lathe('lesson', [(0.0150, 0.0050), (0.0135, 0.0070), (0, 0.0075)], done if i == 0 else next_, 12, 40)]
            w.set(parts, (x, y, z), 0, late=0.26 + 0.012 * n, fine=0.8)
            n += 1


def gate(w):
    """The arch at the end of the road, in the tiles of the old towns along the Silk Road."""
    z = climb(1.0) - 0.002
    teal, deep, pale, cream = paint('tile', '#0f929b', 0.10, 90), paint('deep tile', '#0a6d78', 0.08, 60), paint('pale tile', '#7fd6d4', 0.06, 60), paint('cream stone', '#fbf1da', 0.05, 40)
    gold = paint('gilt', '#f0b429', 0.03, glow=0.08, night=0.5)
    wide, high, deep_ = 0.300, 0.385, 0.075
    a, spring, tall = 0.078, 0.150, 0.275
    parts = [box('step', (0.400, 0.150, 0.012), cream, 0.002, 1), box('step', (0.355, 0.115, 0.024), cream, 0.002, 1)]
    up = 0.024
    # what is behind: the block itself, open in the middle
    hole = [(x, zz) for x, zz in pointed(a, spring, tall)]
    ring = [(-wide / 2, 0.0), (-a, 0.0), *[(x, zz) for x, zz in reversed(hole[1:-1])], (a, 0.0), (wide / 2, 0.0), (wide / 2, high), (-wide / 2, high)]
    body = plate('gate', ring, deep_, teal, 0.0)
    body.location = (0, -deep_ / 2, up)
    parts.append(body)
    y = -deep_ / 2
    for side in (1, -1):
        # its two faces are the same
        face = []
        f = 0.0035
        for x in (-wide / 2 + 0.009, wide / 2 - 0.009):
            face.append(slabs('rim', [(x, 0, high / 2, 0.018, high, f)], cream))
        face.append(slabs('rim', [(0, 0, high - 0.009, wide - 0.036, 0.018, f)], cream))
        trim = tube('arch', [(x, -0.004, zz) for x, zz in hole], 0.0058, gold, 6)
        inner = tube('arch', [(x * 1.16, -0.002, zz * 1.035 if zz else 0) for x, zz in hole], 0.0030, cream, 5)
        face += [trim, inner]
        for i in range(6):
            for x in (-1, 1):
                zz = 0.040 + 0.0545 * i
                s = plate('bud', bud(0.0215), 0.0026, (cream, gold)[i % 2], 0.0)
                s.location = (x * 0.1135, -0.0026, zz)
                e = plate('heart', bud(0.0110), 0.0014, (teal, deep)[i % 2], 0.0)
                e.location = (x * 0.1135, -0.0040, zz - 0.0035)
                face += [s, e]
        for x in (-1, 1):
            s = plate('bud', bud(0.0175), 0.0026, pale, 0.0)
            s.location = (x * 0.062, -0.0026, 0.328)
            e = plate('heart', bud(0.0085), 0.0014, deep, 0.0)
            e.location = (x * 0.062, -0.0040, 0.325)
            face += [s, e]
        for shape, mat in ((crescent(0.0225, 90, 0.80, 0.40), gold), (five(0.0092, 0.0135), gold)):
            s = plate('sign', shape, 0.0030, mat, 0.0)
            s.location = (0, -0.0030, 0.327)
            face.append(s)
        for ob in face:
            ob.data.transform(ob.matrix_basis)
            ob.matrix_basis.identity()
            ob.data.transform(Matrix.Rotation(0 if side == 1 else math.pi, 4, 'Z') @ Matrix.Translation((0, y, up)))
        parts += face
    crown = box('crown', (wide + 0.024, deep_ + 0.022, 0.016), cream, 0.003, 1)
    crown.location.z = up + high
    band = box('band', (wide + 0.008, deep_ + 0.008, 0.008), gold, 0.0, 1)
    band.location.z = up + high - 0.006
    parts += [crown, band]
    for i in range(9):
        b = lathe('tooth', [(0.0135, 0), (0.0135, 0.010), (0.0075, 0.020), (0, 0.030)], pale if i % 2 else teal, 8, 40)
        b.location = ((i - 4) * (wide - 0.004) / 8, 0, up + high + 0.015)
        parts.append(b)
    w.set(parts, (*GATE, z), 0, late=0.58, fine=1.5)
    light = lantern(0.075, paint('lantern light', '#ffdf96', 0.0), paint('brass', '#d9a033', 0.06))
    for ob in light:
        ob.location = Vector(ob.location) + Vector((0, 0, up + tall - 0.010))
    w.set(light, (*GATE, z), 0, late=0.62, fine=1.2)
    w.lamp((GATE[0], GATE[1], z + 0.16), '#ffc46e', 0.30, 0, 0.03)


def day(w):
    """The wire over the land, the two rings on it, the sun and the moon."""
    gold = paint('wire', '#e8ab2c', 0.02, glow=0.10, night=0.45)
    way = [(WIRE[0] - REACH * math.cos(t), WIRE[1], WIRE[2] + HIGH * math.sin(t)) for t in np.linspace(0, math.pi, 57)]
    w.add(tube('wire', way, 0.0042, gold, 6), foot=(-REACH, WIRE[1], FLOOR), late=0.60, fine=0.7)
    for name, t in (('noon', math.radians(94)), ('afternoon', math.radians(134))):
        at = (WIRE[0] - REACH * math.cos(t), WIRE[1], WIRE[2] + HIGH * math.sin(t))
        o = torus('hour', 0.0165, 0.0050, gold, 18, 7)
        o.rotation_euler = (math.pi / 2, 0, 0)
        w.set([o], at, 0, foot=(at[0], at[1], FLOOR + 0.1), late=0.72)
        w.mark(name, at)
    t = math.radians(56)
    at = (WIRE[0] - REACH * math.cos(t), WIRE[1], WIRE[2] + HIGH * math.sin(t))
    sun, ray = paint('sun', '#ffc736', 0.0, glow=0.75, night=1.0), paint('ray', '#ffa927', 0.0, glow=0.55, night=0.8)
    parts = [ball('sun', 0.047, sun, 18, 12)]
    for i in range(12):
        a = TAU * i / 12
        long = 0.030 if i % 2 else 0.021
        parts.append(limb('ray', (math.cos(a) * 0.056, 0, math.sin(a) * 0.056), (math.cos(a) * (0.058 + long), 0, math.sin(a) * (0.058 + long)), 0.0095, ray, 0.0022, 6))
    w.set(parts, at, 0, move='sun', foot=(at[0], at[1], FLOOR + 0.1), late=0.78)
    w.pivot('sun', at)
    # they take turns on the wire, but are lit at the same time: neither may stand in the other's light
    t = math.radians(114)
    at = (WIRE[0] - REACH * math.cos(t), WIRE[1], WIRE[2] + HIGH * math.sin(t))
    moon = plate('moon', crescent(0.056, -28), 0.018, paint('moon', '#fff0b8', 0.0, glow=0.35, night=2.6), 0.003, seg=1)
    moon.location.y = -0.009
    w.set([moon], at, 0, move='moon', foot=(at[0], at[1], FLOOR + 0.1), late=0.78)
    w.pivot('moon', at)
    w.mark('wire', WIRE)
    w.mark('reach', (REACH, WIRE[1], WIRE[2] + HIGH))


def compass(w, at, r):
    """Set into the grass: a sun of stone and a needle over it. In the app it finds the way to Mecca; here it knows the arch."""
    cream, teal, pale, gold = paint('cream stone', '#fbf1da', 0.05, 40), paint('tile', '#0f929b', 0.10, 90), paint('pale tile', '#7fd6d4', 0.06, 60), paint('gilt', '#f0b429', 0.03, glow=0.08, night=0.5)
    flat = Matrix.Rotation(-math.pi / 2, 4, 'X')
    parts = [lathe('plinth', [(r * 1.04, -0.030), (r * 1.04, 0.004), (r, 0.010), (r * 0.90, 0.010)], cream, 44, 40), lathe('dial', [(r * 0.90, 0.010), (r * 0.88, 0.0075), (0, 0.0075)], teal, 44, 40)]
    for shape, z, mat in ((sunny(r * 0.84), 0.0095, pale), (sunny(r * 0.60, TAU / 24), 0.0115, cream)):
        o = plate('sun', shape, 0.004, mat, 0.0)
        o.data.transform(Matrix.Translation((0, 0, z)) @ flat)
        parts.append(o)
    for i in range(8):
        a = TAU * i / 8 + TAU / 16
        o = lathe('stud', [(0.0055, 0.010), (0.0045, 0.0135), (0, 0.0145)], gold, 8, 30)
        o.location = (math.cos(a) * r * 0.95, math.sin(a) * r * 0.95, 0)
        parts.append(o)
    # the needle: long toward the arch, short the other way
    a = math.atan2(GATE[1] - at[1], GATE[0] - at[0])
    long, wide = r * 0.80, r * 0.115
    for shape, mat in (([(0, -wide), (long * 0.62, -wide * 0.62), (long * 0.60, -wide * 1.9), (long, 0), (long * 0.60, wide * 1.9), (long * 0.62, wide * 0.62), (0, wide)], paint('needle', '#ef4a34', 0.03, glow=0.05, night=0.5)), ([(0, wide), (-long * 0.66, wide * 0.5), (-long * 0.66, -wide * 0.5), (0, -wide)], gold)):
        o = plate('needle', shape, 0.0040, mat, 0.0)
        o.data.transform(Matrix.Rotation(a, 4, 'Z') @ Matrix.Translation((0, 0, 0.0230)) @ flat)
        parts.append(o)
    hub = lathe('hub', [(r * 0.13, 0.011), (r * 0.13, 0.024), (r * 0.09, 0.029), (0, 0.030)], gold, 16, 40)
    parts.append(hub)
    # it leans to whoever looks, like a sundial
    for ob in parts:
        ob.data.transform(Matrix.Rotation(math.radians(13), 4, 'X') @ ob.matrix_basis)
        ob.matrix_basis.identity()
    w.set(parts, at, 0, late=0.44, fine=1.35)


def apricot(w, at, k):
    """A tree in flower, a bench under it, and a book that somebody has left open there."""
    bark, pink, white, wood = paint('bark', '#7d5238', 0.14, 60), paint('blossom', '#ffc4d2', 0.13, 34), paint('blossom light', '#ffe9ee', 0.08, 34), paint('bench', '#b5763f', 0.14, 60)
    fork = [((0, 0, -0.02), (0.010, 0, 0.40), 0.066, 0.046), ((0.010, 0, 0.38), (-0.20, 0.02, 0.66), 0.040, 0.022), ((0.010, 0, 0.38), (0.21, -0.02, 0.70), 0.040, 0.022), ((0.005, 0, 0.36), (0.02, 0.05, 0.80), 0.036, 0.020)]
    parts = [limb('trunk', tuple(v * k for v in a), tuple(v * k for v in b), r0 * k, bark, r1 * k, 8) for a, b, r0, r1 in fork]
    crowns = [(-0.23, 0.0, 0.74, 0.215), (0.0, 0.03, 0.90, 0.255), (0.24, 0.0, 0.76, 0.225), (0.02, -0.12, 0.70, 0.205), (-0.12, 0.12, 0.78, 0.19), (0.14, 0.12, 0.80, 0.19)]
    parts.append(blob('crown', [tuple(v * k for v in b) for b in crowns], pink, 2, 80, 620))
    rng = np.random.default_rng(5)
    for i in range(34):
        x, y, z, r = crowns[i % 6]
        a, b = rng.uniform(math.pi, TAU), rng.uniform(-0.25, 1.1)
        n = Vector((math.cos(a) * math.cos(b), math.sin(a) * math.cos(b), math.sin(b)))
        o = ball('flower', rng.uniform(0.030, 0.050) * k, white, 7, 5, 0.6)
        o.location = (Vector((x, y, z)) + n * r * 0.985) * k
        o.rotation_euler = n.to_track_quat('Z', 'Y').to_euler()
        parts.append(o)
    w.set(parts, at, 0, late=0.46, fine=1.0)

    seat = 0.046
    bench = [slabs('plank', [(0, -0.0095 + 0.017 * i, seat, 0.150, 0.0065, 0.0145) for i in range(3)], wood)]
    bench.append(slabs('plank', [(0, 0.032, seat + 0.024 + 0.021 * i, 0.150, 0.0165, 0.0065) for i in range(2)], wood))
    iron = paint('iron', '#2f6f78', 0.05, 40)
    for x in (-0.060, 0.060):
        bench += [limb('leg', (x, -0.022, -0.01), (x, -0.018, seat), 0.0042, iron, sides=6), limb('leg', (x, 0.026, -0.01), (x, 0.032, seat + 0.052), 0.0042, iron, sides=6)]
    cover, page = paint('cover', '#0f929b', 0.05), paint('page', '#fffaf0', 0.02, glow=0.05, night=0.25)
    for s in (-1, 1):
        for size, up, mat in (((0.0275, 0.036, 0.0022), 0.0, cover), ((0.0250, 0.032, 0.0050), 0.0022, page)):
            o = box('book', size, mat, 0)
            o.data.transform(Matrix.Translation((0.020, -0.004, seat + 0.0045 + up)) @ Matrix.Rotation(math.radians(8), 4, 'X') @ Matrix.Rotation(math.radians(-9 * s), 4, 'Y') @ Matrix.Translation((s * 0.0136, 0, 0)))
            bench.append(o)
    return bench


def spruce(tall, leaf, snow=None):
    """As the app draws them: three skirts, one over the other."""
    out = [limb('trunk', (0, 0, -0.01), (0, 0, 0.2 * tall), 0.045 * tall, paint('trunk', '#8a5a35', 0.1), sides=6)]
    for lo, hi, r in ((0.13, 0.56, 0.250), (0.36, 0.78, 0.195), (0.60, 1.00, 0.135)):
        out.append(lathe('skirt', [(r * 0.55 * tall, (lo + 0.025) * tall), (r * tall, lo * tall), (r * 0.52 * tall, (lo + (hi - lo) * 0.42) * tall), (0, hi * tall)], leaf, 10, 70))
    return out


def tulip(w, at, tall, lean, turn, late):
    red, stem, leaf, heart = paint('tulip', '#ef4a34', 0.05, 90), paint('stem', '#3f9a5c', 0.05), paint('tulip leaf', '#5cb872', 0.08), paint('tulip heart', '#ffc93c', 0.0)
    top = Vector((lean[0], lean[1], tall))
    parts = [tube('stem', [(0, 0, -0.01), (lean[0] * 0.25, lean[1] * 0.25, tall * 0.5), tuple(top)], 0.0030, stem, 5)]
    r = 0.0165 * tall / 0.075
    cup = []
    for i in range(3):
        # three petals, each a boat that ends in a point
        a = TAU * i / 3 + turn
        ob = lathe('petal', [(0, 0), (r * 0.72, r * 0.35), (r * 0.92, r * 1.05), (r * 0.62, r * 1.85), (0, r * 2.55)], red, 7, 60)
        ob.data.transform(Matrix.Translation(top) @ Matrix.Rotation(a, 4, 'Z') @ Matrix.Translation((r * 0.42, 0, 0)) @ Matrix.Diagonal((0.62, 0.98, 1, 1)))
        cup.append(ob)
    parts += cup
    for i, s in enumerate((-1, 1)):
        a = turn + i * 2.6
        c, d = math.cos(a), math.sin(a)
        bm = bmesh.new()
        rows = []
        for t, wide in ((0, 0.0035), (0.4, 0.0075), (0.75, 0.0060), (1, 0.0006)):
            p = Vector((c * 0.030 * t ** 1.2, d * 0.030 * t ** 1.2, tall * (0.72 * t - 0.28 * t * t) * 1.15))
            rows.append([bm.verts.new(p + Vector((-d, c, 0)) * wide * v) for v in (-1, 1)])
        for one, two in zip(rows, rows[1:]):
            bm.faces.new((one[0], one[1], two[1], two[0]))
        bm.normal_update()
        parts.append(new_object('leaf', bm, leaf, 60))
    w.set(parts, at, 0, late=late, fine=1.1)


def build():
    x, y, r, h, c, shore = ground()
    w = World()
    inside = r < EDGE
    wet = (shore < 1.04) & inside
    blue = mix(lin('#9be3ea'), lin('#2f9fc4'), step(1.0, 0.45, shore))
    w.add(land('land', x, y, h, c, painted('land', 0, 90, 0.03), inside), late=0, foot=(0, 0, 0))
    w.add(land('water', x, y, np.full_like(h, LEVEL), blue, painted('water', 0, 40, 0.03), wet, under=h > LEVEL), late=0.1, foot=(*LAKE[:2], 0.1))
    n = h.shape[0]
    cell = lambda v: int(np.clip(round((v + EDGE + 0.02) / (2 * EDGE + 0.04) * (n - 1)), 0, n - 1))
    high = lambda px, py: float(h[cell(py), cell(px)])
    lamps(w)
    stones(w)
    gate(w)
    day(w)

    # the cub, on its way
    share = stage(1)
    px, py, _ = on(share)
    at = (px, py, climb(share))
    w.set(cub(0.235), at, 0, move='cub', late=0.62, fine=1.9)
    w.pivot('cub', at)
    w.route = [(a, b, float(climb(i / (len(WAY) - 1)))) for i, (a, b) in enumerate(WAY)]

    leaf = [paint(f'needles{i}', v, 0.14, 40) for i, v in enumerate(('#23896f', '#1a7462', '#2f9b78'))]
    rng = np.random.default_rng(3)
    grove = [(-0.735, 0.225, 0.15), (-0.665, 0.285, 0.18), (-0.590, 0.265, 0.14), (-0.520, 0.310, 0.17), (-0.440, 0.285, 0.13), (-0.385, 0.340, 0.16), (-0.300, 0.330, 0.13), (-0.245, 0.375, 0.15), (-0.775, 0.095, 0.13), (-0.800, -0.040, 0.14), (-0.745, -0.115, 0.11),
             (0.285, 0.330, 0.14), (0.350, 0.375, 0.17), (0.430, 0.330, 0.14), (0.500, 0.375, 0.18), (0.575, 0.315, 0.15), (0.650, 0.340, 0.17), (0.715, 0.255, 0.14), (0.775, 0.170, 0.16), (0.800, 0.060, 0.12), (0.600, 0.215, 0.12), (0.560, 0.060, 0.13), (0.630, -0.005, 0.16), (0.700, -0.070, 0.12), (-0.110, 0.045, 0.12), (-0.050, 0.085, 0.10), (-0.180, 0.095, 0.11)]
    for i, (px, py, tall) in enumerate(grove):
        px, py = px + rng.uniform(-0.012, 0.012), py + rng.uniform(-0.012, 0.012)
        w.set(spruce(tall, leaf[i % 3]), (px, py, high(px, py)), rng.uniform(0, TAU), late=0.28 + 0.012 * i)
    beds = [(-0.500, -0.600, 0.095), (-0.445, -0.640, 0.080), (-0.540, -0.535, 0.075), (-0.395, -0.605, 0.070), (-0.620, -0.460, 0.085), (-0.665, -0.405, 0.070), (-0.575, -0.420, 0.065), (0.440, -0.640, 0.092), (0.500, -0.632, 0.078), (0.395, -0.590, 0.072), (0.705, -0.400, 0.088), (0.735, -0.335, 0.074), (0.690, -0.330, 0.066), (0.345, -0.330, 0.070), (0.400, -0.300, 0.082), (0.450, -0.345, 0.066), (-0.030, -0.385, 0.072), (0.030, -0.355, 0.080), (0.075, -0.395, 0.066), (-0.500, -0.215, 0.070), (-0.560, -0.185, 0.078)]
    for i, (px, py, tall) in enumerate(beds):
        tulip(w, (px, py, high(px, py)), tall, (rng.uniform(-0.014, 0.014), rng.uniform(-0.012, 0.004)), rng.uniform(0, TAU), 0.40 + 0.012 * i)
    compass(w, (*STONE, high(*STONE) + 0.012), 0.108)
    px, py = TREE
    bench = apricot(w, (px, py, high(px, py)), 0.300)
    px, py = px - 0.030, py - 0.095
    w.set(bench, (px, py, high(px, py)), math.radians(-6), late=0.50, fine=1.3)
    white = paint('cloud', '#ffffff', 0.02, glow=0.06, night=0.03)
    for i, balls in enumerate(([(-0.075, 0, 0, 0.040), (-0.020, 0, 0.022, 0.056), (0.045, 0, 0.008, 0.046), (0.092, 0, -0.006, 0.030)], [(-0.060, 0, 0, 0.034), (0.0, 0, 0.016, 0.046), (0.058, 0, 0.0, 0.034)])):
        at = ((-0.385, 0.565, 0.560), (0.560, 0.520, 0.520))[i]
        w.set([blob('cloud', balls, white, 2, 80, 420)], at, 0, late=0.7, foot=(at[0], at[1], 0.2), fine=0.6)
    w.stand.update(moon=((9, 9, 0), 0))
    w.evening.update(moon=(w.pivots['sun'][:3], 0), sun=((9, 9, 0), 0))
    w.moon = 1.25
    return w
