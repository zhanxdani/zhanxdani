"""
Pult: a television station at the bottom of the sea. One octopus runs all of it, as one person with a laptop runs several
channels: an arm for the scissors, one for the faders, one for the coffee. Only one thing it leaves alone. Whether a clip
goes out is up to the visitor, who has a telephone with a button on it, and nothing is on the air until that is pressed.
"""
import math
import os
import bmesh
import numpy as np
from mathutils import Matrix, Vector
from ground import EDGE, dots, fbm, grid, lin, mix, step
from little import TAU, Charts, World, ball, blob, box, cyl, land, lathe, limb, loft, metal, new_object, paint, painted, plate, sheet, slabs, spline, text, torus, tube

FONT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'fonts', 'Righteous.ttf')
FLOOR = 0.10
# the round stage and how high it is; where the octopus sits; the telephone, which way it is turned and how far it leans back
STAGE, DECK = 0.500, 0.034
SITS = (0.0, 0.020)
PHONE, AWAY, LEAN = (0.395, -0.215), math.radians(-14), math.radians(13)
WIDE, TALL = 0.250, 0.455
# the clip on it: its middle above the foot of the telephone, how wide and how high
CLIP = (0.2775, 0.196, 0.294)
# for a look at it: with the second clip on the big screen
ON_AIR = False
# the big screen over the octopus
SCREEN = (0.0, 0.575, 0.672)
# how far the way of the fish leans toward the visitor
TILT = math.radians(29)


def ground():
    """Sand at the bottom of a warm sea, with the light of the waves dancing on it."""
    x, y = grid(820)
    r = np.hypot(x, y)
    k = step(EDGE - 0.07, EDGE - 0.004, r)
    n1, n2, n3 = fbm(x * 7, y * 7, 41, 4), fbm(x * 40, y * 40, 42, 3), fbm(x * 2.6, y * 2.6, 43, 3)
    ripple = np.sin((y + 0.05 * np.sin(x * 7) + 0.06 * n1) * 88)
    out = step(STAGE - 0.02, STAGE + 0.10, r)
    h = FLOOR + (0.034 * (n3 - 0.35) + 0.030 * step(0.62, 0.84, r) + 0.0022 * ripple) * out
    h = h * (1 - k) + 0.085 * k
    c = mix(lin('#f0dba6'), lin('#dcbf86'), step(0.35, 0.7, n1))
    c = mix(c, lin('#c9ab74'), step(0.2, 0.9, ripple) * 0.35)
    # deeper water where it is further out
    c = mix(c, lin('#4fb3b4'), step(0.50, 0.90, r + 0.10 * (n1 - 0.5)) * 0.62)
    c = c * (0.90 + 0.20 * n2)[..., None]
    # what the waves do to the light: a net of bright lines
    u, v = x + 0.035 * np.sin(y * 19 + 1.2), y + 0.035 * np.sin(x * 17)
    net = np.abs(np.sin(u * 21 + 1.6 * np.sin(v * 9)) + np.sin(v * 24 + 1.6 * np.sin(u * 11 + 1)))
    c = mix(c, np.array([0.93, 1.0, 0.94]), step(0.26, 0.02, net) * 0.55 * out)
    c = mix(c, lin('#fff3d8'), dots(x, y, 60, 3, 0.08, 0.20) * out)
    c = mix(c, lin('#ff9d7c'), dots(x + 2, y, 44, 8, 0.05, 0.20) * out)
    return x, y, r, h, c


# ---------- flat things: what is on the screens

def flat(name, shapes, mat, y=0.0):
    """Shapes without a thickness that face the visitor: outlines in (x, z), counted against the clock."""
    bm = bmesh.new()
    ch = Charts(bm)
    for ring in shapes:
        o = ch.page()
        vs = [bm.verts.new((a, y, b)) for a, b in ring]
        ch.lay(bm.faces.new(vs), {v: o + Vector(p) for v, p in zip(vs, ring)})
    bm.normal_update()
    return new_object(name, bm, mat, 20)


def rect(x, z, w, h):
    return [(x - w / 2, z - h / 2), (x + w / 2, z - h / 2), (x + w / 2, z + h / 2), (x - w / 2, z + h / 2)]


def round_(x, z, rx, rz=None, n=16, a=0.0, b=TAU):
    rz = rx if rz is None else rz
    full = abs(b - a) > TAU - 1e-3
    return [(x + math.cos(t) * rx, z + math.sin(t) * rz) for t in (a + (b - a) * i / (n if full else n - 1) for i in range(n))]


def pill(x, z, w, h, r, n=5):
    return [(x + p * (w / 2 - r) + math.cos(a) * r, z + q * (h / 2 - r) + math.sin(a) * r) for p, q, a0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)) for a in (math.radians(a0 + 90 * i / (n - 1)) for i in range(n))]


def lit(hue, much=1.0):
    """What a screen shows shines by itself, a little by day and more after dark."""
    return paint(f'lit{hue}{much}', hue, 0.0, glow=0.22 * much, night=1.05 * much)


STEP = 0.0007


def stack(*layers):
    """Pictures are laid one over the other: each layer is a colour and its shapes."""
    return [flat('picture', shapes, lit(hue) if isinstance(hue, str) else hue, -STEP * (i + 1)) for i, (hue, shapes) in enumerate(layers)]


def octopus_face(k, x=0.0, z=0.0):
    legs = [round_(x + k * (-0.62 + 0.31 * i), z - 0.52 * k, 0.150 * k, 0.30 * k, 10) for i in range(5)]
    return (('#f2603d', legs), ('#ff7350', [round_(x, z + 0.18 * k, 0.72 * k, 0.70 * k, 20)]), ('#ffffff', [round_(x - 0.27 * k, z + 0.08 * k, 0.19 * k, 0.21 * k, 12), round_(x + 0.27 * k, z + 0.08 * k, 0.19 * k, 0.21 * k, 12)]),
            ('#1b1420', [round_(x - 0.24 * k, z + 0.05 * k, 0.10 * k, 0.12 * k, 10), round_(x + 0.24 * k, z + 0.05 * k, 0.10 * k, 0.12 * k, 10)]))


def cat_on_a_bus(k, x=0.0, z=0.0):
    ear = lambda s: [(x + (s * 0.30 - 0.13) * k, z + 0.36 * k), (x + (s * 0.30 + 0.13) * k, z + 0.36 * k), (x + s * 0.36 * k, z + 0.66 * k)]
    return (('#e8432e', [pill(x, z, 2.3 * k, 1.55 * k, 0.22 * k)]), ('#bfeaf5', [pill(x, z + 0.24 * k, 1.05 * k, 0.86 * k, 0.12 * k), pill(x - 0.86 * k, z + 0.28 * k, 0.40 * k, 0.70 * k, 0.09 * k), pill(x + 0.86 * k, z + 0.28 * k, 0.40 * k, 0.70 * k, 0.09 * k)]),
            ('#e58a2a', [ear(-1), ear(1)]), ('#f7a13d', [round_(x, z + 0.16 * k, 0.40 * k, 0.33 * k, 16)]), ('#1b1420', [round_(x - 0.15 * k, z + 0.20 * k, 0.055 * k, 0.08 * k, 8), round_(x + 0.15 * k, z + 0.20 * k, 0.055 * k, 0.08 * k, 8), round_(x - 0.66 * k, z - 0.80 * k, 0.24 * k, n=14), round_(x + 0.66 * k, z - 0.80 * k, 0.24 * k, n=14)]),
            ('#ffe9a8', [rect(x, z - 0.42 * k, 2.3 * k, 0.12 * k)]))


def picture(kind, w, h):
    """What runs on a channel."""
    k, all_ = min(w, h) / 2, rect(0, 0, w, h)
    if kind == 'cat':
        return stack(('#ffe08a', [all_]), *cat_on_a_bus(0.70 * k, 0, 0.05 * k))
    if kind == 'octopus':
        return stack(('#0f5f7a', [all_]), *octopus_face(0.92 * k, 0, -0.02 * k))
    if kind == 'wave':
        n = 15
        bars = [rect(-w * 0.42 + w * 0.84 * i / (n - 1), 0, w * 0.030, h * (0.12 + 0.62 * abs(math.sin(i * 1.9) * math.cos(i * 0.55 + 0.4)))) for i in range(n)]
        return stack(('#0d1518', [all_]), ('#35d6d9', bars))
    if kind == 'bars':
        hues = ('#f5f1e4', '#f3cf2f', '#35cfd6', '#4ec25a', '#d14fc4', '#e2402f', '#2f5fd0')
        return stack(*[(c, [rect(-w / 2 + w * (i + 0.5) / 7, 0, w / 7, h)]) for i, c in enumerate(hues)])
    if kind == 'hill':
        return stack(('#8fd8f0', [all_]), ('#ffd34d', [round_(0.24 * w, 0.20 * h, 0.13 * h * 1.3, n=16)]), ('#2f8f72', [[(-w / 2, -h / 2), (w * 0.22, -h / 2), (-w * 0.16, h * 0.26)]]), ('#1f6f5f', [[(-w * 0.14, -h / 2), (w / 2, -h / 2), (w / 2, -h * 0.24), (w * 0.20, h * 0.10)]]))
    if kind == 'play':
        return stack(('#0e7f93', [all_]), ('#ffffff', [[(-0.32 * k, -0.45 * k), (0.52 * k, 0), (-0.32 * k, 0.45 * k)]]))
    if kind == 'chart':
        up = [(-0.38, -0.24), (-0.18, -0.10), (0.0, -0.16), (0.20, 0.12), (0.36, 0.30)]
        line = []
        for (a, b), (c, d) in zip(up, up[1:]):
            e = Vector((-(d - b) * h, (c - a) * w)).normalized() * 0.016
            line.append([(a * w + e.x, b * h + e.y)[::1], (a * w - e.x, b * h - e.y), (c * w - e.x, d * h - e.y), (c * w + e.x, d * h + e.y)])
        return stack(('#1a1230', [all_]), ('#8a5cf0', [rect(a * w, (b * h - h / 2) / 2, w * 0.10, b * h + h / 2) for a, b in up]), *[('#5be08a', [one]) for one in line])
    if kind == 'rocket':
        body = [(-0.20 * k, -0.42 * k), (0.20 * k, -0.42 * k), (0.24 * k, 0.12 * k), (0.0, 0.72 * k), (-0.24 * k, 0.12 * k)]
        return stack(('#2a1f5c', [all_]), ('#ffd34d', [round_(a * w, b * h, 0.018 * w, n=8) for a, b in ((-0.36, 0.30), (0.34, 0.22), (-0.30, -0.22), (0.38, -0.30), (0.16, 0.40))]), ('#ff8a3d', [[(-0.13 * k, -0.44 * k), (0.0, -0.84 * k), (0.13 * k, -0.44 * k)]]), ('#e2402f', [[(-0.20 * k, -0.42 * k), (-0.02 * k, -0.16 * k), (-0.20 * k, 0.02 * k), (-0.44 * k, -0.50 * k)], [(0.20 * k, -0.42 * k), (0.44 * k, -0.50 * k), (0.20 * k, 0.02 * k), (0.02 * k, -0.16 * k)]]), ('#f5f1e4', [body]), ('#35cfd6', [round_(0, 0.14 * k, 0.12 * k, n=12)]))
    # a pizza, for the cook upstairs
    return stack(('#0e7f93', [all_]), ('#e0a04a', [round_(0, 0, 0.80 * k, n=20)]), ('#f7c948', [round_(0, 0, 0.68 * k, n=20)]), ('#d9402c', [round_(a * k, b * k, 0.14 * k, n=10) for a, b in ((-0.30, 0.26), (0.28, 0.32), (0.02, -0.06), (-0.34, -0.26), (0.32, -0.24))]))


def moved(parts, m):
    """Moves parts for good."""
    for ob in parts:
        ob.data.transform(m @ ob.matrix_basis)
        ob.matrix_basis.identity()
    return parts


def clip(kind, w, h):
    """A short film, on its feet: a picture, the words that run along at the bottom, and how far it has got."""
    k = w / 2
    if kind == 'octopus':
        parts = stack(('#16808f', [rect(0, 0, w, h)]), ('#2fb5bd', [round_(0, 0.02 * h, 0.86 * k, n=24)]), *octopus_face(0.86 * k, 0, 0.06 * h))
    else:
        parts = stack(('#ffcf57', [rect(0, 0, w, h)]), ('#6b7480', [rect(0, -0.31 * h, w, 0.38 * h)]), *cat_on_a_bus(0.66 * k, 0, 0.045 * h))
    y = -STEP * 9
    parts.append(flat('words', [pill(-0.02 * w, -0.255 * h, 0.64 * w, 0.070 * h, 0.012)], lit('#5fd4da'), y))
    parts.append(flat('words', [pill(0.02 * w, -0.345 * h, 0.76 * w, 0.070 * h, 0.012)], lit('#ffffff'), y))
    parts.append(flat('bar', [rect(0, -0.440 * h, 0.86 * w, 0.010 * h)], lit('#cfd8da'), y))
    parts.append(flat('bar', [rect(-0.15 * w, -0.440 * h, 0.56 * w, 0.012 * h), round_(0.13 * w, -0.440 * h, 0.016 * h, n=10)], lit('#ffffff'), y - STEP))
    back = flat('back', [[(a, b) for a, b in reversed(rect(0, 0, w, h))]], paint('case', '#1a1f24', 0.04), 0.0004)
    return [*parts, back]


# ---------- the station

def television(w, at, turn, wide, high, deep, hue, kind, late, legs=False, aerial=0.09, tilt=0.0):
    """An old set, as the diner upstairs would have one."""
    case, dark, brass, cream = paint(f'set{hue}', hue, 0.07, 40), paint('case', '#1a1f24', 0.04), metal('brass', '#d9a545'), paint('cream', '#f4e7c5', 0.04)
    parts = [loft('set', [(-deep / 2, wide * 0.965, high * 0.955, 0.016), (-deep / 2 + 0.010, wide, high, 0.022), (deep * 0.12, wide, high, 0.022), (deep / 2, wide * 0.70, high * 0.70, 0.020)], case, 3)]
    parts[0].location.z = high / 2
    y = -deep / 2
    sw, sh, cx, cz = wide * 0.665, high * 0.735, -wide * 0.115, high * 0.505
    parts.append(slabs('bezel', [(cx, y + 0.001, cz, sw + 0.020, sh + 0.020, 0.006)], cream))
    shown = picture(kind, sw, sh)
    parts += moved(shown, Matrix.Translation((cx, y - 0.0052, cz)))
    kx = wide * 0.385
    for i in range(2):
        n = cyl('knob', 0.0135, 0.010, brass if i == 0 else cream, 10, 0.002)
        n.rotation_euler, n.location = (math.pi / 2, 0, 0), (kx, y + 0.001, cz + sh * (0.34 - 0.24 * i))
        parts.append(n)
    parts.append(slabs('grille', [(kx, y + 0.001, cz - sh * (0.12 + 0.105 * i), wide * 0.105, sh * 0.050, 0.0018) for i in range(4)], dark))
    if aerial:
        for s in (-1, 1):
            parts.append(limb('aerial', (0, 0.01, high - 0.004), (s * aerial * 0.72, 0.012, high + aerial), 0.0026, brass, sides=5))
            b = ball('tip', 0.0070, paint('tomato', '#e2402f', 0.03, glow=0.05, night=1.0), 8, 6)
            b.location = (s * aerial * 0.72, 0.012, high + aerial)
            parts.append(b)
        h = ball('base', 0.020, dark, 10, 6, 0.5)
        h.location = (0, 0.01, high)
        parts.append(h)
    if legs:
        for sx in (-1, 1):
            for sy in (-1, 1):
                parts.append(limb('leg', (sx * wide * 0.36, sy * deep * 0.26, 0.012), (sx * wide * 0.44, sy * deep * 0.34, -0.045), 0.0062, brass, 0.0040, 6))
    if tilt:
        moved(parts, Matrix.Rotation(tilt, 4, 'Y'))
    w.set(parts, at, turn, late=late, fine=1.25)


def stage(w):
    """The round floor, with the three rings that the app counts the week in."""
    dark, rim, foot = paint('deck', '#24343d', 0.10, 40), metal('rim', '#3fb9bd'), paint('deck foot', '#2f3d45', 0.08, 40)
    z = FLOOR
    w.add(lathe('deck', [(STAGE + 0.022, -0.030), (STAGE + 0.022, DECK - 0.016), (STAGE + 0.010, DECK - 0.004)], foot, 72, 40), (0, 0, z), late=0.10)
    w.add(lathe('deck rim', [(STAGE + 0.010, DECK - 0.004), (STAGE + 0.004, DECK + 0.003), (STAGE - 0.010, DECK + 0.003), (STAGE - 0.014, DECK)], rim, 72, 40), (0, 0, z), late=0.10)
    w.add(lathe('deck top', [(STAGE - 0.014, DECK), (0.25, DECK), (0, DECK)], dark, 64, 40), (0, 0, z), late=0.10)

    def band(r0, r1, a, b, mat, up):
        bm = bmesh.new()
        ch = Charts(bm)
        n = max(3, round(64 * abs(b - a) / TAU))
        o = ch.page()
        rows = []
        for i in range(n + 1):
            t = a + (b - a) * i / n
            rows.append([(bm.verts.new((math.cos(t) * r, math.sin(t) * r, up)), o + Vector((r * (t - a), r - r0))) for r in (r0, r1)])
        for one, two in zip(rows, rows[1:]):
            four = [one[0], one[1], two[1], two[0]]
            ch.lay(bm.faces.new([v[0] for v in four]), dict(four))
        bm.normal_update()
        return new_object('ring', bm, mat, 20)
    parts = []
    # they fill up from the front, round to the right
    for (r0, r1), hue, dim, share in (((0.418, 0.462), '#2fd0d6', '#164a50', 0.80), ((0.362, 0.406), '#9a6bff', '#34285a', 0.62), ((0.306, 0.350), '#6be08c', '#1f4a30', 0.45)):
        a = -math.pi / 2 - math.radians(62)
        bright = paint(f'ring{hue}', hue, 0.0, glow=0.30, night=0.80)
        parts.append(band(r0, r1, a, a + TAU, paint(f'ring{dim}', dim, 0.03), DECK + 0.0008))
        parts.append(band(r0, r1, a, a + TAU * share, bright, DECK + 0.0020))
        for t in (a, a + TAU * share):
            m = (r0 + r1) / 2
            c = lathe('ring end', [((r1 - r0) / 2, DECK + 0.0020), (0, DECK + 0.0021)], bright, 14, 20)
            c.location = (math.cos(t) * m, math.sin(t) * m, 0)
            parts.append(c)
    w.set(parts, (0, 0, z), 0, late=0.14)


def film(w):
    """The film as it was shot, off its reel and through the scissors."""
    dark, hole = paint('film', '#23201f', 0.05), paint('hole', '#f7efd9', 0.0, glow=0.05, night=0.3)
    way = [Vector(p) for p in spline([(-0.455, 0.030, 0.330), (-0.500, -0.120, 0.300), (-0.420, -0.270, 0.270), (-0.250, -0.335, 0.262), (-0.060, -0.340, 0.272), (0.110, -0.315, 0.290), (0.235, -0.255, 0.300)], 6)]
    high = 0.066
    bm, frames = bmesh.new(), {}
    ch = Charts(bm)
    o, go = ch.page(), 0.0
    rows = []
    for i, p in enumerate(way):
        go += (p - way[i - 1]).length if i else 0
        rows.append([(bm.verts.new(p + Vector((0, 0, high * (q - 0.5)))), o + Vector((go, high * q))) for q in (0, 1)])
    for one, two in zip(rows, rows[1:]):
        four = [one[0], two[0], two[1], one[1]]
        ch.lay(bm.faces.new([v[0] for v in four]), dict(four))
    bm.normal_update()
    parts = [new_object('film', bm, dark, 60)]
    # pictures and holes, laid on its front, as far apart as the way is long
    length = np.r_[0, np.cumsum([(b - a).length for a, b in zip(way, way[1:])])]
    at = lambda s: Vector([float(np.interp(s, length, [p[i] for p in way])) for i in range(3)])
    hues = ('#ffd56b', '#ff8a66', '#7fd7de', '#c7a6ff', '#9be08a')
    pics, holes = {h: [] for h in hues}, []
    n = int(length[-1] / 0.058)
    for i in range(n):
        s = length[-1] * (i + 0.5) / n
        a, b = at(s - 0.0225), at(s + 0.0225)
        out = Vector((b - a)).cross(Vector((0, 0, 1))).normalized() * 0.0012
        pics[hues[i % len(hues)]].append([a + out + Vector((0, 0, -0.0185)), b + out + Vector((0, 0, -0.0185)), b + out + Vector((0, 0, 0.0185)), a + out + Vector((0, 0, 0.0185))])
        for j in range(3):
            a, b = at(s + 0.0193 * (j - 1) - 0.0045), at(s + 0.0193 * (j - 1) + 0.0045)
            for z in (-0.0262, 0.0262):
                holes.append([a + out + Vector((0, 0, z - 0.0034)), b + out + Vector((0, 0, z - 0.0034)), b + out + Vector((0, 0, z + 0.0034)), a + out + Vector((0, 0, z + 0.0034))])
    for quads, mat in [(v, paint(f'frame{h}', h, 0.05, 60, glow=0.05, night=0.5)) for h, v in pics.items()] + [(holes, hole)]:
        bm = bmesh.new()
        ch = Charts(bm)
        for q in quads:
            o = ch.page()
            vs = [bm.verts.new(p) for p in q]
            u = (q[1] - q[0]).length
            v = (q[3] - q[0]).length
            ch.lay(bm.faces.new(vs), dict(zip(vs, (o, o + Vector((u, 0)), o + Vector((u, v)), o + Vector((0, v))))))
        bm.normal_update()
        parts.append(new_object('frames', bm, mat, 20))
    w.set(parts, (0, 0, 0), 0, foot=(-0.30, -0.20, FLOOR), late=0.60, fine=0.9)
    # the reel that it comes from, on a stand
    brass, tin = metal('brass', '#d9a545'), metal('tin', '#c9d3d6')
    reel = []
    for y in (-0.018, 0.018):
        ring = torus('reel', 0.098, 0.0060, tin, 28, 6)
        ring.rotation_euler, ring.location = (math.pi / 2, 0, 0), (0, y, 0)
        reel.append(ring)
        for i in range(5):
            a = TAU * i / 5 + 0.3
            reel.append(limb('spoke', (0, y, 0), (math.cos(a) * 0.096, y, math.sin(a) * 0.096), 0.0085, tin, 0.0060, 6))
    roll = cyl('roll', 0.070, 0.032, dark, 24)
    roll.rotation_euler, roll.location = (math.pi / 2, 0, 0), (0, 0.016, 0)
    hub = cyl('hub', 0.020, 0.052, brass, 12, 0.002)
    hub.rotation_euler, hub.location = (math.pi / 2, 0, 0), (0, 0.026, 0)
    reel += [roll, hub]
    moved(reel, Matrix.Rotation(math.radians(52), 4, 'Z'))
    w.set(reel, (-0.440, 0.105, FLOOR + DECK + 0.205), 0, foot=(-0.44, 0.105, FLOOR), late=0.46, fine=1.1)
    w.set([limb('stand', (0, 0.0, 0.205), (0.030, 0.030, 0.0), 0.0075, paint('case', '#1a1f24', 0.04), 0.0095, 7), limb('stand', (0, 0.0, 0.205), (-0.045, 0.020, 0.0), 0.0075, paint('case', '#1a1f24', 0.04), 0.0095, 7), limb('stand', (0, 0.0, 0.205), (0.0, -0.050, 0.0), 0.0075, paint('case', '#1a1f24', 0.04), 0.0095, 7)], (-0.440, 0.105, FLOOR + DECK), 0, late=0.42)


def scissors(w):
    """Large ones, which come up from below: each half moves by itself."""
    steel, grip = metal('steel', '#dfe8ea'), paint('grip', '#19b3bc', 0.05, 40, glow=0.03, night=0.3)
    at, open_ = (-0.112, -0.352, 0.232), math.radians(17)
    for i, s in enumerate((-1, 1)):
        blade = [(-0.0035 * s, -0.012), (0.0105 * s, 0.000), (0.0110 * s, 0.020), (0.0060 * s, 0.085), (-0.0025 * s, 0.118), (-0.0035 * s, 0.060)]
        if s > 0:
            blade = blade[::-1]
        parts = [plate('blade', blade[::-1], 0.0032, steel, 0.0)]
        handle = [(0.0, -0.004), (-0.012 * s, -0.030), (-0.016 * s, -0.052)]
        parts.append(tube('shank', [(x, 0.0016, z) for x, z in handle], 0.0060, grip, 7, caps=True))
        loop = torus('loop', 0.0205, 0.0062, grip, 18, 7)
        loop.rotation_euler, loop.location = (math.pi / 2, 0, 0), (-0.024 * s, 0.0016, -0.071)
        parts.append(loop)
        if s > 0:
            screw = cyl('screw', 0.0060, 0.0060, metal('brass', '#d9a545'), 10, 0.001)
            screw.rotation_euler, screw.location = (math.pi / 2, 0, 0), (0, -0.0005, 0)
            parts.append(screw)
        moved(parts, Matrix.Scale(1.22, 4) @ Matrix.Translation((0, -0.0040 if s > 0 else 0.0, 0)) @ Matrix.Rotation(open_ * s, 4, 'Y'))
        w.set(parts, at, 0, move=f'blade{i}', foot=(-0.11, -0.25, FLOOR), late=0.66, fine=1.6)
        w.pivot(f'blade{i}', at)
    w.mark('snip', at)
    return at


# ---------- who runs it

def octopus(w, holds):
    """It has a hand for everything, and headphones on."""
    skin, pale, spot, dark = paint('skin', '#ff7350', 0.09, 24, glow=0.02), paint('sucker', '#ffd2b8', 0.04), paint('freckle', '#e4532f', 0.06), paint('ink', '#1b1420', 0.0)
    x0, y0 = SITS
    z0 = FLOOR + DECK
    root = Vector((x0, y0, z0 + 0.105))
    body = blob('body', [(0, 0, 0.105, 0.098), (0, -0.01, 0.165, 0.092), (0.055, 0, 0.075, 0.066), (-0.055, 0, 0.075, 0.066), (0, 0.055, 0.075, 0.066), (0, -0.055, 0.080, 0.062)], skin, 2, 80, 500)
    w.set([body], (x0, y0, z0), 0, late=0.50)
    cups = []
    for i, (points, r0, r1) in enumerate(holds):
        pts = [Vector(p) for p in points]
        line = [Vector(p) for p in spline([tuple(p) for p in pts], 6)]
        n = len(line) - 1
        r = lambda t, a=r0, b=r1: a + (b - a) * t ** 0.85
        w.add(tube('arm', line, r, skin, 9, caps=True), foot=tuple(root), late=0.54 + 0.012 * i, fine=1.0)
        # a row of suckers on the side that looks at the visitor and down
        go = np.r_[0, np.cumsum([(b - a).length for a, b in zip(line, line[1:])])]
        s = 0.05
        while s < go[-1] - 0.006:
            t = s / go[-1]
            q = min(n - 1, int(np.searchsorted(go, s) - 1))
            k = (s - go[q]) / max(1e-6, go[q + 1] - go[q])
            p, d = line[q].lerp(line[q + 1], k), (line[q + 1] - line[q]).normalized()
            under = Vector((0, -0.62, -0.62))
            under = (under - d * under.dot(d)).normalized()
            side = d.cross(under)
            rr = r(t)
            for e in (-1, 1):
                out = (under + side * 0.42 * e).normalized()
                cups.append((p + out * rr * 0.985, out, rr * 0.33))
            s += max(0.0105, rr * 0.92)
    bm = bmesh.new()
    ch = Charts(bm)
    for p, out, r in cups:
        o = ch.page()
        u = out.orthogonal().normalized()
        v = out.cross(u)
        ring = [(p + (u * math.cos(a) + v * math.sin(a)) * r, o + Vector((math.cos(a), math.sin(a))) * r) for a in (TAU * i / 7 for i in range(7))]
        tip = (bm.verts.new(p + out * r * 0.45), o)
        vs = [(bm.verts.new(q), uv) for q, uv in ring]
        for i in range(7):
            three = [vs[i], vs[(i + 1) % 7], tip]
            ch.lay(bm.faces.new([a[0] for a in three]), dict(three))
    bm.normal_update()
    w.add(new_object('suckers', bm, pale, 70), foot=tuple(root), late=0.60, fine=0.7)

    # its head nods along with what it hears
    at = (x0, y0, z0 + 0.170)
    head = [blob('head', [(0, 0.030, 0.205, 0.148), (0, 0.048, 0.270, 0.128), (0, -0.004, 0.090, 0.108), (-0.060, -0.004, 0.120, 0.078), (0.060, -0.004, 0.120, 0.078)], skin, 3, 80, 1300)]
    white, gleam, blush = paint('eye white', '#fffdf5', 0.0, glow=0.04, night=0.25), paint('gleam', '#ffffff', 0.0, glow=0.4, night=1.0), paint('blush', '#ffa58c', 0.0)
    for s in (-1, 1):
        e = Vector((s * 0.061, -0.092, 0.118))
        o = ball('eye', 0.046, white, 16, 11)
        o.location = e
        look = Vector((-s * 0.10, -1, -0.02)).normalized()
        p = lathe('pupil', [(0.0270, 0.0), (0.0200, 0.0075), (0, 0.0102)], dark, 16, 70)
        p.rotation_euler = look.to_track_quat('Z', 'Y').to_euler()
        p.location = e + look * 0.0375
        head += [o, p]
        for (a, b), r in (((0.0095, 0.0110), 0.0082), ((-0.0100, -0.0090), 0.0042)):
            g = ball('gleam', r, gleam, 8, 6, 0.5)
            g.rotation_euler = look.to_track_quat('Z', 'Y').to_euler()
            g.location = e + look * 0.0470 + Vector((a, 0, b))
            head.append(g)
        # a lid, for whoever has been up since four
        lid = lathe('lid', [(0.0495 * math.cos(math.radians(v)), 0.0495 * math.sin(math.radians(v))) for v in (50, 60, 70, 80, 89)], skin, 16, 80)
        lid.rotation_euler, lid.location = (math.radians(-8), 0, 0), e
        head.append(lid)
        c = ball('blush', 0.020, blush, 10, 6, 0.6)
        c.location = (s * 0.098, -0.078, 0.070)
        head.append(c)
    head.append(tube('smile', [(x, -0.112 + 5.0 * x * x, z) for x, z in ((-0.043, 0.066), (-0.026, 0.050), (0, 0.043), (0.026, 0.050), (0.043, 0.066))], 0.0050, dark, 6, caps=True))
    for x, y, z, r in ((-0.070, -0.075, 0.270, 0.0140), (-0.035, -0.090, 0.300, 0.0100), (0.050, -0.092, 0.285, 0.0125), (0.090, -0.060, 0.250, 0.0090), (0.010, -0.080, 0.335, 0.0085)):
        n = (Vector((x, y - 0.03, z - 0.215))).normalized()
        f = ball('freckle', r, spot, 9, 5, 0.35)
        f.rotation_euler = n.to_track_quat('Z', 'Y').to_euler()
        f.location = Vector((0, 0.036, 0.222)) + n * 0.1480
        head.append(f)
    teal, pad, brass = paint('headphones', '#19b3bc', 0.05, 40, glow=0.03, night=0.35), paint('case', '#1a1f24', 0.04), metal('brass', '#d9a545')
    band = [(-0.146, 0.004, 0.150), (-0.166, 0.022, 0.240), (-0.128, 0.044, 0.352), (0.0, 0.054, 0.408), (0.128, 0.044, 0.352), (0.166, 0.022, 0.240), (0.146, 0.004, 0.150)]
    head.append(tube('band', spline(band, 5), 0.0115, teal, 8))
    for s in (-1, 1):
        for r, long, mat, out in ((0.040, 0.020, pad, 0.118), (0.046, 0.026, teal, 0.136), (0.020, 0.006, brass, 0.161)):
            c = cyl('cup', r, long, mat, 18, 0.005 if long > 0.01 else 0.001)
            c.rotation_euler, c.location = (0, s * math.pi / 2, 0), (s * out, 0.000, 0.142)
            head.append(c)
    boom = [(-0.150, -0.020, 0.118), (-0.138, -0.082, 0.068), (-0.092, -0.126, 0.036), (-0.050, -0.140, 0.030)]
    head.append(tube('boom', spline(boom, 4), 0.0038, pad, 6, caps=True))
    m = ball('microphone', 0.0135, pad, 10, 7)
    m.location = boom[-1]
    head.append(m)
    moved(head, Matrix.Scale(0.93, 4))
    w.set(head, at, 0, move='head', foot=(x0, y0, z0), late=0.56, fine=1.35)
    w.pivot('head', at)


def desk(w):
    """Faders, dials, and a needle for how loud it is."""
    at, turn = (-0.335, -0.110, FLOOR + DECK), math.radians(38)
    case, trim, dark, cream = paint('desk', '#2b3942', 0.06, 40), metal('rim', '#3fb9bd'), paint('case', '#1a1f24', 0.04), paint('cream', '#f4e7c5', 0.04)
    lean = math.radians(-32)
    top = []
    top.append(box('panel', (0.230, 0.125, 0.012), paint('panel', '#41535e', 0.05, 40), 0.003, 1))
    for i in range(6):
        x = -0.086 + 0.026 * i
        g = box('slot', (0.0045, 0.074, 0.0012), paint('slot', '#000000', 0.0), 0)
        g.location = (x, -0.010, 0.012)
        k = box('fader', (0.0165, 0.0125, 0.0100), (cream, paint('tomato', '#e2402f', 0.03, glow=0.05, night=1.0), cream, paint('mustard', '#f0b429', 0.03), cream, paint('grip', '#19b3bc', 0.05))[i], 0.002, 1)
        k.location = (x, -0.034 + 0.052 * abs(math.sin(i * 1.7 + 0.5)), 0.012)
        top += [g, k]
    for i, hue in enumerate(('#5be08a', '#5be08a', '#ffd34d', '#ff5a3d')):
        b = box('light', (0.014, 0.0095, 0.0035), lit(hue), 0)
        b.location = (0.090, -0.040 + 0.0155 * i, 0.012)
        top.append(b)
    for i in range(3):
        c = cyl('dial', 0.0115, 0.0110, trim, 12, 0.0015)
        c.location = (-0.080 + 0.040 * i, 0.046, 0.012)
        top.append(c)
    moved(top, Matrix.Translation((0, 0, 0.118)) @ Matrix.Rotation(-lean, 4, 'X'))
    body = loft('desk', [(0.0, 0.185, 0.070, 0.012, 0, 0.012), (0.070, 0.195, 0.078, 0.012, 0, 0.012), (0.112, 0.215, 0.100, 0.012, 0, 0.006)], case, 2, axis='Z')
    w.set([body, *top], at, turn, late=0.48, fine=1.25)


def telephone(w):
    """What the visitor has a say with."""
    case, edge, glass = paint('case', '#1a1f24', 0.04), metal('tin', '#c9d3d6'), paint('glass', '#0b0f12', 0.0, glow=0.01, night=0.06)
    base = Vector((*PHONE, FLOOR + DECK + 0.012))
    m = Matrix.Translation(base) @ Matrix.Rotation(AWAY, 4, 'Z') @ Matrix.Rotation(-LEAN, 4, 'X')
    body = plate('phone', pill(0, TALL / 2, WIDE, TALL, 0.036, 7), 0.024, edge, 0.004, seg=2)
    face = flat('glass', [pill(0, TALL / 2, WIDE - 0.012, TALL - 0.012, 0.031, 7)], case, -0.0006)
    screen = flat('screen', [pill(0, TALL / 2, WIDE - 0.026, TALL - 0.026, 0.025, 7)], glass, -0.0014)
    ear = flat('camera', [pill(0, TALL - 0.0235, 0.046, 0.0105, 0.0052, 4)], paint('ink', '#1b1420', 0.0), -0.0030)
    # while there is nothing to look at: the three rings, waiting
    z, cw, ch_ = CLIP
    wait = [flat('wait', [pill(0, z, cw, ch_, 0.010, 4)], paint('wait', '#1d262c', 0.0, glow=0.02, night=0.12), -0.0022)]
    for r, hue in ((0.050, '#2fd0d6'), (0.037, '#9a6bff'), (0.024, '#6be08c')):
        t = torus('wait ring', r, 0.0036, lit(hue, 0.6), 26, 5)
        t.rotation_euler, t.location = (math.pi / 2, 0, 0), (0, -0.0022, z)
        wait.append(t)
    # to send it back to the scissors
    grey = plate('mend', pill(-0.0795, 0.066, 0.052, 0.062, 0.026, 6), 0.007, paint('grey', '#4a565e', 0.03, glow=0.03, night=0.35), 0.0018, seg=1)
    grey.location.y = -0.0084
    icon = []
    white = paint('print', '#ffffff', 0.0, glow=0.20, night=1.5)
    for s in (-1, 1):
        a = Vector((-0.0795, 0.069))
        icon.append(tube('icon', [(a.x + s * 0.0070, -0.0092, a.y + 0.0170), (a.x - s * 0.0052, -0.0092, a.y - 0.0070)], 0.0014, white, 4))
        o = torus('icon', 0.0048, 0.0013, white, 10, 4)
        o.rotation_euler, o.location = (math.pi / 2, 0, 0), (a.x - s * 0.0078, -0.0092, a.y - 0.0110)
        icon.append(o)
    fixed = [body, face, screen, ear, *wait, grey, *icon]
    for ob in fixed:
        ob.data.transform(m @ ob.matrix_basis)
        ob.matrix_basis.identity()
        w.add(ob, foot=tuple(base), late=0.52, fine=1.25)
    # the button
    bx, bz, bw, bh = 0.0325, 0.066, 0.156, 0.062
    go = paint('approve', '#0fa6b8', 0.03, glow=0.24, night=0.85)
    parts = [plate('approve', pill(0, 0, bw, bh, 0.030, 8), 0.0160, go, 0.0035, seg=2)]
    parts[0].location.y = -0.0175
    t = text('word', 'APPROVE', 0.0295, white, FONT)
    t.location = (0, -0.0181, -0.0005)
    parts.append(t)
    at = m @ Vector((bx, 0, bz))
    moved(parts, Matrix.Rotation(AWAY, 4, 'Z') @ Matrix.Rotation(-LEAN, 4, 'X'))
    w.set(parts, tuple(at), 0, move='button', foot=tuple(base), late=0.58, fine=1.7)
    w.pivot('button', at, AWAY)
    into = (m.to_3x3() @ Vector((0, 1, 0))).normalized()
    w.mark('press', at + into * 0.0105)
    # two clips take turns: one waits here, the other is on the air
    at = m @ Vector((0, -0.0040, z))
    parts = moved(clip('octopus', cw, ch_), Matrix.Rotation(AWAY, 4, 'Z') @ Matrix.Rotation(-LEAN, 4, 'X'))
    w.set(parts, tuple(at), 0, move='clip0', foot=tuple(base), late=0.62, fine=1.7)
    w.pivot('clip0', at, AWAY)
    # that one is lit up there, upright
    x, y, z = SCREEN
    up = (x, y - 0.075, z)
    w.set(clip('cat', cw, ch_), up, 0, move='clip1', foot=(x, y, FLOOR), late=0.62, fine=1.7)
    w.pivot('clip1', up)
    if not ON_AIR:
        w.stand['clip1'] = ((9, 9, 0), 0)
    # its foot
    w.set([box('foot', (0.150, 0.090, 0.014), paint('desk', '#2b3942', 0.06, 40), 0.004, 1)], (base.x, base.y + 0.012, FLOOR + DECK), AWAY, late=0.50)
    b = m @ Vector((0, 0.022, 0.26))
    c = m @ Vector((0, 0.150, 0.0))
    w.add(limb('prop', tuple(b), (c.x, c.y, FLOOR + DECK), 0.0075, edge, sides=7), foot=tuple(base), late=0.50)
    w.mark('lean', (LEAN, 0, 0))


def big_screen(w):
    """Where a clip is seen once it has gone out."""
    x, y, z = SCREEN
    case, rim, dark = paint('big set', '#e8472f', 0.07, 40), metal('brass', '#d9a545'), paint('case', '#1a1f24', 0.04)
    wide, high, deep = 0.400, 0.330, 0.120
    parts = [loft('big set', [(-deep / 2, wide * 0.97, high * 0.965, 0.026), (-deep / 2 + 0.012, wide, high, 0.034), (deep * 0.1, wide, high, 0.034), (deep / 2, wide * 0.74, high * 0.74, 0.030)], case, 4)]
    f = -deep / 2
    parts.append(slabs('bezel', [(0, f + 0.001, 0, wide * 0.86, high * 0.855, 0.007)], dark))
    parts += moved(picture('bars', wide * 0.80, high * 0.785), Matrix.Translation((0, f - 0.0062, 0)))
    sign = pill(0, 0, 0.150, 0.046, 0.012, 4)
    b = plate('sign', sign, 0.014, dark, 0.002, seg=1)
    b.location = (0, f + 0.020, high / 2 + 0.028)
    t = text('on air', 'ON AIR', 0.031, paint('on air', '#ff4b33', 0.0, glow=0.75, night=5.0), FONT)
    t.location = (0, f + 0.0188, high / 2 + 0.028)
    parts += [b, t]
    for s in (-1, 1):
        parts.append(limb('aerial', (s * 0.105, 0, high / 2 - 0.004), (s * 0.185, 0.0, high / 2 + 0.105), 0.0034, rim, sides=6))
        q = ball('tip', 0.0095, paint('tomato', '#e2402f', 0.03, glow=0.05, night=1.0), 9, 7)
        q.location = (s * 0.185, 0, high / 2 + 0.105)
        parts.append(q)
    w.set(parts, (x, y, z), 0, foot=(x, y, FLOOR), late=0.44, fine=1.3)
    w.mark('screen', (x, y - deep / 2 - 0.0150, z))
    w.mark('fits', (high * 0.785 / CLIP[2], 0, 0))


# ---------- the sea

def coral(rng, tall, mat):
    out = []

    def grow(a, d, long, r, left):
        b = a + d * long
        out.append(limb('coral', a, b, r, mat, r * 0.80, 6))
        if left == 0:
            t = ball('bud', r * 0.98, mat, 7, 5)
            t.location = b
            out.append(t)
            return
        for i in range(3 if left > 1 else 2):
            a_ = rng.uniform(0, TAU)
            e = (d + Vector((math.cos(a_), math.sin(a_) * 0.7, 0.35)) * rng.uniform(0.45, 0.80)).normalized()
            grow(b, e, long * rng.uniform(0.62, 0.85), r * 0.74, left - 1)
    grow(Vector((0, 0, -0.01)), Vector((0, 0, 1)), tall * 0.36, tall * 0.085, 2)
    return out


def kelp(rng, tall, mat):
    out = []
    for i in range(4):
        a, wide, sway = rng.uniform(0, TAU), tall * rng.uniform(0.050, 0.070), rng.uniform(0, TAU)
        rows = []
        for j in range(9):
            t = j / 8
            c = Vector((math.cos(a) * 0.05 * t + math.sin(t * 6 + sway) * 0.022, math.sin(a) * 0.04 * t + math.cos(t * 5 + sway) * 0.014, tall * (0.7 + 0.1 * i) * t - 0.01))
            e = wide * math.sin(math.pi * min(1, 0.18 + 0.82 * t)) ** 0.7 + 0.001
            turn = sway + t * 2.2
            rows.append([c + Vector((math.cos(turn * 0.4), math.sin(turn * 0.4) * 0.5, 0)) * e * v for v in (-1, 1)])
        out.append(sheet('kelp', rows, mat))
    return out


def jelly(w, at, k, hue, late):
    bell, soft = paint(f'bell{hue}', hue, 0.05, 40, glow=0.14, night=0.85), paint(f'tail{hue}', hue, 0.0, glow=0.10, night=0.55)
    parts = [lathe('bell', [(0.52 * k, 0.02 * k), (0.60 * k, 0.0), (0.62 * k, 0.12 * k), (0.52 * k, 0.40 * k), (0.30 * k, 0.60 * k), (0, 0.67 * k)], bell, 16, 60)]
    for i in range(7):
        a = TAU * i / 7
        x, y = math.cos(a) * 0.40 * k, math.sin(a) * 0.40 * k
        parts.append(tube('tail', [(x, y, 0.04 * k), (x * 1.15 + 0.06 * k, y * 1.1, -0.40 * k), (x * 0.9 - 0.07 * k, y, -0.85 * k), (x * 1.05 + 0.05 * k, y, -1.25 * k)], 0.030 * k, soft, 4))
    w.set(parts, at, 0, foot=(at[0], at[1], FLOOR), late=late, fine=0.8)


def fish(k, hue, stripe, up):
    """Whoever is watching."""
    body, band, dark, white = paint(f'fish{hue}', hue, 0.05, 40, glow=0.03, night=0.25), paint(f'fish{stripe}', stripe, 0.0, glow=0.03, night=0.25), paint('ink', '#1b1420', 0.0), paint('eye white', '#fffdf5', 0.0)
    b = lathe('fish', [(0, -0.50 * k), (0.15 * k, -0.40 * k), (0.245 * k, -0.12 * k), (0.215 * k, 0.16 * k), (0.10 * k, 0.42 * k), (0.045 * k, 0.55 * k)], body, 12, 60)
    b.data.transform(Matrix.Rotation(-math.pi / 2, 4, 'X') @ Matrix.Diagonal((0.62, 1, 1, 1)))
    parts = [b]
    ring = lathe('stripe', [(0.236 * k, -0.16 * k), (0.256 * k, -0.09 * k), (0.246 * k, 0.02 * k)], band, 12, 60)
    ring.data.transform(Matrix.Rotation(-math.pi / 2, 4, 'X') @ Matrix.Diagonal((0.63, 1.01, 1, 1)))
    parts.append(ring)
    tail = plate('fin', [(-0.02 * k, 0.0), (0.22 * k, -0.20 * k), (0.16 * k, 0.0), (0.22 * k, 0.20 * k)], 0.03 * k, band, 0.0)
    tail.data.transform(Matrix.Translation((0, 0.50 * k, 0)) @ Matrix.Rotation(math.pi / 2, 4, 'Z'))
    top = plate('fin', [(-0.16 * k, 0.0), (0.18 * k, 0.0), (0.10 * k, 0.15 * k)], 0.03 * k, band, 0.0)
    top.data.transform(Matrix.Translation((0, 0.0, 0.215 * k)) @ Matrix.Rotation(math.pi / 2, 4, 'Z'))
    parts += [tail, top]
    for s in (-1, 1):
        e = ball('eye', 0.060 * k, white, 8, 6, 1.0)
        e.location = (s * 0.105 * k, -0.27 * k, 0.055 * k)
        p = ball('pupil', 0.036 * k, dark, 8, 5)
        p.location = (s * 0.137 * k, -0.295 * k, 0.058 * k)
        parts += [e, p]
    # it swims toward -y
    return parts


def sea(w, high):
    rng = np.random.default_rng(11)
    kinds = [paint('coral pink', '#ff6f91', 0.10, 30), paint('coral orange', '#ff9a3d', 0.10, 30), paint('coral violet', '#a86bff', 0.10, 30), paint('coral yellow', '#ffd23f', 0.10, 30), paint('coral red', '#e8432e', 0.10, 30)]
    for i, (x, y, tall, c) in enumerate(((-0.690, -0.310, 0.200, 0), (-0.610, -0.440, 0.140, 3), (-0.745, -0.175, 0.150, 2), (0.690, -0.330, 0.190, 1), (0.610, -0.460, 0.135, 2), (0.745, -0.200, 0.150, 0), (-0.300, -0.665, 0.090, 4), (0.330, -0.655, 0.095, 3), (-0.780, 0.080, 0.170, 1), (0.780, 0.060, 0.180, 4), (-0.500, -0.550, 0.085, 1))):
        w.set(coral(rng, tall, kinds[c]), (x, y, high(x, y)), rng.uniform(0, TAU), late=0.30 + 0.02 * i, fine=0.75)
    green = [paint('kelp', '#3fae6a', 0.14, 30), paint('kelp deep', '#26806a', 0.14, 30)]
    for i, (x, y, tall) in enumerate(((-0.775, 0.230, 0.40), (-0.715, 0.330, 0.48), (0.775, 0.215, 0.42), (0.715, 0.330, 0.50), (-0.360, 0.735, 0.46), (0.370, 0.730, 0.44), (-0.800, -0.060, 0.26), (0.800, -0.070, 0.24))):
        w.set(kelp(rng, tall, green[i % 2]), (x, y, high(x, y)), 0, late=0.34 + 0.02 * i, fine=0.7)
    stone = paint('stone', '#6f8f94', 0.20, 26)
    for x, y, r in ((-0.655, -0.390, 0.050), (0.655, -0.395, 0.052), (-0.735, 0.000, 0.045), (0.750, 0.140, 0.055), (0.545, -0.545, 0.034), (-0.415, -0.620, 0.032), (-0.560, 0.560, 0.075), (0.570, 0.560, 0.080)):
        o = ball('stone', r, stone, 9, 6, 0.62)
        w.set([o], (x, y, high(x, y)), rng.uniform(0, TAU), late=0.24)
    for x, y, r, hue, turn in ((-0.190, -0.640, 0.046, '#ff8a3d', 0.4), (0.480, -0.560, 0.040, '#e8432e', 1.1), (-0.555, -0.335, 0.036, '#ffd23f', 0.1)):
        pts = [(math.cos(a) * q, math.sin(a) * q) for i in range(10) for a, q in ((turn + TAU * i / 10, r if i % 2 == 0 else r * 0.46),)]
        s = plate('starfish', pts, 0.013, paint(f'starfish{hue}', hue, 0.12, 60), 0.0045, seg=2)
        s.data.transform(Matrix.Rotation(-math.pi / 2, 4, 'X'))
        w.set([s], (x, y, high(x, y) + 0.012), 0, late=0.32)
    # a shell with a pearl in it
    shell, pearl = paint('shell', '#ffc7b0', 0.08, 40), paint('pearl', '#fffaf0', 0.0, glow=0.20, night=2.0)
    parts = []
    for s in (0, 1):
        fan = []
        for i in range(2):
            fan.append([Vector((0, 0, 0))] * 9 if i == 0 else [Vector((math.cos(a) * 0.050 * (1 + 0.05 * math.cos(a * 8)), -math.sin(a) * 0.046 * (1 + 0.05 * math.cos(a * 8)), 0.012)) for a in (math.pi * j / 8 for j in range(9))])
        o = sheet('shell', [[p + Vector((0.0004 * j, 0, 0)) for j, p in enumerate(row)] for row in fan], shell)
        o.data.transform(Matrix.Rotation(math.radians(-62 * s), 4, 'X'))
        parts.append(o)
    p = ball('pearl', 0.0135, pearl, 12, 8)
    p.location = (0, -0.024, 0.018)
    w.set([*parts, p], (0.110, -0.625, high(0.110, -0.625) + 0.004), 0.25, late=0.36)
    jelly(w, (-0.590, 0.300, 0.655), 0.085, '#ff7ac8', 0.66)
    jelly(w, (0.590, 0.270, 0.690), 0.095, '#8aa4ff', 0.70)
    jelly(w, (0.335, 0.360, 0.810), 0.060, '#ffc07a', 0.74)
    # bubbles that hang in the water, and a string of them that rises
    air = paint('bubble', '#dff8ff', 0.0, glow=0.16, night=0.7)
    for i, (x, y, z, r) in enumerate(((-0.300, 0.150, 0.560, 0.010), (-0.330, 0.140, 0.610, 0.014), (-0.310, 0.160, 0.665, 0.009), (0.250, -0.020, 0.640, 0.011), (0.275, -0.010, 0.690, 0.008), (-0.660, -0.300, 0.360, 0.010), (-0.640, -0.305, 0.410, 0.014), (-0.655, -0.290, 0.455, 0.008), (0.680, -0.280, 0.350, 0.012), (0.700, -0.290, 0.400, 0.008))):
        w.set([ball('bubble', r, air, 10, 7)], (x, y, z), 0, late=0.75, foot=(x, y, FLOOR), fine=0.6)
    spring = (-0.615, -0.120, high(-0.615, -0.120))
    rise = []
    for i, (x, z, r) in enumerate(((0.0, 0.010, 0.0085), (0.012, 0.040, 0.0120), (-0.008, 0.078, 0.0095), (0.008, 0.112, 0.0140), (-0.004, 0.152, 0.0080))):
        o = ball('bubble', r, air, 10, 7)
        o.location = (x, 0.006 * math.sin(i * 2), z)
        rise.append(o)
    w.set(rise, spring, 0, move='bubbles', late=0.76, foot=spring, fine=0.6)
    w.pivot('bubbles', spring)
    # a school of fish goes round the station: they are its viewers. Low over the sand in front, and over the sets behind
    parts = []
    for i in range(6):
        a, r, z = -1.05 + 0.20 * i + 0.05 * math.sin(i * 3), 0.690 + 0.035 * math.sin(i * 2.3), 0.040 * math.sin(i * 1.9)
        hue, stripe = (('#ffb02e', '#fff6df'), ('#ff6a4d', '#fff6df'), ('#38c6d0', '#ffe08a'))[i % 3]
        one = fish(0.062 + 0.010 * math.sin(i * 1.3), hue, stripe, 0)
        # they swim with the clock as seen from above, each along its own circle
        moved(one, Matrix.Translation((math.sin(a) * r, -math.cos(a) * r, z)) @ Matrix.Rotation(a + math.pi / 2 + math.pi, 4, 'Z'))
        parts += one
    round_at = (0.0, 0.0, 0.560)
    moved(parts, Matrix.Rotation(TILT, 4, 'X'))
    w.mark('tilt', (TILT, 0, 0))
    w.set(parts, round_at, 0, move='fish', late=0.8, foot=(0, -0.6, FLOOR), fine=0.9)
    w.pivot('fish', round_at)


def build():
    x, y, r, h, c = ground()
    w = World()
    w.add(land('land', x, y, h, c, painted('land', 0.0006, 90, 0.04), r < EDGE), late=0, foot=(0, 0, 0))
    n = h.shape[0]
    cell = lambda v: int(np.clip(round((v + EDGE + 0.02) / (2 * EDGE + 0.04) * (n - 1)), 0, n - 1))
    high = lambda px, py: float(h[cell(py), cell(px)]) - 0.002
    stage(w)
    film(w)
    snip = scissors(w)
    desk(w)
    telephone(w)
    big_screen(w)
    z = FLOOR + DECK
    x0, y0 = SITS
    # its eight arms, from the body outward, how thick they are there and at the tip
    octopus(w, (
        (((-0.018, y0 - 0.020, z + 0.120), (-0.085, -0.060, z + 0.045), (-0.150, -0.150, z + 0.022), (-0.185, -0.265, z + 0.030), (-0.160, -0.330, z + 0.036), (-0.110, -0.348, z + 0.034), (-0.085, -0.340, z + 0.052)), 0.045, 0.013),
        (((0.020, y0 - 0.020, z + 0.120), (0.100, -0.050, z + 0.060), (0.170, -0.120, z + 0.080), (0.215, -0.170, z + 0.180), (0.240, -0.172, z + 0.285), (0.285, -0.170, z + 0.345), (0.315, -0.192, z + 0.330)), 0.044, 0.012),
        (((-0.026, y0 - 0.008, z + 0.120), (-0.150, 0.020, z + 0.090), (-0.220, -0.010, z + 0.145), (-0.285, -0.060, z + 0.205), (-0.325, -0.095, z + 0.180), (-0.342, -0.108, z + 0.148)), 0.044, 0.012),
        (((0.028, y0 - 0.004, z + 0.120), (0.160, 0.050, z + 0.050), (0.260, 0.035, z + 0.070), (0.300, 0.040, z + 0.190), (0.265, 0.045, z + 0.275), (0.225, 0.020, z + 0.300)), 0.044, 0.013),
        (((-0.024, y0 + 0.014, z + 0.120), (-0.160, 0.170, z + 0.070), (-0.260, 0.215, z + 0.140), (-0.290, 0.250, z + 0.290), (-0.260, 0.270, z + 0.400), (-0.205, 0.270, z + 0.430)), 0.044, 0.012),
        (((0.024, y0 + 0.014, z + 0.120), (0.170, 0.180, z + 0.050), (0.300, 0.200, z + 0.040), (0.400, 0.160, z + 0.050), (0.430, 0.080, z + 0.070), (0.390, 0.045, z + 0.095), (0.360, 0.075, z + 0.105)), 0.044, 0.011),
        (((0.000, y0 - 0.022, z + 0.115), (-0.030, -0.080, z + 0.035), (0.010, -0.170, z + 0.020), (0.080, -0.205, z + 0.022), (0.115, -0.165, z + 0.026), (0.085, -0.130, z + 0.032)), 0.042, 0.011),
        (((0.000, y0 + 0.026, z + 0.120), (0.060, 0.230, z + 0.050), (0.180, 0.320, z + 0.040), (0.280, 0.330, z + 0.060), (0.300, 0.290, z + 0.100)), 0.042, 0.012),
    ))
    # a mug, and the megaphone that it calls the next one with
    cream, brown, red, brass = paint('cream', '#f4e7c5', 0.04), paint('coffee', '#4a2a18', 0.05), paint('tomato', '#e2402f', 0.03, glow=0.05, night=1.0), metal('brass', '#d9a545')
    mug = [lathe('mug', [(0, 0.0), (0.028, 0.0), (0.031, 0.010), (0.031, 0.056), (0.027, 0.056), (0.027, 0.046), (0, 0.046)], cream, 16, 40), lathe('band', [(0.0316, 0.018), (0.0322, 0.026), (0.0316, 0.034)], paint('grip', '#19b3bc', 0.05), 16, 40), lathe('coffee', [(0.0265, 0.047), (0, 0.047)], brown, 14, 20)]
    ear = torus('ear', 0.0165, 0.0050, cream, 14, 6)
    ear.rotation_euler, ear.location = (math.pi / 2, 0, 0), (-0.034, 0, 0.028)
    w.set([*mug, ear], (0.205, 0.004, z + 0.268), 0.2, foot=(0.2, 0.05, z), late=0.66, fine=1.3)
    horn = [lathe('horn', [(0.012, 0), (0.016, 0.020), (0.026, 0.058), (0.048, 0.088), (0.052, 0.090), (0.046, 0.086), (0.020, 0.050), (0, 0.030)], red, 18, 50), cyl('mouth', 0.015, 0.014, brass, 12, 0.002)]
    horn[1].location.z = -0.012
    moved(horn, Matrix.Rotation(math.radians(66), 4, 'Y') @ Matrix.Identity(4))
    w.set(horn, (-0.205, 0.255, z + 0.432), math.radians(-18), foot=(-0.2, 0.27, z), late=0.66, fine=1.2)

    # the channels
    f = FLOOR - 0.004
    television(w, (-0.625, 0.325, f + 0.040), math.radians(36), 0.235, 0.190, 0.150, '#2aa6a1', 'cat', 0.30, legs=True, aerial=0)
    television(w, (-0.618, 0.330, f + 0.040 + 0.188), math.radians(29), 0.200, 0.165, 0.130, '#f0b429', 'wave', 0.36, aerial=0.085, tilt=0.03)
    television(w, (-0.380, 0.525, f), math.radians(19), 0.270, 0.215, 0.150, '#c9472f', 'rocket', 0.32, aerial=0)
    television(w, (-0.372, 0.530, f + 0.213), math.radians(14), 0.235, 0.190, 0.140, '#7fc6b8', 'hill', 0.38, aerial=0)
    television(w, (-0.366, 0.535, f + 0.401), math.radians(19), 0.180, 0.150, 0.120, '#8a5cf0', 'play', 0.44, aerial=0.080, tilt=-0.04)
    television(w, (-0.115, 0.600, f), math.radians(4), 0.235, 0.190, 0.140, '#2f6f8f', 'pizza', 0.30, aerial=0)
    television(w, (0.125, 0.600, f), math.radians(-4), 0.235, 0.190, 0.140, '#e09a2f', 'octopus', 0.30, aerial=0)
    television(w, (-0.110, 0.600, f + 0.188), math.radians(3), 0.225, 0.182, 0.140, '#d9a08a', 'chart', 0.36, aerial=0)
    television(w, (0.118, 0.600, f + 0.188), math.radians(-3), 0.225, 0.182, 0.140, '#3f9f7a', 'wave', 0.36, aerial=0)
    television(w, (0.380, 0.525, f), math.radians(-19), 0.270, 0.215, 0.150, '#3a8fb5', 'hill', 0.32, aerial=0)
    television(w, (0.374, 0.530, f + 0.213), math.radians(-15), 0.240, 0.195, 0.140, '#f2dfb5', 'chart', 0.38, aerial=0)
    television(w, (0.372, 0.535, f + 0.406), math.radians(-20), 0.185, 0.152, 0.120, '#e2703a', 'cat', 0.44, aerial=0.080, tilt=0.04)
    television(w, (0.630, 0.325, f + 0.040), math.radians(-36), 0.235, 0.190, 0.150, '#c65b8a', 'play', 0.30, legs=True, aerial=0)
    television(w, (0.624, 0.330, f + 0.040 + 0.188), math.radians(-30), 0.205, 0.168, 0.130, '#57a85a', 'rocket', 0.36, aerial=0.085, tilt=-0.03)
    sea(w, high)
    # the screens light the station after dark, and a lamp helps them
    w.lamp((-0.10, -0.62, 0.86), '#fff0d8', 10.5, 0, 0.06, (0.0, 0.0, 0.34), 58)
    w.lamp((0.0, -0.10, 1.70), '#4fd6e6', 9.0, 0, 0.10, (0.0, -0.05, 0.10), 66)
    w.lamp((-0.62, -0.02, 0.74), '#38d6e8', 3.4, 0, 0.06, (0.0, 0.05, 0.36), 64)
    w.lamp((0.62, 0.06, 0.76), '#a87bff', 3.4, 0, 0.06, (0.0, 0.05, 0.36), 64)
    w.lamp((0.0, 0.40, 0.66), '#ffd9b0', 0.25, 0, 0.05)
    w.mark('snip', snip)
    w.moon = 1.2
    return w
