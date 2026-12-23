"""
What hangs and stands along the walls of the kitchen: the board over the shelves that says what the diner
runs on, tins and jars, a work top with a milkshake mixer, two portholes that look out on the desert, a
postcard from the road and a lamp between them.
"""
import math
import os
import random
from mathutils import Matrix, Vector
from kit import (TAU, Prop, ball, box, cyl, lathe, lens, loft, merge, picture, plate, pour, rrect, sheet, spline, studs, sweep, text, torus, tube, web, wrap, Line)
from paint import WORK, paint, deg
from shell import FLOOR, PORTS, X0, ZB, lamp_light

HERE = os.path.dirname(os.path.abspath(__file__))
RIGHTEOUS = os.path.join(HERE, '..', '..', 'public', 'fonts', 'Righteous.ttf')
LEFT, WIDE = -1.21, 1.16        # where the shelves begin, and how long they are
SCONCE = -0.3


def mats(M):
    M.update(
        kraft=paint('kraft', '#c79a68', rough=0.9, dust=0.05, grime=0.5, vary=0.05),
        boxlid=paint('boxlid', '#ffffff', rough=0.85, picture='mat/boxlid.webp', grime=0.3, dust=0, vary=0.03),
        tomatoes=paint('tomatoes', '#ffffff', rough=0.42, picture=os.path.join(WORK, 'tin-tomatoes.png'), grime=0.4, dust=0, vary=0.03, coat=0.4),
        olio=paint('olio', '#ffffff', rough=0.36, picture=os.path.join(WORK, 'tin-olio.png'), grime=0.4, dust=0, vary=0.03, coat=0.4),
        tinplate=paint('tinplate', '#cfc9bd', rough=0.28, metal=1, vary=0.05, dust=0.1),
        chili=paint('chili', '#a52a1b', rough=0.2, vary=0.5, grain=60, dust=0, grime=0.3, coat=0.9),
        olive=paint('olive', '#6c7033', rough=0.2, vary=0.45, grain=55, dust=0, grime=0.3, coat=0.9),
        penne=paint('penne', '#d9b36c', rough=0.2, vary=0.4, grain=48, dust=0, grime=0.3, coat=0.9),
        basil=paint('basil', '#3f6d33', rough=0.55, vary=0.2, dust=0, grime=0.5),
        postcard=paint('postcard', '#ffffff', rough=0.7, picture='postcard.webp', grime=0.25, dust=0, vary=0.02),
        mat_board=paint('mat-board', '#f1e8d2', rough=0.9, dust=0, grime=0.4),
        shade=paint('shade', '#ffd9a6', glow=2.6),
        strip=paint('strip', '#ffe6c0', glow=5),
    )
    return M


def build(M):
    mats(M)
    status(M)
    shelves(M)
    worktop(M)
    peel(M)
    for z in PORTS:
        porthole(M, z)
    postcard(M)
    sconce(M)


def status(M):
    """The board of names: the site writes them on it, and lights each as its rod goes down."""
    from reactor import lay_text
    P = Prop('status', (LEFT + WIDE / 2, 2.425, ZB))
    w, h = 1.30, 0.72
    P.add(loft('case', [(-0.075, w - 0.05, h - 0.05, 0.03), (-0.083, w - 0.04, h - 0.04, 0.035), (-0.085, w - 0.012, h - 0.012, 0.045), (-0.078, w, h, 0.05), (0.002, w, h, 0.05)], M['chrome'], 5, (False, False)))
    P.add(plate('board', rrect(w - 0.05, h - 0.05, 0.03, 3), 0.003, M['black'], 0), (0, -0.070, 0), fine=0.4)
    q = picture('live_text', 1.18, 0.60, M['hidden'])
    lay_text(q, 1)
    P.add(q, (0, -0.0712, 0), layer='live_text')
    P.add(studs('screws', [((s * (w / 2 - 0.047), -0.0705, t * (h / 2 - 0.047)), (0, -1, 0)) for s in (-1, 1) for t in (-1, 1)], 0.008, M['chrome'], 6))


def shelves(M):
    P = Prop('shelves', (LEFT, 0, ZB))
    deep = 0.25
    tops = (1.455, 1.80)
    for z in tops:
        P.add(loft('shelf', [(0, deep, 0.026, 0.012, -deep / 2 + 0.002, z - 0.013), (WIDE, deep, 0.026, 0.012, -deep / 2 + 0.002, z - 0.013)], M['stainless'], 2, axis='Y'), (0, 0, 0), (0, 0, -math.pi / 2))
        for x in (0.10, WIDE - 0.10):
            P.add(box('strap', (0.022, 0.006, 0.17), M['chrome'], 0.002, 1), (x, -0.003, z - 0.19), fine=0.6)
            P.add(tube('brace', spline([(x, -0.008, z - 0.165), (x, -0.06, z - 0.150), (x, -0.17, z - 0.062), (x, -0.20, z - 0.030)], 3), 0.0075, M['chrome'], 6), fine=0.6)
    low, high = tops
    rnd = random.Random(5)
    # above: tins in a pile, oil, and boxes waiting for a pizza
    for i, (x, y, z) in enumerate(((0.10, -0.12, 0), (0.215, -0.125, 0), (0.33, -0.115, 0), (0.158, -0.12, 0.118), (0.272, -0.12, 0.118))):
        tin(P, M, (x, y, high + z), 0.0545, 0.116, 'tomatoes', rnd.uniform(-0.9, 0.9))
    for i, (x, turn) in enumerate(((0.47, 0.10), (0.60, -0.16))):
        can(P, M, (x, -0.115, high), turn)
    for i in range(4):
        pizza_box(P, M, (0.925 + rnd.uniform(-0.012, 0.012), -0.125, high + i * 0.0405), rnd.uniform(-0.05, 0.05), i == 3, 0.40, 0.235)
    # below: jars, bowls, plates
    for x, kind, r, h in ((0.115, 'penne', 0.056, 0.185), (0.245, 'chili', 0.047, 0.135), (0.355, 'olive', 0.047, 0.135)):
        jar(P, M, (x, -0.115, low), kind, r, h)
    stack = []
    for i in range(7):
        z = i * 0.0125
        stack += [(0.064, z), (0.110, z + 0.0080), (0.101, z + 0.0112)]
    P.add(lathe('plates', stack + [(0.066, 0.0830), (0, 0.0830)], M['china'], 24, 50), (0.545, -0.125, low))
    for i, dz in enumerate((0, 0.034, 0.068)):
        P.add(lathe('bowl', [(0.030, dz), (0.034, dz + 0.004), (0.062, dz + 0.030), (0.071, dz + 0.054), (0.0670, dz + 0.055)] + ([(0.050, dz + 0.026), (0, dz + 0.014)] if i == 2 else []), M['mint' if i % 2 else 'cream'], 20, 50), (0.745, -0.12, low))
    tin(P, M, (0.90, -0.12, low), 0.066, 0.165, 'olio', 0.25)
    pot(P, M, (1.045, -0.115, low))
    # a rail under it, with what the cook reaches for
    y, z = -0.055, low - 0.075
    P.add(tube('rail', [(0.155, y, z), (WIDE - 0.155, y, z)], 0.008, M['chrome'], 8), fine=0.7)
    for x in (0.17, WIDE - 0.17):
        P.add(tube('rail-stay', [(x, 0, z), (x, y, z)], 0.0055, M['chrome'], 6), fine=0.5)
    P.add(box('hood', (WIDE - 0.22, 0.052, 0.020), M['cream'], 0.004, 1), (WIDE / 2, -0.150, low - 0.047), fine=0.5)
    P.add(tube('live_shelf', [(0.16, -0.150, low - 0.049), (WIDE - 0.16, -0.150, low - 0.049)], 0.0115, M['strip'], 8), layer='live_shelf')
    light = lamp_light('strip', web(LEFT + WIDE / 2, low - 0.066, ZB + 0.150), 13, kind='AREA').data
    light.shape, light.size, light.size_y = 'RECTANGLE', WIDE - 0.32, 0.03
    ladle(P, M, (0.27, y - 0.008, z))
    slice_(P, M, (0.42, y - 0.008, z))
    wheel(P, M, (0.56, y - 0.008, z))
    pan(P, M, (0.76, y - 0.008, z))


def hook(P, M, at):
    x, y, z = at
    P.add(tube('hook', spline([(x, y + 0.018, z + 0.004), (x, y + 0.008, z + 0.014), (x, y - 0.002, z + 0.004), (x, y - 0.002, z - 0.020), (x, y + 0.004, z - 0.028)], 2), 0.0024, M['chrome'], 4), fine=0.4)


def ladle(P, M, at):
    x, y, z = at
    hook(P, M, at)
    P.add(plate('handle', [(-0.010, 0), (0.010, 0), (0.0055, -0.20), (-0.0055, -0.20)], 0.003, M['stainless'], 0.001, seg=1), (x, y + 0.003, z - 0.022))
    P.add(lathe('scoop', [(0, -0.030), (0.020, -0.027), (0.036, -0.014), (0.041, 0.002), (0.038, 0.002), (0.030, -0.012), (0, -0.024)], M['stainless'], 18, 60), (x, y - 0.024, z - 0.232), (0.35, 0, 0))


def slice_(P, M, at):
    x, y, z = at
    hook(P, M, at)
    P.add(plate('grip', rrect(0.024, 0.105, 0.010, 3), 0.014, M['bakelite'], 0.004), (x, y - 0.004, z - 0.075))
    P.add(plate('handle', [(-0.005, 0), (0.005, 0), (0.005, -0.10), (-0.005, -0.10)], 0.003, M['stainless'], 0), (x, y + 0.002, z - 0.125))
    slots = [rrect(0.007, 0.058, 0.003, 2) for _ in range(3)]
    P.add(plate('blade', [(-0.034, 0.045), (-0.026, 0.055), (0.026, 0.055), (0.034, 0.045), (0.038, -0.045), (-0.038, -0.045)], 0.0025, M['stainless'], 0, [[(u + (i - 1) * 0.019, v) for u, v in s] for i, s in enumerate(slots)]), (x, y + 0.002, z - 0.270))


def wheel(P, M, at):
    x, y, z = at
    hook(P, M, at)
    P.add(lathe('grip', [(0.006, 0), (0.0125, -0.008), (0.0145, -0.045), (0.0115, -0.090), (0.0135, -0.100), (0.006, -0.104)], M['tomato'], 14), (x, y, z - 0.020))
    P.add(plate('fork', [(-0.012, 0), (0.012, 0), (0.010, -0.052), (-0.010, -0.052)], 0.010, M['stainless'], 0.002, seg=1), (x, y - 0.005, z - 0.120), (0, 0, math.pi / 2))
    P.add(lathe('disc', [(0, -0.002), (0.030, -0.002), (0.046, 0), (0.030, 0.002), (0, 0.002)], M['stainless'], 28), (x, y, z - 0.182), deg(0, 90, 90))


def pan(P, M, at):
    x, y, z = at
    hook(P, M, at)
    P.add(plate('handle', [(-0.011, 0), (0.011, 0), (0.007, -0.150), (-0.007, -0.150)], 0.005, M['iron'], 0.0015, seg=1), (x, y + 0.004, z - 0.022))
    P.add(lathe('pan', [(0, 0.0), (0.086, 0.0), (0.094, 0.006), (0.106, 0.034), (0.108, 0.034), (0.103, 0.018), (0.095, -0.004), (0, -0.006)][::-1], M['copper'], 32), (x, y - 0.002, z - 0.262), deg(90, 0, 0))


def tin(P, M, at, r, h, label, turn):
    x, y, z = at
    P.add(lathe('rim', [(r, 0.0005), (r + 0.0022, 0.0035), (r, 0.0068)], M['tinplate'], 16), at, fine=0.6)
    P.add(wrap('label', r, h - 0.013, M[label], 16, start=turn), (x, y, z + 0.0065), fine=1.15)
    P.add(lathe('lid', [(r, h - 0.007), (r + 0.0022, h), (r - 0.003, h), (r - 0.005, h - 0.005), (0, h - 0.004)], M['tinplate'], 16), at, fine=0.6)


def can(P, M, at, turn):
    """Olive oil in a square tin."""
    x, y, z = at
    w, d, h = 0.108, 0.072, 0.185
    P.add(loft('can', [(0, w - 0.004, d - 0.004, 0.012), (0.003, w, d, 0.013), (h - 0.006, w, d, 0.013), (h - 0.002, w + 0.003, d + 0.003, 0.014), (h, w - 0.002, d - 0.002, 0.012)], M['olio_side'] if 'olio_side' in M else M['mustard'], 3, axis='Z'), at, (0, 0, turn), fine=0.8)
    c, s = math.cos(turn), math.sin(turn)
    front = picture('label', w - 0.024, h - 0.03, M['olio'])
    for loop in front.data.uv_layers['UVMap'].data:
        loop.uv = (0.30 * loop.uv[0] + 0.10, loop.uv[1])
    P.add(front, (x + s * (d / 2 + 0.0006), y - c * (d / 2 + 0.0006), z + h / 2), (0, 0, turn), fine=1.15)
    P.add(lathe('cap', [(0.012, 0), (0.012, 0.010), (0.014, 0.011), (0.014, 0.022), (0, 0.022)], M['tomato'], 12), (x + c * 0.030, y + s * 0.030, z + h - 0.001), fine=0.6)
    P.add(tube('grip', spline([(-0.038, 0, h - 0.002), (-0.036, 0, h + 0.016), (-0.018, 0, h + 0.022), (0, 0, h + 0.016), (0.002, 0, h - 0.002)], 2), 0.003, M['tinplate'], 5), at, (0, 0, turn), fine=0.5)


def pizza_box(P, M, at, turn, top, w, d):
    x, y, z = at
    P.add(box('box', (w, d, 0.040), M['kraft'], 0.002, 1), at, (0, 0, turn), fine=0.8)
    P.add(box('flap', (w - 0.05, 0.0012, 0.030), M['kraft'], 0), (x + math.sin(turn) * d / 2, y - math.cos(turn) * d / 2 - 0.0004, z + 0.005), (0, 0, turn), fine=0.6)
    if top:
        lid = picture('print', w - 0.02, d - 0.012, M['boxlid'])
        P.add(lid, (x, y, z + 0.0406), (-math.pi / 2, 0, turn))


def jar(P, M, at, kind, r, h):
    P.add(lathe(kind, [(r - 0.006, 0.001), (r, 0.010), (r, h - 0.036), (r - 0.006, h - 0.020), (r - 0.012, h - 0.014)], M[kind], 18, 50), at)
    P.add(lathe('lid', [(r - 0.007, h - 0.018), (r - 0.007, h - 0.002), (r - 0.010, h), (0, h)], M['chrome'], 18), at, fine=0.7)
    w = r * 1.25
    tag = wrap('tag', r + 0.0006, h * 0.30, M['paperwhite'], 6, 1.15, -0.2)
    P.add(tag, (at[0], at[1], at[2] + h * 0.28))


def pot(P, M, at):
    """Basil, in a tomato tin."""
    x, y, z = at
    tin(P, M, at, 0.050, 0.095, 'tomatoes', -0.35)
    rnd = random.Random(3)
    leaves = []
    for i in range(26):
        a, up = rnd.random() * TAU, rnd.random()
        r = 0.012 + 0.055 * (1 - (up - 0.35) ** 2 * 1.6) * rnd.uniform(0.75, 1.05)
        c = Vector((math.cos(a) * r, math.sin(a) * r, 0.095 + up * 0.095))
        long, wide = rnd.uniform(0.040, 0.056), rnd.uniform(0.026, 0.036)
        g = [[(u * wide * k, t * long, 0.010 * math.sin(t * 3) - abs(u) * -0.008) for u in (-0.5, 0, 0.5)] for t, k in ((0, 0.25), (0.35, 1), (0.72, 0.78), (1, 0.08))]
        leaf = sheet('leaf', g, M['basil'])
        leaf.matrix_world = Matrix.Translation(c) @ Matrix.Rotation(a - math.pi / 2, 4, 'Z') @ Matrix.Rotation(rnd.uniform(-0.5, 0.75), 4, 'X') @ Matrix.Translation((0, -long * 0.3, 0))
        leaves.append(leaf)
    import bpy
    bpy.context.view_layer.update()
    P.add(merge('leaves', leaves), at, fine=0.7)


def worktop(M):
    """A steel cupboard along the wall, and what the milkshakes are made with."""
    P = Prop('worktop', (LEFT, FLOOR, ZB))
    w, d, h = WIDE, 0.46, 0.89
    P.add(box('kick', (w - 0.04, d - 0.06, 0.10), M['cove'], 0), (w / 2, -(d - 0.06) / 2, 0), fine=0.3)
    P.add(box('case', (w, d - 0.02, h - 0.135), M['stainless'], 0.004, 1), (w / 2, -(d - 0.02) / 2, 0.10), fine=0.5)
    for i in range(3):
        x = w * (i + 0.5) / 3
        P.add(plate('door', rrect(w / 3 - 0.022, h - 0.175, 0.025, 3), 0.018, M['mint'], 0.004, seg=1), (x, -(d - 0.02) - 0.018, 0.10 + (h - 0.135) / 2), fine=0.7)
        P.add(tube('pull', spline([(x - 0.055, -(d - 0.02) - 0.016, h - 0.135), (x - 0.050, -(d - 0.02) - 0.042, h - 0.135), (x + 0.050, -(d - 0.02) - 0.042, h - 0.135), (x + 0.055, -(d - 0.02) - 0.016, h - 0.135)], 2), 0.0055, M['chrome'], 6), fine=0.6)
    P.add(box('top', (w + 0.02, d, 0.035), M['stainless'], 0.008, 2), (w / 2, -d / 2, h - 0.035))
    P.add(plate('splash', rrect(w + 0.02, 0.12, 0.012, 2), 0.010, M['stainless'], 0.002, seg=1), (w / 2, -0.010, h + 0.058), fine=0.7)
    mixer(P, M, (0.20, -0.21, h))
    flour(P, M, (0.47, -0.20, h))
    # a bowl of tomatoes, the reddest thing in the room
    x, y = 0.83, -0.24
    P.add(lathe('bowl', [(0.055, 0.0), (0.060, 0.006), (0.118, 0.050), (0.146, 0.095), (0.150, 0.098), (0.146, 0.101), (0.134, 0.088), (0.080, 0.045), (0, 0.030)], M['china'], 32, 50), (x, y, h))
    P.add(lathe('stripe', [(0.1375, 0.078), (0.1435, 0.088)], M['tomato'], 32), (x, y, h), fine=0.6)
    rnd = random.Random(8)
    for i, (dx, dy, dz) in enumerate(((-0.066, -0.045, 0.085), (0.010, -0.078, 0.085), (0.075, -0.022, 0.085), (0.040, 0.062, 0.085), (-0.045, 0.055, 0.085), (-0.008, -0.010, 0.128))):
        tomato(P, M, (x + dx, y + dy, h + dz), 0.044, rnd)


def tomato(P, M, at, r, rnd):
    prof = [(0, -0.80), (0.45, -0.76), (0.86, -0.42), (1.0, 0.02), (0.90, 0.44), (0.55, 0.74), (0.22, 0.74), (0, 0.60)]
    rot = (rnd.uniform(-0.45, 0.45), rnd.uniform(-0.45, 0.45), rnd.uniform(0, 6))
    P.add(lathe('tomato', [(a * r, b * r) for a, b in prof], M['ruby'], 11, 80), at, rot)
    star = [(math.cos(TAU * i / 10) * r * (0.55 if i % 2 == 0 else 0.13), math.sin(TAU * i / 10) * r * (0.55 if i % 2 == 0 else 0.13)) for i in range(10)]
    s = plate('calyx', star, 0.0015, M['basil'], 0)
    s.data.transform(Matrix.Rotation(-math.pi / 2, 4, 'X'))
    from mathutils import Euler
    P.add(s, Vector(at) + Euler(rot).to_matrix() @ Vector((0, 0, r * 0.76)), rot, fine=0.6)


def mixer(P, M, at):
    """The thing milkshakes are made with: one motor, one spindle, a steel cup."""
    x, y, z = at
    P.add(loft('foot', [(0, 0.150, 0.190, 0.05), (0.012, 0.154, 0.194, 0.052), (0.024, 0.146, 0.186, 0.05), (0.032, 0.110, 0.15, 0.045)], M['mint'], 5, axis='Z'), at)
    P.add(loft('neck', [(0.028, 0.070, 0.055, 0.02, 0, 0.060), (0.20, 0.058, 0.046, 0.02, 0, 0.066), (0.30, 0.062, 0.050, 0.02, 0, 0.062)], M['mint'], 4, axis='Z'), at)
    P.add(loft('head', [(-0.115, 0.050, 0.055, 0.022, 0, 0.325), (-0.105, 0.078, 0.085, 0.034, 0, 0.330), (-0.06, 0.096, 0.108, 0.044, 0, 0.335), (0.04, 0.096, 0.108, 0.044, 0, 0.335), (0.085, 0.080, 0.090, 0.036, 0, 0.332), (0.098, 0.050, 0.058, 0.022, 0, 0.330)], M['mint'], 5), at)
    P.add(loft('band', [(-0.062, 0.0975, 0.1095, 0.0445, 0, 0.335), (-0.060, 0.100, 0.112, 0.046, 0, 0.335), (-0.048, 0.100, 0.112, 0.046, 0, 0.335), (-0.046, 0.0975, 0.1095, 0.0445, 0, 0.335)], M['chrome'], 5, (False, False)), at, fine=0.6)
    P.add(tube('spindle', [(x, y - 0.035, z + 0.300), (x, y - 0.035, z + 0.180)], 0.005, M['chrome'], 7), fine=0.5)
    P.add(lathe('cup', [(0, 0.044), (0.036, 0.044), (0.040, 0.050), (0.050, 0.215), (0.0535, 0.219), (0.0515, 0.222), (0.0475, 0.216), (0.045, 0.165), (0, 0.165)], M['stainless'], 26, 50), (x, y - 0.035, z))
    P.add(lathe('switch', [(0.012, 0.0), (0.012, 0.012), (0.009, 0.016), (0, 0.016)], M['tomato'], 14), (x, y - 0.113, z + 0.330), deg(90, 0, 0), fine=0.6)


def flour(P, M, at):
    x, y, z = at
    P.add(lathe('bin', [(0.078, 0.0), (0.084, 0.004), (0.084, 0.200), (0.080, 0.204)], M['cream'], 24), at)
    P.add(lathe('lid', [(0.087, 0.198), (0.088, 0.214), (0.080, 0.222), (0.012, 0.231), (0.012, 0.242), (0.019, 0.250), (0.016, 0.260), (0, 0.262)], M['tomato'], 24), at)
    from kit import roll
    P.add(roll(text('name', 'FLOUR', 0.040, M['tomato'], RIGHTEOUS, 0.0008, 1.1), 0.0843, 0.25), (x, y, z + 0.112))
    P.add(lathe('line', [(0.0845, 0.067), (0.0845, 0.074)], M['tomato'], 24), at, fine=0.6)


def peel(M):
    """The long wooden shovel pizzas go in on, leaning in the corner by the oven."""
    P = Prop('peel', (X0 + 0.30, FLOOR, -0.62), 0.9)
    lean = Prop('peel')
    lean.frame = P.frame @ Matrix.Rotation(-0.13, 4, 'X')
    shape = [(-0.018, 0.93), (-0.03, 0.97), (-0.12, 1.03), (-0.165, 1.10), (-0.172, 1.20), (-0.166, 1.40), (-0.155, 1.43)]
    shape = [(x, z) for x, z in shape] + [(-x, z) for x, z in reversed(shape)]
    lean.add(plate('blade', shape, 0.013, M['maple'], 0.004), (0, -0.006, 0))
    lean.add(tube('pole', [(0, 0, 0.012), (0, 0, 0.98)], lambda t: 0.0155 + 0.0015 * t, M['beech'], 10), fine=0.8)
    lean.add(lathe('end', [(0.0165, 0.004), (0.0175, 0.006), (0.0175, 0.07), (0.0165, 0.072)], M['tomato'], 12), (0, 0, 0), fine=0.6)


def porthole(M, z):
    """A round window with a bolted ring of steel, as if the diner might have to dive."""
    P = Prop('porthole', (X0, 2.1, z), math.pi / 2)
    r = PORT
    ring = [(r - 0.004, -0.12), (r - 0.004, 0.020), (r + 0.012, 0.036), (r + 0.054, 0.036), (r + 0.072, 0.022), (r + 0.076, -0.002)]
    P.add(lathe('ring', ring, M['chrome'], 40), (0, 0, 0), deg(90, 0, 0))
    P.add(lathe('gasket', [(r - 0.018, -0.118), (r - 0.018, -0.098), (r - 0.003, -0.094)], M['rubber'], 36), (0, 0, 0), deg(90, 0, 0), fine=0.4)
    P.add(studs('bolts', [((math.cos(TAU * (i + 0.5) / 10) * (r + 0.036), -0.036, math.sin(TAU * (i + 0.5) / 10) * (r + 0.036)), (0, -1, 0)) for i in range(10)], 0.012, M['chrome'], 6))


from shell import PORT                                  # noqa: E402  (its radius belongs to the wall it is cut from)


def postcard(M):
    P = Prop('postcard', (X0, 2.2, 1.75), math.pi / 2)
    w, h = 0.86, 0.65
    P.add(plate('frame', rrect(w + 0.13, h + 0.13, 0.012, 1), 0.030, M['gilt'], 0.006, [rrect(w + 0.055, h + 0.055, 0.004, 1)]), (0, -0.034, 0))
    P.add(plate('mount', rrect(w + 0.06, h + 0.06, 0.004, 1), 0.004, M['mat_board'], 0, [rrect(w - 0.004, h - 0.004, 0.002, 1)]), (0, -0.018, 0), fine=0.5)
    P.add(picture('card', w, h, M['postcard']), (0, -0.0135, 0), fine=1.45)


def sconce(M):
    """Two cones back to back on a brass arm: one throws its light at the ceiling, one at the floor."""
    P = Prop('sconce', (X0, 2.12, SCONCE), math.pi / 2)
    P.add(lathe('plate', [(0.062, 0.0), (0.064, 0.006), (0.056, 0.014), (0.030, 0.020), (0, 0.021)], M['gilt'], 26), (0, 0, 0), deg(90, 0, 0))
    P.add(tube('arm', [(0, -0.015, 0), (0, -0.095, 0)], 0.0085, M['gilt'], 8), fine=0.6)
    P.add(ball('knuckle', 0.021, M['gilt'], 12, 7), (0, -0.105, 0))
    for s in (1, -1):
        turn = (0, 0, 0) if s > 0 else (math.pi, 0, 0)
        cone = [(0.0135, 0.014), (0.030, 0.055), (0.068, 0.205), (0.0705, 0.210), (0.067, 0.213)]
        P.add(lathe('cone', cone, M['tomato' if s > 0 else 'cream'], 28, 50), (0, -0.105, 0), turn)
        P.add(lathe('live_sconce', [(0.066, 0.212), (0.029, 0.066), (0, 0.060)], M['shade'], 24, 60), (0, -0.105, 0), turn, layer='live_sconce')
        x, y, z = X0 + 0.105, 2.12, SCONCE
        lamp_light('sconce', web(x, y + s * 0.17, z), 15, 0.035, kind='SPOT', aim=web(x, y + s * 2, z), cone=125, blend=0.6)
