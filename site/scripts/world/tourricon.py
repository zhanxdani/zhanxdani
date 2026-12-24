"""
Tourricon: a valley in the Tian Shan. Snow peaks at the back, an alpine lake with its river, a red canyon, spruces, and on
the pasture a yurt with its fire. A guide on horseback shows two hikers the way; three pins mark the route up to the pass.
"""
import math
import bmesh
import numpy as np
from mathutils import Vector
from ground import EDGE, dots, fbm, grid, lin, mix, rain, ridged, shrink, slope, soft, step, value
from little import TAU, Charts, World, along, ball, blob, box, cyl, land, lathe, limb, new_object, paint, painted, plate, sheet, spline, tint, torus, tube

N = 560

# the route, from the yurt round the lake and up to the pass: x, y
ROUTE = [(-0.24, -0.36), (-0.10, -0.30), (-0.02, -0.18), (-0.08, -0.02), (-0.17, 0.08), (-0.12, 0.17), (-0.18, 0.25), (-0.15, 0.32)]
PINS = (0.30, 0.62, 1.0)
LAKE, YURT = (0.20, 0.02), (-0.42, -0.26)
SIDE = [(0.00, -0.22), (0.06, -0.33), (0.155, -0.365), (0.26, -0.34), (0.36, -0.25), (0.47, -0.235)]
RIVER = [(0.22, -0.08), (0.24, -0.22), (0.15, -0.36), (0.20, -0.52), (0.13, -0.68), (0.16, -0.86)]
FALL = [(0.10, 0.375), (0.125, 0.30), (0.115, 0.24), (0.15, 0.18), (0.165, 0.12)]


def finer(a):
    """The same field on a grid twice as fine."""
    n = a.shape[0]
    i = np.linspace(0, n - 1, N)
    k = np.minimum(i.astype(int), n - 2)
    t = (i - k)
    t = t * t * (3 - 2 * t) * 0.35 + t * 0.65
    rows = a[k] * (1 - t[:, None]) + a[k + 1] * t[:, None]
    return rows[:, k] * (1 - t) + rows[:, k + 1] * t


def peaks(x, y):
    """The range: pyramids that grow into one another, the highest like Khan Tengri."""
    bx = x + (fbm(x * 2.6, y * 2.6, 31, 3) - 0.5) * 0.16
    by = y + (fbm(x * 2.6 + 9, y * 2.6, 32, 3) - 0.5) * 0.16
    hill = np.zeros_like(x)
    for cx, cy, wide, tall, sides, turn, steep in ((0.02, 0.46, 0.52, 0.70, 4, 0.5, 1.18), (-0.34, 0.47, 0.44, 0.47, 4, 1.1, 1.15), (-0.63, 0.30, 0.33, 0.32, 3, 0.2, 1.15), (0.37, 0.47, 0.42, 0.50, 4, 0.1, 1.15),
                                                  (0.64, 0.30, 0.27, 0.27, 3, 2.0, 1.15), (-0.13, 0.66, 0.34, 0.42, 4, 0.0, 1.1), (0.22, 0.66, 0.32, 0.40, 3, 1.0, 1.1), (-0.17, 0.33, 0.24, 0.28, 3, 0.4, 1.1), (0.22, 0.32, 0.25, 0.30, 4, 0.9, 1.1)):
        dx, dy = bx - cx, by - cy
        a = np.arctan2(dy, dx) - turn
        # flat faces between sharp edges
        q = TAU / sides
        flat = np.cos((a + q / 2) % q - q / 2)
        d = np.hypot(dx, dy) / wide * (0.62 + 0.38 * flat)
        t = tall * np.clip(1 - d, 0, 1) ** steep
        k = np.clip(0.5 + (t - hill) / 0.09, 0, 1)
        hill = hill * (1 - k) + t * k + 0.02 * k * (1 - k)
    return hill * (0.80 + 0.36 * ridged(bx * 2.5 + 2, by * 2.5 + 5, 11, 4))


def heights():
    # the rain falls on a coarser grid, so that it digs valleys and not grooves
    cx, cy = grid(N // 2)
    low = 0.115 + 0.035 * (fbm(cx * 2.6, cy * 2.6, 5, 4) - 0.5) + peaks(cx, cy)
    low, went = rain(low, cx[0, 1] - cx[0, 0], 70000, 3, wide=3, life=34, dig=0.22)
    x, y = grid(N)
    cell = x[0, 1] - x[0, 0]
    r = np.hypot(x, y)
    h, went = finer(soft(low, 1)), finer(went)
    high = step(0.17, 0.30, h)
    h = h + high * 0.020 * (ridged(x * 13, y * 13, 14, 4) - 0.45)
    # the route climbs to the pass, and lies level across
    d, s = along(ROUTE, x, y)
    at = np.interp(s, np.linspace(0, 1, 8), [0.125, 0.125, 0.125, 0.150, 0.190, 0.235, 0.285, 0.330])
    k = step(0.075, 0.012, d)
    h = h * (1 - k) + (at + 0.4 * (h - at) * step(0.01, 0.06, d)) * k
    # the lake lies in a bowl of its own
    dx, dy = x - LAKE[0], y - LAKE[1]
    a = np.arctan2(dy, dx)
    shore = np.hypot(dx / 1.25, dy) / (0.155 * (1 + 0.10 * np.sin(a * 3 + 1) + 0.06 * np.sin(a * 5)))
    k = step(1.65, 0.95, shore)
    h = h * (1 - k) + np.minimum(h, 0.118 - 0.05 * step(1.05, 0.5, shore)) * k
    d2, s2 = along(RIVER, x, y)
    k = step(0.075, 0.014, d2)
    bed = np.interp(s2, [0, 0.35, 0.7, 1], [0.090, 0.086, 0.081, 0.077])
    h = h * (1 - k) + np.minimum(h, bed) * k
    # a stream comes down from the ice, in a groove it has cut
    d4, s4 = along(FALL, x, y)
    h = h - 0.016 * step(0.030, 0.006, d4) * step(1.0, 1.2, shore)
    # a second way, over the bridge to the canyon
    d3, s3 = along(SIDE, x, y)
    k = step(0.05, 0.012, d3) * step(0.03, 0.06, d2)
    h = h * (1 - k) + (0.121 + 0.3 * (h - 0.121)) * k
    # a level place for the yurt
    q = np.hypot(x - YURT[0], y - YURT[1])
    k = step(0.21, 0.13, q)
    h = h * (1 - k) + 0.128 * k
    # red cliffs on the right: towers and fins, with gullies between them
    c = np.hypot((x - 0.60) / 0.95, (y + 0.06) / 1.45) + 0.15 * (fbm(x * 6, y * 6, 41, 3) - 0.5)
    fins = ridged(x * 5.2 + 3, y * 7.5 + 1, 43, 3)
    tower = step(0.27, 0.16, c) * step(0.16, 0.42, fins) * step(EDGE - 0.02, EDGE - 0.10, r)
    top = 0.13 + 0.17 * (0.55 + 0.9 * fbm(x * 3.4, y * 3.4, 44, 2)) * step(-0.36, 0.02, y + 0.14 * (fbm(x * 4, y * 4, 45, 2) - 0.5))
    cliff = 0.112 + (top - 0.112) * tower
    # hard layers stand out, soft ones fall back
    lay = np.floor(cliff / 0.022) * 0.022 + 0.022 * step(0.15, 0.6, (cliff / 0.022) % 1.0)
    cliff = cliff * 0.35 + lay * 0.65
    red = step(0.33, 0.25, c) * step(0.24, 0.16, y)
    h = np.where(tower > 0.03, np.maximum(h * 0.9, cliff), h)
    # down to the crust all the way round
    steep = slope(soft(h, 1), cell)
    k = step(EDGE - 0.07, EDGE - 0.01, r) * step(0.02, 0.05, d2)
    h = h * (1 - k) + 0.085 * k
    return x, y, cell, h, went, dict(route=(d, s), side=(d3, s3), shore=shore, river=(d2, s2), fall=(d4, s4), red=red, wall=tower, yurt=q, r=r, steep=steep)


def colours(x, y, cell, h, went, on):
    s = on['steep']
    n1, n2 = fbm(x * 9, y * 9, 61, 4), fbm(x * 34, y * 34, 62, 4)
    grass = mix(lin('#93a544'), lin('#5f8436'), step(0.35, 0.65, n1))
    grass = mix(grass, lin('#c6b356'), step(0.55, 0.75, fbm(x * 5, y * 5, 63, 3)) * 0.65)
    c = grass * (0.82 + 0.36 * n2)[..., None]
    c = mix(c, lin('#4f7a34'), step(1.6, 4.0, went) * step(0.5, 0.2, s) * 0.5)
    rock = mix(lin('#8a7c70'), lin('#5b5a66'), step(0.3, 0.7, fbm(x * 7, y * 7, 64, 4)))
    rock = rock * (0.75 + 0.5 * fbm(x * 40, y * 40, 65, 3))[..., None]
    c = mix(c, lin('#a4957e'), step(0.55, 0.8, s) * 0.8)
    c = mix(c, rock, step(0.75, 1.1, s + 1.1 * (h - 0.25)))
    # snow lies where it can, and lower down in the gullies
    line = 0.300 + 0.10 * (n1 - 0.5) + 0.06 * (n2 - 0.5) - 0.02 * np.clip(went - 1, 0, 3)
    snow = step(-0.012, 0.030, h - line - 0.045 * np.clip(s - 1.0, 0, 1.4)) * step(3.4, 2.3, s + 1.2 * (n2 - 0.5))
    c = mix(c, np.array([0.93, 0.95, 0.99]), snow)
    # red sandstone lies in layers, most of them thin
    z = h + 0.012 * (fbm(x * 5, y * 5, 66, 3) - 0.5)
    red = mix(lin('#ab5a38'), lin('#c27d54'), value(z * 90, x * 1.5, 67))
    red = mix(red, lin('#dcb391'), step(0.62, 0.84, value(z * 150, x * 1.5 + 7, 68)) * 0.75)
    red = mix(red, lin('#874234'), step(0.66, 0.86, value(z * 130, x * 1.5 + 3, 69)) * 0.7)
    red = red * (0.82 + 0.36 * n2)[..., None]
    c = mix(c, red, on['red'] * step(0.004, 0.02, h - 0.112 + 0.05 * on['wall']))
    c = mix(c, lin('#c08a60'), on['red'] * step(0.012, -0.004, h - 0.118 - 0.06 * on['wall']) * step(0.35, 0.6, n1 + 0.2) * 0.8)
    # pebbles by the water
    d, sr = on['river']
    stones = mix(lin('#cdbf9c'), lin('#9a917f'), step(0.45, 0.7, n2)[..., None][..., 0])
    c = mix(c, stones, step(1.36, 1.10, on['shore'] + 0.25 * (n1 - 0.5)) * 0.9)
    c = mix(c, stones, step(0.040, 0.026, d + 0.012 * (n2 - 0.5)) * 0.85)
    c = mix(c, lin('#8a8478') * 0.8, step(0.026, 0.014, on['fall'][0]) * step(1.0, 1.2, on['shore']) * 0.9)
    # the ways, trodden
    for k, (d, _) in ((0.95, on['route']), (0.8, on['side'])):
        c = mix(c, lin('#e0c088'), step(0.013, 0.007, d + 0.006 * (n2 - 0.5)) * k * step(0.022, 0.03, on['river'][0]))
    d = np.minimum(on['route'][0], on['side'][0])
    c = mix(c, lin('#c3ab6a'), step(0.17, 0.13, on['yurt'] + 0.05 * (n1 - 0.5)) * 0.75)
    # flowers on the pasture
    flat = step(0.35, 0.2, s) * step(0.19, 0.16, h) * step(0.02, 0.03, d) * (1 - on['red']) * step(1.5, 1.7, on['shore']) * step(0.04, 0.055, on['river'][0])
    for seed, col, share in ((71, '#d8321f', 0.30), (72, '#f3c321', 0.30), (73, '#f7f2e6', 0.26)):
        c = mix(c, lin(col), dots(x, y, 74, seed, share) * step(0.42, 0.62, fbm(x * 6, y * 6, seed + 5, 3)) * flat)
    return c


def spruce(rng, tall, dark):
    """A Tian Shan spruce: narrow, in skirts that hang. Open below, where nobody looks."""
    n = 5
    bm = bmesh.new()
    ch = Charts(bm)
    for i in range(n):
        lo, hi = 0.05 + 0.78 * i / n, 0.05 + 0.78 * (i + 1) / n + 0.17
        r, sides = 0.205 * (1 - i / n) ** 0.85 + 0.035, 9
        spin = rng.uniform(0, TAU)
        tip = bm.verts.new((0, 0, min(1, hi) * tall))
        ring = []
        for k in range(sides):
            a = spin + TAU * k / sides
            q = r * (1 + rng.uniform(-0.14, 0.14))
            ring.append(bm.verts.new((math.cos(a) * q * tall, math.sin(a) * q * tall, (lo + rng.uniform(-0.02, 0.02)) * tall)))
        o = ch.page()
        flat = {tip: o}
        for k, v in enumerate(ring):
            a = TAU * k / sides
            flat[v] = o + Vector((math.cos(a), math.sin(a))) * (v.co - tip.co).length
        for k in range(sides):
            ch.lay(bm.faces.new((ring[k], ring[(k + 1) % sides], tip)), flat)
    return new_object('spruce', bm, dark, 70)


def person(w, at, turn, coat, legs, pack=None, hat=None, stick=True, move=None, size=1.0, step_=0.35, skin='#e2a57c'):
    """Somebody on foot, a head taller than the grass: about 0.075 high."""
    parts = []
    k = 0.075 * size
    trousers, jacket, face = paint(f'legs{legs}', legs), paint(f'coat{coat}', coat), paint(f'skin{skin}', skin, 0.05)
    boots = paint('boots', '#3b2a22')
    for s in (-1, 1):
        parts.append(limb('leg', (s * 0.07 * k, 0, 0.46 * k), (s * 0.085 * k, -s * step_ * 0.32 * k, 0.07 * k), 0.066 * k, trousers, 0.05 * k))
        parts.append(ball('boot', 0.062 * k, boots, 8, 6))
        parts[-1].location = (s * 0.085 * k, (-s * step_ * 0.32 - 0.03) * k, 0.05 * k)
        parts.append(limb('arm', (s * 0.13 * k, 0, 0.74 * k), (s * 0.20 * k, (s * step_ * 0.35 - 0.10) * k, 0.50 * k), 0.05 * k, jacket, 0.04 * k))
    parts.append(lathe('body', [(0, 0.40 * k), (0.12 * k, 0.42 * k), (0.135 * k, 0.60 * k), (0.12 * k, 0.76 * k), (0.05 * k, 0.83 * k), (0, 0.83 * k)], jacket, 10, 60))
    parts.append(ball('head', 0.10 * k, face, 10, 8))
    parts[-1].location = (0, -0.01 * k, 0.93 * k)
    if pack:
        p = box('pack', (0.24 * k, 0.15 * k, 0.36 * k), paint(f'pack{pack}', pack), 0.04 * k, 2)
        p.location = (0, 0.15 * k, 0.46 * k)
        parts.append(p)
        r = cyl('roll', 0.045 * k, 0.26 * k, paint('roll', '#e9d7a8'), 8, 0.01 * k)
        r.rotation_euler, r.location = (0, math.pi / 2, 0), (-0.13 * k, 0.15 * k, 0.87 * k)
        parts.append(r)
    if hat == 'cap':
        parts.append(lathe('hat', [(0.15 * k, 0.965 * k), (0.105 * k, 0.975 * k), (0.095 * k, 1.03 * k), (0, 1.055 * k)], paint(f'pack{pack or coat}', pack or coat), 10, 50))
    if stick:
        parts.append(limb('stick', (0.21 * k, -0.12 * k, 0.56 * k), (0.24 * k, -0.24 * k, 0), 0.010 * k, boots, sides=4))
    c, s = math.cos(turn), math.sin(turn)
    for ob in parts:
        ob.data.transform(ob.matrix_basis)
        ob.matrix_basis.identity()
        w.add(ob, at, (0, 0, turn), 1.0, move, foot=at)
    return parts


def horse(w, at, turn, coat='#7a4526', move=None, k=0.13, late=None, graze=False):
    """A horse, and on it a guide in a kalpak, who points the way. Or a horse by itself, its head down in the grass."""
    hide, dark = paint('hide' + coat, coat, 0.10), paint('mane', '#2a1a14')
    parts = []
    body = blob('horse', [(0, y * k, (0.56 + dz) * k, r * k) for y, dz, r in ((-0.30, 0.02, 0.135), (-0.18, 0.0, 0.145), (0, -0.01, 0.14), (0.16, 0.0, 0.15), (0.28, 0.02, 0.14))]
                + [(0, y * k, z * k, r * k) for y, z, r in (((-0.40, 0.55, 0.095), (-0.49, 0.44, 0.078), (-0.57, 0.33, 0.068), (-0.62, 0.24, 0.060), (-0.66, 0.15, 0.050), (-0.68, 0.08, 0.044)) if graze else
                                                            ((-0.38, 0.70, 0.095), (-0.45, 0.82, 0.078), (-0.50, 0.92, 0.07), (-0.57, 0.93, 0.062), (-0.65, 0.87, 0.052), (-0.71, 0.83, 0.046)))], hide, 2, faces=260)
    parts.append(body)
    for x, y, a in ((-0.075, -0.30, -0.10), (0.075, -0.27, 0.06), (-0.08, 0.27, 0.05), (0.08, 0.30, -0.06)):
        parts.append(limb('leg', (x * k, y * k, 0.50 * k), (x * k, (y + a) * k, 0.24 * k), 0.058 * k, hide, 0.034 * k))
        parts.append(limb('shin', (x * k, (y + a) * k, 0.25 * k), (x * k, (y + a * 0.7) * k, 0.03 * k), 0.034 * k, hide, 0.028 * k))
        parts.append(cyl('hoof', 0.042 * k, 0.05 * k, dark, 7, 0.0, 0.034 * k))
        parts[-1].location = (x * k, (y + a * 0.7) * k, 0)
    for s in (-1, 1):
        parts.append(lathe('ear', [(0, 0), (0.020 * k, 0.02 * k), (0, 0.075 * k)], hide, 5, 40))
        parts[-1].location = (s * 0.03 * k, -0.57 * k, 0.36 * k) if graze else (s * 0.03 * k, -0.49 * k, 0.97 * k)
    parts.append(tube('mane', [(0, y * k, z * k) for y, z in (((-0.58, 0.41), (-0.50, 0.52), (-0.40, 0.63), (-0.28, 0.69)) if graze else ((-0.52, 1.00), (-0.44, 0.96), (-0.36, 0.84), (-0.28, 0.72)))], 0.032 * k, dark, 6))
    parts.append(tube('tail', [(0, y * k, z * k) for y, z in ((0.40, 0.66), (0.49, 0.58), (0.51, 0.40), (0.48, 0.22))], lambda t: (0.018 + 0.05 * math.sin(math.pi * min(1, t * 0.9 + 0.1))) * k, dark, 6))
    if not graze:
        parts += guide(k, dark)
    for ob in parts:
        ob.data.transform(ob.matrix_basis)
        ob.matrix_basis.identity()
        w.add(ob, at, (0, 0, turn), 1.0, move, foot=at, late=late)


def guide(k, dark):
    """In the saddle, on a felt cloth with a red edge."""
    parts = []
    for r, wide, m in ((0.160, 0.15, paint('red felt', '#c23a22', 0.06)), (0.166, 0.115, paint('blue felt', '#2b5a83', 0.06))):
        parts.append(sheet('cloth', [[(math.sin(a) * r * k * 1.02, y * k, (0.55 + math.cos(a) * r) * k) for a in np.linspace(-1.9, 1.9, 13)] for y in np.linspace(-0.04 - wide, -0.04 + wide, 4)], m))
    felt, robe, skin = paint('felt', '#f4ecda', 0.05), paint('robe', '#27476b', 0.08), paint('skin#c98a62', '#c98a62', 0.05)
    seat = 0.70
    parts.append(lathe('trunk', [(0, seat * k), (0.12 * k, (seat + 0.02) * k), (0.115 * k, (seat + 0.20) * k), (0.13 * k, (seat + 0.34) * k), (0.055 * k, (seat + 0.42) * k), (0, (seat + 0.42) * k)], robe, 10, 60))
    parts.append(torus('belt', 0.118 * k, 0.014 * k, paint('red felt', '#c23a22'), 12, 5))
    parts[-1].location = (0, 0, (seat + 0.13) * k)
    for v in parts[-2:]:
        v.location.y = -0.03 * k
    for s in (-1, 1):
        parts.append(limb('thigh', (s * 0.07 * k, -0.02 * k, (seat + 0.05) * k), (s * 0.185 * k, -0.13 * k, (seat - 0.10) * k), 0.066 * k, robe, 0.052 * k))
        parts.append(limb('calf', (s * 0.185 * k, -0.13 * k, (seat - 0.10) * k), (s * 0.18 * k, -0.08 * k, (seat - 0.33) * k), 0.05 * k, dark, 0.04 * k))
        parts.append(ball('boot', 0.045 * k, dark, 7, 5))
        parts[-1].location = (s * 0.18 * k, -0.11 * k, (seat - 0.35) * k)
    # one hand on the reins, the other shows where to
    parts.append(limb('arm', (0.12 * k, -0.03 * k, (seat + 0.35) * k), (0.11 * k, -0.20 * k, (seat + 0.15) * k), 0.05 * k, robe, 0.038 * k))
    parts.append(limb('arm', (-0.12 * k, -0.03 * k, (seat + 0.35) * k), (-0.33 * k, -0.18 * k, (seat + 0.46) * k), 0.05 * k, robe, 0.036 * k))
    parts.append(ball('hand', 0.034 * k, skin, 7, 5))
    parts[-1].location = (-0.36 * k, -0.20 * k, (seat + 0.475) * k)
    parts.append(tube('rein', [(0.11 * k, -0.20 * k, (seat + 0.14) * k), (0.07 * k, -0.42 * k, 0.76 * k), (0.045 * k, -0.64 * k, 0.86 * k)], 0.007 * k, dark, 4))
    head = seat + 0.52
    parts.append(ball('head', 0.085 * k, skin, 10, 8))
    parts[-1].location = (0, -0.045 * k, head * k)
    # the kalpak: high, of white felt, its brim turned up and black inside
    parts.append(lathe('kalpak', [(0.10 * k, 0.0), (0.098 * k, 0.05 * k), (0.078 * k, 0.15 * k), (0.03 * k, 0.225 * k), (0, 0.23 * k)], felt, 12, 60))
    parts.append(lathe('brim', [(0.100 * k, 0.0), (0.122 * k, 0.012 * k), (0.126 * k, 0.045 * k), (0.112 * k, 0.05 * k), (0.104 * k, 0.03 * k)], paint('black felt', '#1c1715', 0.05), 12, 60))
    parts.append(ball('tassel', 0.014 * k, paint('black felt', '#1c1715'), 6, 4))
    for v, up in zip(parts[-3:], (0.03, 0.03, 0.26)):
        v.location = (0, -0.045 * k, (head + up) * k)
    return parts


def sheep(w, at, turn, k=0.034, wool='#efe4cf', late=None):
    coat, dark = paint('wool' + wool, wool, 0.12, 120), paint('sheep', '#3a2e28', 0.08)
    parts = [blob('sheep', [(0, -0.42 * k, 0.62 * k, 0.34 * k), (0, 0.0, 0.66 * k, 0.42 * k), (0, 0.40 * k, 0.62 * k, 0.36 * k), (0.16 * k, 0.1 * k, 0.80 * k, 0.26 * k), (-0.16 * k, -0.15 * k, 0.80 * k, 0.26 * k)], coat, 2, faces=110)]
    parts.append(lathe('face', [(0, -0.26 * k), (0.12 * k, -0.18 * k), (0.17 * k, 0.05 * k), (0, 0.2 * k)], dark, 7, 60))
    parts[-1].rotation_euler, parts[-1].location = (-1.15, 0, 0), (0, -0.82 * k, 0.66 * k)
    for s in (-1, 1):
        parts.append(limb('ear', (s * 0.10 * k, -0.74 * k, 0.78 * k), (s * 0.34 * k, -0.76 * k, 0.70 * k), 0.06 * k, dark, 0.03 * k, 4))
        for y in (-0.36, 0.34):
            parts.append(limb('leg', (s * 0.20 * k, y * k, 0.45 * k), (s * 0.21 * k, y * k, 0), 0.07 * k, dark, 0.05 * k, 5))
    for ob in parts:
        ob.data.transform(ob.matrix_basis)
        ob.matrix_basis.identity()
        w.add(ob, at, (0, 0, turn), 1.0, foot=at, late=late)


def bridge(w, at, turn, k=0.062):
    """Planks over two bent beams, with a rail on either side."""
    wood, rail = paint('plank', '#b98a55', 0.25, 90), paint('rail', '#8a5a34', 0.2, 90)
    up = lambda x: 0.30 * k * (1 - (x / k) ** 2)
    parts = []
    for i in range(11):
        x = (-0.95 + 0.19 * i) * k
        b = box('plank', (0.165 * k, 0.62 * k, 0.05 * k), wood, 0)
        b.location, b.rotation_euler = (x, 0, up(x)), (0, math.atan(0.60 * x / k), 0)
        parts.append(b)
    for s in (-1, 1):
        parts.append(tube('rail', [(x * k, s * 0.29 * k, up(x * k) + 0.30 * k) for x in np.linspace(-1.05, 1.05, 7)], 0.03 * k, rail, 5))
        for x in (-0.95, -0.35, 0.35, 0.95):
            parts.append(limb('post', (x * k, s * 0.29 * k, up(x * k) - 0.05 * k), (x * k, s * 0.29 * k, up(x * k) + 0.36 * k), 0.035 * k, rail, sides=5))
    for ob in parts:
        ob.data.transform(ob.matrix_basis)
        ob.matrix_basis.identity()
        w.add(ob, at, (0, 0, turn), 1.0, foot=at, late=0.36)


def yurt(w, at, k=0.115, turn=0.35):
    felt = paint('yurt', '#efe3ca', 0.07, 60, rough=0.002)
    red, dark, wood = paint('red felt', '#c23a22', 0.06), paint('rope', '#5a3a26'), paint('door frame', '#a8542a', 0.1, 50)
    parts = []
    wall, top, crown = 0.52 * k, 1.12 * k, 0.17 * k
    parts.append(lathe('wall', [(1.0 * k, 0), (1.02 * k, wall * 0.5), (1.0 * k, wall)], felt, 40, 60))
    roof = [(1.035 * k, wall - 0.03 * k)] + [((1.035 - (1.035 - 0.17) * t) * k, wall + (top - wall) * (math.sin(t * math.pi / 2) ** 0.92)) for t in np.linspace(0.02, 1, 9)]
    parts.append(lathe('roof', roof, felt, 40, 60))
    parts.append(lathe('hole', [(0, top - 0.02 * k), (crown, top - 0.005 * k)], paint('yurt hole', '#3a2417', glow=0.25, night=5.0), 20, 60))
    parts[-1].data.materials[0]['late'] = 1
    parts.append(torus('crown', crown, 0.028 * k, wood, 24, 7))
    parts[-1].location = (0, 0, top)
    for a in (0, math.pi / 2):
        parts.append(tube('cross', [(math.cos(a + q) * crown * math.copysign(1, d), math.sin(a + q) * crown * math.copysign(1, d), top + 0.05 * k * (1 - abs(d))) for q in (0,) for d in (-1, -0.01, 0.01, 1)], 0.014 * k, wood, 5))
    # ornament round it: a red band at the eaves with rams' horns on it, and one at the foot of the wall
    for z, wide, m, out in ((wall - 0.05 * k, 0.15 * k, red, 1.045), (0.03 * k, 0.05 * k, red, 1.02)):
        parts.append(lathe('band', [(out * k, z - wide / 2), (out * k + 0.004 * k, z), (out * k, z + wide / 2)], m, 40, 60))
    n = 22
    for i in range(n):
        a = TAU * i / n
        for s in (-1, 1):
            q = [(a + s * TAU / n * u, z) for u, z in ((0.02, -0.045), (0.12, -0.02), (0.24, 0.02), (0.32, 0.045), (0.40, 0.03), (0.36, 0.0), (0.29, 0.005))]
            parts.append(tube('horn', [(math.cos(b) * 1.055 * k, math.sin(b) * 1.055 * k, wall - 0.05 * k + z * k) for b, z in q], 0.012 * k, felt, 4))
    # ropes over the roof
    for i in range(12):
        a = TAU * (i + 0.5) / 12
        parts.append(tube('rope', [(math.cos(a) * r * 1.008, math.sin(a) * r * 1.008, z + 0.006 * k) for r, z in roof[1:-1]], 0.010 * k, red if i % 2 else dark, 4))
    # the door, open, with the light of the hearth behind it
    d = -math.pi / 2
    parts.append(box('door', (0.40 * k, 0.06 * k, 0.62 * k), wood, 0.012 * k))
    parts[-1].location = (0, -1.00 * k, 0)
    parts.append(box('inside', (0.27 * k, 0.06 * k, 0.52 * k), paint('hearth', '#d9682a', 0.1, glow=0.35, night=7.0), 0.004 * k))
    parts[-1].location = (0, -1.008 * k, 0.02 * k)
    curtain = box('curtain', (0.15 * k, 0.03 * k, 0.50 * k), paint('blue felt', '#2b5a83', 0.06), 0.008 * k)
    curtain.location = (-0.075 * k, -1.035 * k, 0.03 * k)
    parts.append(curtain)
    for ob in parts:
        ob.data.transform(ob.matrix_basis)
        ob.matrix_basis.identity()
        w.add(ob, at, (0, 0, turn), 1.0, foot=at, late=0.30)
    w.mark('smoke', (at[0], at[1], at[2] + top + 0.03 * k))


def fire(w, at, k=0.03):
    stone, log = paint('stone', '#8b857d', 0.2, 60), paint('log', '#5b3a22', 0.2, 60)
    for i in range(8):
        a = TAU * i / 8 + 0.2
        w.add(ball('stone', 0.26 * k * (0.85 + 0.3 * ((i * 7) % 5) / 5), stone, 7, 5, 0.75), (at[0] + math.cos(a) * k, at[1] + math.sin(a) * k, at[2] + 0.1 * k), foot=at, late=0.4)
    for i in range(4):
        a = TAU * i / 4 + 0.5
        w.add(limb('log', (math.cos(a) * 0.75 * k, math.sin(a) * 0.75 * k, 0.1 * k), (math.cos(a + 2.9) * 0.1 * k, math.sin(a + 2.9) * 0.1 * k, 0.85 * k), 0.12 * k, log, 0.09 * k, 6), at, foot=at, late=0.4)
    flame = paint('flame', '#ff7a1c', 0.0, glow=4.0, night=26.0)
    w.add(lathe('flame', [(0, 0.1 * k), (0.40 * k, 0.4 * k), (0.34 * k, 0.8 * k), (0.12 * k, 1.35 * k), (0, 1.75 * k)], flame, 9, 60), at, foot=at, late=0.42)
    w.mark('fire', (at[0], at[1], at[2] + 0.6 * k))
    w.lamp((at[0], at[1], at[2] + 0.055), '#ff9446', 0.5, 0, 0.02)


def eagle(w, at, k=0.16):
    dark, gold, beak = paint('eagle', '#6d4a2e', 0.12, 80), paint('eagle head', '#c99250', 0.1, 80), paint('beak', '#f0b429', 0.0)
    parts = [lathe('body', [(0, -0.30 * k), (0.05 * k, -0.22 * k), (0.075 * k, -0.02 * k), (0.06 * k, 0.14 * k), (0.035 * k, 0.22 * k), (0, 0.24 * k)], dark, 9, 60)]
    parts[0].rotation_euler = (math.pi / 2, 0, 0)
    h = ball('head', 0.048 * k, gold, 9, 7)
    h.location = (0, -0.26 * k, 0.012 * k)
    b = lathe('beak', [(0.018 * k, 0), (0.014 * k, 0.03 * k), (0, 0.055 * k)], beak, 6, 60)
    b.rotation_euler, b.location = (math.pi / 2 + 0.3, 0, 0), (0, -0.295 * k, 0.008 * k)
    parts += [h, b]
    for s in (-1, 1):
        # a broad wing, its feathers spread at the end like fingers
        rows = []
        for t in np.linspace(0, 1, 10):
            x = s * (0.04 + 0.56 * t) * k
            lead = (-0.10 - 0.09 * math.sin(math.pi * min(1, t * 1.5) * 0.7) + 0.10 * t * t) * k
            wide = (0.23 + 0.05 * math.sin(math.pi * t) - 0.12 * t ** 3) * k
            up = (0.015 + 0.13 * t ** 1.4) * k
            rows.append([(x, lead + wide * v, up + 0.018 * k * math.sin(math.pi * v)) for v in (0, 0.25, 0.6, 1)])
        parts.append(sheet('wing', rows, dark))
        for i in range(5):
            a = 0.10 + 0.24 * i
            o = (s * 0.585 * k, (-0.075 + 0.045 * i) * k, 0.135 * k)
            tip = (o[0] + s * math.cos(a) * 0.17 * k, o[1] + math.sin(a) * 0.17 * k, o[2] + (0.055 - 0.008 * i) * k)
            f = limb('feather', o, tip, 0.024 * k, dark, 0.010 * k, 5)
            parts.append(f)
    parts.append(sheet('tail', [[((u * (0.045 + 0.06 * v)) * k, (0.24 + 0.17 * v) * k, 0.004 * k) for u in (-1, -0.4, 0.4, 1)] for v in (0, 0.5, 1)], dark))
    for ob in parts:
        ob.data.transform(ob.matrix_basis)
        ob.matrix_basis.identity()
        w.add(ob, at, (0, 0, 0), 1.0, 'eagle', foot=at, late=0.9)
    w.pivot('eagle', at)


def pin(w, at, i, k=0.052):
    """Where the tour stops: a map pin, standing on its point."""
    red, white = paint('pin', '#e4412b', 0.02, glow=0.10, night=0.9), paint('pin dot', '#fff6e6', 0.0, glow=0.10, night=0.9)
    prof = [(0, 0), (0.10 * k, 0.22 * k), (0.30 * k, 0.62 * k), (0.40 * k, 0.92 * k), (0.40 * k, 1.10 * k), (0.32 * k, 1.32 * k), (0.17 * k, 1.44 * k), (0, 1.47 * k)]
    parts = [lathe('pin', prof, red, 18, 60)]
    d = ball('dot', 0.20 * k, white, 12, 8)
    d.location = (0, -0.28 * k, 1.03 * k)
    parts.append(d)
    for ob in parts:
        ob.data.transform(ob.matrix_basis)
        ob.matrix_basis.identity()
        w.add(ob, at, foot=at, late=0.72 + 0.08 * i)
    w.mark(f'pin{i}', at)


def build():
    rng = np.random.default_rng(7)
    x, y, cell, h, went, on = heights()
    c = colours(x, y, cell, h, went, on)
    w = World()

    def at(px, py, up=0.0):
        i, k = (px + EDGE + 0.02) / cell, (py + EDGE + 0.02) / cell
        a, b = int(i), int(k)
        u, v = i - a, k - b
        q = h[b:b + 2, a:a + 2]
        return (px, py, float((q[0, 0] * (1 - u) + q[0, 1] * u) * (1 - v) + (q[1, 0] * (1 - u) + q[1, 1] * u) * v) + up)
    inside = on['r'] < EDGE
    # water has a skin of its own
    falls = (on['fall'][0] < 0.013 + 0.006 * on['fall'][1]) & (on['shore'] > 0.80)
    lake = on['shore'] < 1.22
    wet = (lake | (on['river'][0] < 0.030) | falls) & inside
    level = np.where(lake, 0.103, np.interp(on['river'][1], [0, 0.10, 0.35, 0.7, 1], [0.103, 0.1005, 0.097, 0.092, 0.088]))
    level = np.where(falls, np.maximum(level, h + 0.005), level)
    blue = mix(lin('#58d3c6'), lin('#0f7fa0'), step(0.86, 0.35, on['shore']) * lake)
    foam = step(0.35, 0.75, fbm(x * 30, y * 30, 81, 3)) * ~lake * 0.45
    foam = np.where(falls, 0.9, np.maximum(foam, step(0.05, 0.02, np.hypot(x - FALL[-1][0], y - FALL[-1][1])) * 0.8))
    level = np.where(falls, level, soft(level, 3))
    # there is water where it stands higher than the ground, and no ground to be seen where it is deep
    wet = shrink(wet & (level > h), -2) & inside
    w.add(land('land', x, y, h, c, painted('land', 0.0008, 90, 0.05), inside & ~shrink(wet & (level > h + 0.002), 3)), late=0, foot=(0, 0, 0))
    w.add(land('water', x, y, level, mix(blue, np.array([0.92, 0.98, 1.0]), foam), painted('water', 0, 40, 0.03), wet, under=level < h), late=0.1, foot=(LAKE[0], LAKE[1], 0.1))
    yurt(w, at(*YURT))
    fire(w, at(-0.215, -0.435))
    horse(w, at(0.00, -0.46), -0.75 + math.pi / 2)
    for i, (spot, turn, coat, legs, pack, more) in enumerate(((at(-0.13, -0.40), 2.0, '#d8432a', '#3d4b63', '#f0a92c', {}), (at(-0.10, -0.475), 1.7, '#2f8f86', '#4a3a30', '#c8372a', dict(size=0.94, step_=-0.35)))):
        person(w, spot, turn, coat, legs, pack=pack, hat='cap', move=f'hiker{i}', **more)
        w.pivot(f'hiker{i}', spot, turn)
    # what grazes on the other side of the river
    for (px, py), turn, coat, k in (((0.40, -0.44), 2.3, '#8a5a34', 0.115), ((0.50, -0.36), 0.7, '#d9c5a3', 0.11), ((0.33, -0.55), -0.6, '#4b2f20', 0.075)):
        horse(w, at(px, py), turn, coat, None, k, 0.5, graze=True)
    for i, (px, py) in enumerate(((-0.42, -0.53), (-0.36, -0.57), (-0.44, -0.60), (-0.33, -0.64), (-0.51, -0.555), (-0.255, -0.60))):
        sheep(w, at(px, py), 0.9 + i * 1.7, 0.034 if i % 3 else 0.038, '#efe4cf' if i != 3 else '#6b5647', 0.45 + 0.02 * i)
    bridge(w, (0.158, -0.362, 0.106), 0.12)
    eagle(w, (-0.20, -0.02, 0.62), 0.19)
    line = [v[:2] for v in spline([(a, b, 0) for a, b in ROUTE], 14)]
    for i, t in enumerate(PINS):
        pin(w, at(*line[round(t * (len(line) - 1))]), i)
    # spruces stand in groves on the lower slopes, and none in the water or on the way
    dark = [paint(f'spruce{i}', col, 0.35, 40) for i, col in enumerate(('#2c5a3c', '#366b3f', '#27503f'))]
    s, grove, put = slope(soft(h, 2), cell), fbm(x * 4.2, y * 4.2, 91, 3), []
    for _ in range(9000):
        px, py = rng.uniform(-0.80, 0.80, 2)
        i, k = int((px + EDGE + 0.02) / cell), int((py + EDGE + 0.02) / cell)
        if math.hypot(px, py) > 0.785 or not 0.10 < h[k, i] < 0.31 or s[k, i] > 1.25 or on['red'][k, i] > 0.05 or on['shore'][k, i] < 1.35 or on['river'][0][k, i] < 0.05 or on['fall'][0][k, i] < 0.04 or min(on['route'][0][k, i], on['side'][0][k, i]) < 0.045 or on['yurt'][k, i] < 0.17:
            continue
        want = step(0.42, 0.62, grove[k, i]) * step(-0.75, 0.05, py) + 0.03
        if rng.random() > want or any(math.hypot(px - a, py - b) < 0.034 for a, b in put) or math.hypot(px + 0.05, py + 0.43) < 0.2 or math.hypot(px + 0.38, py + 0.58) < 0.17 or math.hypot(px - 0.42, py + 0.45) < 0.15:
            continue
        put.append((px, py))
        tall = rng.uniform(0.075, 0.125) * (1.1 - 0.9 * max(0, h[k, i] - 0.16))
        w.add(spruce(rng, tall, dark[len(put) % 3]), at(px, py, -0.012 * 1), (rng.uniform(-0.05, 0.05), rng.uniform(-0.05, 0.05), rng.uniform(0, TAU)), foot=at(px, py), late=rng.uniform(0.35, 0.75))
        if len(put) >= 84:
            break
    # boulders
    stone = paint('stone', '#8b857d', 0.2, 60)
    for px, py, r in ((0.02, -0.55, 0.020), (0.045, -0.57, 0.012), (0.33, -0.33, 0.022), (0.36, -0.36, 0.013), (-0.62, -0.42, 0.022), (-0.03, 0.10, 0.018), (0.44, -0.52, 0.018), (-0.60, -0.28, 0.016)):
        b = ball('boulder', r, stone, 8, 6, 0.7)
        for v in b.data.vertices:
            v.co *= 1 + 0.18 * math.sin(v.co.x * 260 + 3) * math.cos(v.co.y * 210 + v.co.z * 190)
        w.add(b, at(px, py, r * 0.25), (0, 0, px * 40), foot=at(px, py), late=0.3)
    white = paint('cloud', '#fbf7f0', 0.02)
    for i, (cx, cy, cz, k) in enumerate(((-0.50, 0.24, 0.50, 1.0), (0.44, 0.16, 0.55, 0.85))):
        b = [(0, 0, 0, 0.060), (0.070, 0.004, -0.010, 0.046), (-0.068, 0.0, -0.012, 0.044), (0.028, -0.012, 0.030, 0.046), (-0.030, 0.01, 0.026, 0.040), (0.118, 0.0, -0.022, 0.028), (-0.112, 0.004, -0.024, 0.026)]
        w.add(blob('cloud', [(p * k, q * k, r * k, s_ * k) for p, q, r, s_ in b], white), (cx, cy, cz), move=f'cloud{i}', foot=(cx, cy, cz), late=0.85)
    w.route = [at(*v, 0.0) for v in line]
    w.moon = 1.9
    return w
