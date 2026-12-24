"""
Mobile Jarvis: an evening study cut open at the front. A thought typed on the phone flies off as a paper plane, comes in
through the window, and the robot at the desk catches it and files it in the tray. What is done lands back on the phone.
"""
import math
import numpy as np
from mathutils import Euler, Matrix, Vector
from ground import EDGE, fbm, grid, lin, mix, step
from little import TAU, World, along, ball, blob, box, cyl, land, lathe, limb, loft, metal, paint, painted, plate, sheet, slabs, spline, torus, tube

FLOOR = 0.10
# where the walls stand, and the floor of the room in front of them
WALL = 0.300
# how much bigger the desk and all that is on it are than life
K = 1.30
DESK, TOP = (-0.03, -0.085), 0.098
ROBOT = (0.005, 0.130)
PHONE, PHONE_TURN = (0.500, -0.360), -0.50
WINDOW = (0.335, 0.335)


def floor():
    """Boards of oak, a round rug, and beyond the wall the garden at dusk."""
    x, y = grid(820)
    r = np.hypot(x, y)
    k = step(EDGE - 0.05, EDGE - 0.004, r)
    h = FLOOR * (1 - k) + 0.085 * k
    row = np.floor(y / 0.062)
    shift = (row * 0.37) % 1 * 0.42
    board = np.floor((x + shift) / 0.42)
    tone = np.sin(row * 12.9898 + board * 78.233) * 43758.5453
    tone = tone - np.floor(tone)
    grain = fbm(x * 9, y * 90, 3, 4)
    c = mix(lin('#8a4f28'), lin('#b9743d'), np.clip(0.25 + 0.55 * tone + 0.5 * (grain - 0.5), 0, 1))
    gap = np.minimum(np.abs(y / 0.062 - np.round(y / 0.062)) * 0.062, np.abs((x + shift) / 0.42 - np.round((x + shift) / 0.42)) * 0.42)
    c = mix(c, lin('#4a2612'), step(0.0030, 0.0012, gap))
    # the rug
    q = np.hypot((x + 0.02) / 1.30, y + 0.30) * 0.94
    weave = fbm(x * 120, y * 120, 4, 2)
    deep, red, cream, teal = lin('#15434b'), lin('#b9361f'), lin('#f0dcb2'), lin('#1f6a70')
    a = np.arctan2(y + 0.30, (x + 0.02) / 1.30)
    rug = np.where((q < 0.40)[..., None], deep, c)
    for lo, hi, col in ((0.385, 0.395, cream), (0.335, 0.350, red), (0.20, 0.212, cream), (0.0, 0.10, teal)):
        rug = np.where(((q > lo) & (q < hi))[..., None], col, rug)
    # a ring of little stars, as they had them on everything
    n = 18
    t = (a / TAU * n + 0.5) % 1 - 0.5
    u, v = t * TAU / n * 0.272, q - 0.272
    star = np.minimum(np.abs(u) * 6 + np.abs(v), np.abs(v) * 6 + np.abs(u)) < 0.034
    rug = np.where((star & (q < 0.32) & (q > 0.22))[..., None], lin('#eab04a'), rug)
    c = np.where((q < 0.40)[..., None], rug * (0.82 + 0.36 * weave)[..., None], c)
    # the garden
    out = (y > WALL + 0.02) | (r > EDGE - 0.028)
    grass = mix(lin('#2f5a34'), lin('#4f8746'), fbm(x * 30, y * 30, 5, 4))
    d, _ = along([(0.36, 0.33), (0.40, 0.50), (0.33, 0.66), (0.42, 0.84)], x, y)
    grass = np.where((d < 0.045)[..., None], lin('#c9ae7a') * (0.8 + 0.4 * weave)[..., None], grass)
    c = np.where(out[..., None], grass, c)
    return x, y, r, h, c


def plane(k, m, shade):
    """A paper plane that flies to -y; its middle is where it is held."""
    n, t = (0, -1.0 * k, 0), 0.62 * k
    left = [[n, n], [(-0.02 * k, t, 0.0), (-0.50 * k, t, 0.10 * k)]]
    right = [[n, n], [(0.50 * k, t, 0.10 * k), (0.02 * k, t, 0.0)]]
    keel = [[n, n], [(0.0, t, -0.24 * k), (-0.02 * k, t, 0.0)]]
    keel2 = [[n, n], [(0.02 * k, t, 0.0), (0.0, t, -0.24 * k)]]
    out = []
    for g, mat in ((left, m), (right, m), (keel, shade), (keel2, shade)):
        a, b, c = Vector(g[0][0]), Vector(g[1][0]), Vector(g[1][1])
        # both sides are seen
        e = Vector((0, 0, 0.0025 * k))
        out.append(sheet('wing', [[a + e, a + e], [b + e, c + e]], mat))
        out.append(sheet('wing', [[a - e, a - e], [c - e, b - e]], mat))
    return out


def walls(w):
    """Two pieces of wall that meet in a corner behind the desk; the right one has the window."""
    paper, trim, rail = paint('paper', '#3f7f80', 0.05, 16), paint('trim', '#f3e6c8', 0.04), paint('rail', '#8d4f2a', 0.2, 40)
    foot = (0, WALL, 0.05)
    high = 0.62
    parts = []

    def slab(x0, x1, z0, z1, m=paper, y=WALL, d=0.035):
        b = box('wall', (x1 - x0, d, z1 - z0), m, 0)
        b.location = ((x0 + x1) / 2, y + d / 2, z0)
        parts.append(b)
        return b
    wx0, wx1, wz0, wz1 = 0.190, 0.490, 0.235, 0.560
    x0, x1 = -0.735, 0.735
    # it comes down in steps toward the sides, as if it had been cut out of a house
    for a, b, t in ((x0, -0.60, 0.40), (-0.60, -0.47, 0.50), (-0.47, wx0, high), (wx1, 0.60, high), (0.60, x1, 0.46)):
        slab(a, b, FLOOR - 0.04, t)
        slab(a, b, t, t + 0.016, trim, WALL - 0.006, 0.047)
    slab(wx0, wx1, FLOOR - 0.04, wz0)
    slab(wx0, wx1, wz1, high)
    slab(wx0, wx1, high, high + 0.016, trim, WALL - 0.006, 0.047)
    for a, b in ((x0, wx0), (wx0, wx1), (wx1, x1)):
        slab(a, b, FLOOR - 0.02, FLOOR + 0.030, trim, WALL - 0.008, 0.010)
    # boards up to the height of the desk
    for a, b in ((x0, x1),):
        slab(a, b, FLOOR + 0.03, 0.218, rail, WALL - 0.005, 0.006)
        slab(a, b, 0.218, 0.232, trim, WALL - 0.012, 0.014)
    n = 26
    for i in range(1, n):
        x = x0 + (x1 - x0) * i / n
        slab(x - 0.0018, x + 0.0018, FLOOR + 0.032, 0.217, paint('gap', '#5a2f16', 0.0), WALL - 0.0060, 0.002)
    # the window: a frame, two wings that stand open, and a sill
    for a, b, c, d in ((wx0 - 0.018, wx0, wz0 - 0.018, wz1 + 0.018), (wx1, wx1 + 0.018, wz0 - 0.018, wz1 + 0.018), (wx0, wx1, wz1, wz1 + 0.018)):
        slab(a, b, c, d, trim, WALL - 0.012, 0.060)
    slab(wx0 - 0.030, wx1 + 0.030, wz0 - 0.020, wz0, trim, WALL - 0.040, 0.090)
    glass = paint('pane', '#8fc3cf', 0.03, 9, glow=0.10, night=0.22)
    for s, hx in ((-1, wx0), (1, wx1)):
        wing = []
        ww, hh = 0.142, wz1 - wz0 - 0.008
        for a, b, c, d in ((0, 0.013, 0, hh), (ww - 0.013, ww, 0, hh), (0, ww, 0, 0.013), (0, ww, hh - 0.013, hh), (ww / 2 - 0.004, ww / 2 + 0.004, 0, hh), (0, ww, hh * 0.5 - 0.004, hh * 0.5 + 0.004)):
            q = box('bar', (b - a, 0.012, d - c), trim, 0)
            q.location = (s * -(a + b) / 2, 0, c)
            wing.append(q)
        q = box('glass', (ww - 0.01, 0.003, hh - 0.01), glass, 0)
        q.location = (s * -ww / 2, 0, 0.005)
        wing.append(q)
        w.set(wing, (hx, WALL - 0.004, wz0 + 0.004), s * -math.radians(118), foot=foot, late=0.22)
    w.set(parts, foot=foot, late=0.12)
    # curtains
    cloth = paint('curtain', '#c23a22', 0.10, 24)
    rod = cyl('rod', 0.0058, 0.50, metal('brass', '#f2bd58'), 8)
    rod.rotation_euler, rod.location = (0, math.pi / 2, 0), (0.090, WALL - 0.030, 0.600)
    w.set([rod], foot=foot, late=0.24)
    for s, cx in ((-1, 0.135), (1, 0.545)):
        rows = []
        for t in np.linspace(0, 1, 9):
            z = 0.598 - t * 0.375
            wide = 0.050 * (1 - 0.45 * math.sin(math.pi * min(1, t * 1.25)) ** 2)
            rows.append([(cx + wide * (2 * q - 1) + s * 0.012 * t, WALL - 0.030 + 0.0085 * math.sin(q * TAU * 3.0) - 0.004, z) for q in np.linspace(0, 1, 25)])
        w.set([sheet('curtain', rows, cloth)], foot=foot, late=0.25)
        tie = torus('tie', 0.026, 0.005, paint('tie', '#eab04a', 0.03), 14, 5)
        tie.location = (cx + s * 0.006, WALL - 0.032, 0.445)
        w.set([tie], foot=foot, late=0.25)
    return high


def town(w):
    """What is outside: a few houses with their lights on, trees and a moon."""
    lit = paint('lit', '#ffcf6a', 0.0, glow=0.5, night=7.0)
    hues = ['#7a4a63', '#4d5f86', '#8a5a48', '#54708a']
    roof = paint('roof', '#33303f', 0.1, 30)
    for i, (x, y, a, b, h) in enumerate(((-0.30, 0.58, 0.13, 0.10, 0.25), (-0.12, 0.66, 0.12, 0.10, 0.34), (0.08, 0.60, 0.13, 0.10, 0.21), (0.245, 0.655, 0.11, 0.09, 0.29), (0.505, 0.560, 0.12, 0.10, 0.24), (-0.475, 0.500, 0.12, 0.10, 0.19))):
        m = paint(f'house{i % 4}', hues[i % 4], 0.08, 20)
        parts = [box('house', (a, b, h + 0.03), m, 0)]
        parts[0].location.z = -0.03
        r = plate('gable', [(-a / 2, 0), (a / 2, 0), (0, a * 0.42)], b, m)
        r.location = (0, 0, h)
        parts.append(r)
        for s in (-1, 1):
            q = box('roof', (a * 0.70, b + 0.020, 0.010), roof, 0)
            q.rotation_euler, q.location = (0, s * math.atan2(0.84, 1), 0), (s * a * 0.268, 0, h + a * 0.200)
            parts.append(q)
        panes = [(px, -b / 2, z, 0.020, 0.028, 0.002) for z in np.arange(0.045, h - 0.01, 0.055) for px in (-a * 0.27, a * 0.27) if (i * 7 + int(z * 100) + int(px * 100)) % 4]
        parts.append(slabs('windows', panes, lit))
        back = slabs('windows', panes, lit)
        back.rotation_euler.z = math.pi
        parts.append(back)
        c = box('chimney', (0.018, 0.018, 0.05), roof, 0)
        c.location = (a * 0.26, 0.01, h + a * 0.12)
        parts.append(c)
        w.set(parts, (x, y, FLOOR - 0.01), (0.12, -0.1, 0.05, -0.15, -0.35, 0.3)[i], late=0.30 + 0.03 * i, fine=0.8)
    from little import blob
    green, bark = paint('crown', '#3f7a45', 0.22, 24), paint('bark', '#6a452b', 0.2, 60)
    rng = np.random.default_rng(5)
    for i, (x, y, k) in enumerate(((0.375, 0.735, 0.17), (0.625, 0.430, 0.20), (-0.600, 0.430, 0.18), (0.150, 0.740, 0.14), (-0.23, 0.745, 0.15))):
        b = [(0, 0, 0.92 * k, 0.32 * k)] + [(math.cos(a) * 0.24 * k, math.sin(a) * 0.24 * k, (0.80 + 0.2 * rng.random()) * k, 0.22 * k) for a in np.linspace(0, TAU, 5)[:-1] + rng.random()]
        w.add(blob('crown', b, green, 2, faces=160), (x, y, FLOOR - 0.01), late=0.42)
        w.add(limb('trunk', (0, 0, -0.01), (0, 0, 0.72 * k), 0.05 * k, bark, 0.036 * k, 6), (x, y, FLOOR - 0.01), late=0.42)


def desk(w, brass):
    wood, dark, felt = paint('desk', '#a4562a', 0.22, 26), paint('desk dark', '#7a3d1d', 0.2, 30), paint('felt', '#1d565c', 0.06, 60)
    x, y = DESK
    foot = (x, y, FLOOR)

    def on(ob, px, py, pz, turn=0.0, **more):
        """Somewhere on the desk, in the desk's own size."""
        w.set(ob, (x + px * K, y + py * K, FLOOR + pz * K), turn, K, foot=foot, **more)
    parts = [box('top', (0.60, 0.235, 0.020), wood, 0.006, 2)]
    parts[0].location.z = TOP
    q = box('pad', (0.24, 0.135, 0.0030), felt, 0)
    q.location = (0.02, -0.018, TOP + 0.0195)
    parts.append(q)
    for s in (-1, 1):
        b = box('side', (0.150, 0.195, TOP + 0.004), dark, 0.004, 1)
        b.location.x = s * 0.205
        parts.append(b)
        parts.append(slabs('drawers', [(s * 0.205, -0.0975, z, 0.130, 0.0255, 0.004) for z in (0.018, 0.048, 0.078)], wood))
        parts.append(slabs('pulls', [(s * 0.205, -0.1015, z, 0.030, 0.0045, 0.005) for z in (0.018, 0.048, 0.078)], brass))
    b = box('front', (0.27, 0.012, TOP + 0.002), dark, 0)
    b.location = (0, -0.045, 0)
    parts.append(b)
    on(parts, 0, 0, 0, late=0.36)
    z = TOP + 0.020
    # the lamp
    red, bulb = paint('lamp red', '#d23c24', 0.05), paint('lamp light', '#ffe0a0', 0.0, glow=1.6, night=95.0)
    lx, ly = -0.205, 0.045
    lamp = [lathe('base', [(0, 0), (0.040, 0), (0.040, 0.006), (0.030, 0.012), (0.008, 0.016), (0, 0.016)], red, 18, 40),
            tube('neck', spline([(0, 0, 0.012), (0.0, 0.012, 0.075), (0.006, 0.010, 0.128), (0.026, -0.010, 0.160)], 5), 0.0045, brass, 7)]
    shade = [lathe('shade', [(0.056, -0.052), (0.058, -0.048), (0.044, -0.014), (0.022, 0.006), (0.010, 0.014), (0, 0.016)], red, 22, 40),
             lathe('shade in', [(0.010, -0.002), (0.040, -0.020), (0.0555, -0.0515)], paint('shade in', '#fff0c4', 0.0, glow=0.7, night=11.0), 22, 40), ball('bulb', 0.018, bulb, 10, 8)]
    shade[2].location.z = -0.030
    lay = Matrix.Translation((0.038, -0.020, 0.166)) @ Euler((-0.62, 0.42, 0)).to_matrix().to_4x4()
    for ob in shade:
        ob.data.transform(lay @ ob.matrix_basis)
        ob.matrix_basis = Matrix.Identity(4)
    on(lamp + shade, lx, ly, z, late=0.42, fine=1.3)
    # the tray it files things in, with cards standing in it
    tray, card, tab = paint('tray', '#6d3a1c', 0.2, 60), paint('card', '#fbf4e2', 0.03, glow=0.05, night=0.12), paint('tab', '#d8402c', 0.0)
    parts = []
    for px, py, sx, sy, h in ((0, -0.034, 0.150, 0.006, 0.040), (0, 0.034, 0.150, 0.006, 0.046), (-0.072, 0, 0.006, 0.070, 0.043), (0.072, 0, 0.006, 0.070, 0.043)):
        b = box('tray', (sx, sy, h), tray, 0)
        b.location = (px, py, 0)
        parts.append(b)
    for i in range(11):
        b = box('card', (0.0022, 0.056, 0.052 + 0.004 * ((i * 5) % 3)), card if i % 4 else tab, 0)
        b.location, b.rotation_euler = (-0.060 + 0.0115 * i, 0, 0.003), (0, 0.13, 0)
        parts.append(b)
    on(parts, 0.205, -0.045, z, 0.10, late=0.44, fine=1.5)
    w.mark('tray', (x + 0.205 * K, y - 0.045 * K, FLOOR + (z + 0.050) * K))
    # books, a mug with pencils, and a cup
    for i, (c, a, b, q) in enumerate((('#1f5f66', 0.094, 0.066, 0.05), ('#c9882f', 0.088, 0.062, -0.08), ('#a8321f', 0.080, 0.058, 0.12))):
        b_ = box('book', (a, b, 0.014), paint(f'book{i}', c, 0.06), 0.002, 1)
        p = box('pages', (a - 0.006, b - 0.004, 0.010), card, 0)
        p.location = (0.004, 0, 0.002)
        on([b_, p], -0.125, -0.062, z + 0.0142 * i, q, late=0.42)
    mug = [lathe('mug', [(0, 0), (0.0155, 0), (0.0155, 0.040), (0.0130, 0.040), (0.0125, 0.010), (0, 0.010)], paint('mug', '#2a9aa0', 0.05), 14, 40)]
    for i, c in enumerate(('#f2b531', '#d8402c', '#fbf4e2', '#2f6478')):
        a = TAU * i / 4 + 0.4
        mug.append(limb('pencil', (math.cos(a) * 0.004, math.sin(a) * 0.004, 0.010), (math.cos(a) * 0.017, math.sin(a) * 0.017, 0.070 + 0.006 * (i % 2)), 0.0028, paint(f'pencil{i}', c, 0.0), 0.0018, 5))
    on(mug, -0.268, -0.066, z, late=0.43, fine=1.3)
    # the Mac that does the work, seen from its side: its screen looks at the robot and a little at us
    cream, glass = paint('mac', '#eee0c2', 0.04), paint('mac screen', '#0f2a30', 0.0, glow=0.10, night=0.25)
    light = paint('mac light', '#8fe8d8', 0.0, glow=0.8, night=3.6)
    mac = [loft('mac', [(-0.040, 0.092, 0.110, 0.010, 0, 0.055), (0.030, 0.092, 0.110, 0.010, 0, 0.055), (0.046, 0.072, 0.080, 0.012, 0, 0.055)], cream, 2)]
    mac.append(slabs('screen', [(0, -0.0400, 0.070, 0.070, 0.054, 0.0015)], glass))
    mac.append(slabs('lines', [(-0.012, -0.0416, 0.088, 0.036, 0.004, 0.0008), (-0.004, -0.0416, 0.078, 0.052, 0.004, 0.0008), (-0.014, -0.0416, 0.068, 0.032, 0.004, 0.0008), (-0.001, -0.0416, 0.058, 0.058, 0.004, 0.0008)], light))
    mac.append(slabs('slot', [(0.018, -0.0402, 0.024, 0.034, 0.0032, 0.0012)], paint('ink', '#1c1a1c', 0.0)))
    kb = loft('keys', [(-0.018, 0.096, 0.008, 0.002, 0, 0.004), (0.018, 0.096, 0.016, 0.003, 0, 0.008)], cream, 2)
    kb.location = (0, -0.070, 0)
    mac.append(kb)
    on(mac, -0.088, 0.040, z, 0.55, late=0.42, fine=1.5)


def jarvis(w, brass):
    """The one from the poster: a red body, cream arms and a white head under a glass dome. Sits behind the desk."""
    k = 0.52
    red, cream, dark = paint('jarvis red', '#c93a20', 0.05, 14), paint('jarvis cream', '#f4e6c6', 0.03), paint('joint', '#46423f', 0.05)
    white, ink, glass, cheek = paint('jarvis head', '#fdf6e6', 0.02, glow=0.05, night=0.14), paint('ink', '#1c1a1c', 0.0), paint('dome', '#cfeae6', 0.0, glow=0.15, night=0.35), paint('cheek', '#f08a6a', 0.0)
    at = (*ROBOT, FLOOR + 0.022)
    late = 0.52
    v = lambda *p: tuple(q * k for q in p)
    # a chair, and the trunk out of a barrel
    parts = [box('chair', v(0.44, 0.06, 0.46), paint('leather', '#7e2416', 0.10, 30), 0.05 * k, 2)]
    parts[0].location = v(0, 0.20, 0.16)
    parts += [lathe('trunk', [(q * k, z * k) for q, z in ((0.10, 0.16), (0.165, 0.18), (0.185, 0.30), (0.195, 0.42), (0.175, 0.53), (0.115, 0.585), (0.09, 0.60))], red, 22, 60),
              lathe('belt', [(q * k, z * k) for q, z in ((0.188, 0.285), (0.196, 0.292), (0.198, 0.312), (0.191, 0.320))], brass, 22, 30),
              lathe('collar', [(q * k, z * k) for q, z in ((0.080, 0.595), (0.120, 0.600), (0.128, 0.618), (0.120, 0.634), (0.080, 0.640))], brass, 20, 40)]
    for i, c in enumerate(('#f2b531', '#2a9aa0', '#fbf4e2')):
        g = ball('button', 0.018 * k, paint(f'button{i}', c, 0.0, glow=0.2, night=1.2), 8, 6)
        g.location = v(-0.07 + 0.07 * i, -0.188 + 0.012 * abs(i - 1), 0.46)
        parts.append(g)
    for s in (-1, 1):
        g = ball('shoulder', 0.068 * k, red, 12, 8)
        g.location = v(s * 0.205, 0, 0.525)
        parts.append(g)
    # its right arm holds the cards on the desk
    a, b, c = (Vector(v(*p)) for p in ((-0.215, 0, 0.52), (-0.300, -0.10, 0.355), (-0.195, -0.215, 0.335)))
    parts += [limb('arm', a, b, 0.040 * k, cream, 0.036 * k, 9), limb('arm', b, c, 0.036 * k, cream, 0.042 * k, 9)]
    for p, r, m in ((b, 0.043, dark), (c, 0.040, dark)):
        g = ball('joint', r * k, m, 9, 6)
        g.location = p
        parts.append(g)
    hold = box('cards', v(0.10, 0.07, 0.022), paint('card', '#fbf4e2', 0.03, glow=0.05, night=0.12), 0)
    hold.location, hold.rotation_euler = Vector(v(-0.150, -0.265, 0.318)), (0.25, 0.0, 0.5)
    parts.append(hold)
    w.set(parts, at, 0, late=late, fine=1.7)
    # the head turns after the planes
    n = (at[0], at[1], at[2] + 0.640 * k)
    head = [loft('head', [(z * k, a_ * k, b_ * k, r * k) for z, a_, b_, r in ((0.030, 0.17, 0.15, 0.06), (0.050, 0.235, 0.205, 0.085), (0.120, 0.265, 0.230, 0.095), (0.190, 0.245, 0.215, 0.090), (0.225, 0.17, 0.15, 0.065))], white, 5, axis='Z')]
    for s in (-1, 1):
        e = ball('eye', 0.028 * k, ink, 10, 8, 1.35)
        e.location = v(s * 0.056, -0.098, 0.142)
        g = ball('spark', 0.009 * k, paint('spark', '#ffffff', 0.0, glow=1.0, night=4.0), 6, 5)
        g.location = v(s * 0.056 + 0.010, -0.124, 0.158)
        q = ball('cheek', 0.018 * k, cheek, 8, 6)
        q.location = v(s * 0.097, -0.088, 0.093)
        r = cyl('ear', 0.044 * k, 0.034 * k, red, 14, 0.006 * k)
        r.rotation_euler, r.location = (0, s * math.pi / 2, 0), v(s * 0.122, 0, 0.120)
        head += [e, g, q, r]
    head.append(tube('smile', [v(x, -0.1175 + 0.22 * x * x, z) for x, z in ((-0.036, 0.094), (-0.018, 0.083), (0, 0.079), (0.018, 0.083), (0.036, 0.094))], 0.0055 * k, ink, 5))
    # the dome: only its rim and a gleam on it, or it would hide the face
    head.append(torus('rim', 0.168 * k, 0.012 * k, glass, 26, 6))
    head[-1].location.z = 0.010 * k
    arc = lambda a0, a1, turn: [v(math.cos(turn) * 0.172 * math.cos(t), math.sin(turn) * 0.172 * math.cos(t), 0.062 + 0.205 * math.sin(t)) for t in np.linspace(a0, a1, 9)]
    for turn, a0, a1 in ((0.15, 0.0, math.pi / 2), (math.pi - 0.15, 0.0, math.pi / 2), (math.pi / 2, 0.0, math.pi / 2)):
        head.append(tube('rib', arc(a0, a1, turn), 0.0055 * k, glass, 5))
    head.append(tube('gleam', arc(0.55, 1.20, math.radians(-128)), 0.0085 * k, paint('spark', '#ffffff', 0.0), 5))
    head.append(cyl('mast', 0.007 * k, 0.085 * k, dark, 6))
    head[-1].location.z = 0.262 * k
    g = ball('tip', 0.026 * k, paint('mast tip', '#e2452f', 0.0, glow=0.3, night=3.4), 10, 7)
    g.location.z = 0.360 * k
    head.append(g)
    w.set(head, n, 0, move='head', foot=at, late=late, fine=2.0)
    w.pivot('head', n, 0)
    # and its left arm goes up to meet them. It is lit as it holds one
    sh = Vector(v(0.215, 0, 0.525))
    el, ha = Vector(v(0.345, -0.050, 0.470)), Vector(v(0.445, -0.155, 0.640))
    arm = [limb('arm', sh, el, 0.040 * k, cream, 0.036 * k, 9), limb('arm', el, ha, 0.036 * k, cream, 0.042 * k, 9)]
    for p, r, m in ((el, 0.043, dark), (ha, 0.040, dark)):
        g = ball('joint', r * k, m, 9, 6)
        g.location = p
        arm.append(g)
    d = (ha - el).normalized()
    for q in (-1, 0, 1):
        arm.append(limb('finger', ha, ha + (d * 0.065 + Vector((0.022 * q, -0.018, 0.010 * abs(q)))) * k, 0.013 * k, dark, 0.009 * k, 5))
    shoulder = (at[0] + sh.x, at[1] + sh.y, at[2] + sh.z)
    w.set(arm, at, 0, move='arm', late=late, fine=1.7)
    w.pivot('arm', shoulder, 0)
    w.mark('hand', (at[0] + ha.x + d.x * 0.06 * k, at[1] + ha.y + d.y * 0.06 * k, at[2] + ha.z + d.z * 0.06 * k))


def phone(w):
    """As high as a door, so that one can read who writes to whom."""
    k, turn, at = 0.42, PHONE_TURN, (*PHONE, FLOOR)
    case, page = paint('phone', '#1d2127', 0.03), paint('chat', '#d9ecdf', 0.02, glow=0.14, night=0.70)
    lean = 0.10
    lay = Matrix.Translation((0, 0, 0.012)) @ Euler((-lean, 0, 0)).to_matrix().to_4x4()
    parts = [box('phone', (0.50 * k, 0.050 * k, 1.0 * k), case, 0.024 * k, 3)]
    f = -0.0260 * k
    parts.append(slabs('chat', [(0, f + 0.0010, 0.5 * k, 0.455 * k, 0.945 * k, 0.0016)], page))
    mine, theirs, bar, ink, faint, blue = (paint(f'chat{c}', c, 0.0, glow=0.13, night=0.70) for c in ('#bfe8a0', '#fffdf6', '#2f7f9a', '#27313a', '#8fa0a0', '#2f9ad0'))
    y = f - 0.0010
    q = lambda x, z, a, b, u=0: (x * k, y - 0.0009 * u, z * k, a * k, b * k, 0.0008)
    parts.append(slabs('bar', [q(0, 0.905, 0.455, 0.100)], bar))
    parts.append(slabs('white', [q(0.035, 0.915, 0.22, 0.024, 1), q(0.0, 0.882, 0.15, 0.013, 1), q(-0.02, 0.080, 0.32, 0.052, 0)], theirs))
    parts.append(slabs('his', [q(-0.045, 0.545, 0.30, 0.105), q(-0.060, 0.245, 0.27, 0.110)], theirs))
    parts.append(slabs('mine', [q(0.050, 0.735, 0.30, 0.130), q(0.080, 0.405, 0.24, 0.085)], mine))
    parts.append(slabs('text', [q(0.030, 0.765, 0.24, 0.015, 1), q(0.010, 0.735, 0.20, 0.015, 1), q(0.035, 0.705, 0.25, 0.015, 1), q(-0.070, 0.565, 0.22, 0.015, 1), q(-0.090, 0.533, 0.18, 0.015, 1),
                                q(0.065, 0.418, 0.18, 0.015, 1), q(0.045, 0.390, 0.14, 0.015, 1), q(-0.055, 0.268, 0.17, 0.015, 1), q(-0.065, 0.236, 0.15, 0.015, 1)], ink))
    parts.append(slabs('hint', [q(-0.09, 0.080, 0.15, 0.013, 1)], faint))
    face = cyl('face', 0.032 * k, 0.0015, paint('chat face', '#e2452f', 0.0, glow=0.15, night=0.8), 16)
    face.rotation_euler, face.location = (math.pi / 2, 0, 0), (-0.145 * k, y - 0.0004, 0.905 * k)
    send = cyl('send', 0.032 * k, 0.0015, blue, 16)
    send.rotation_euler, send.location = (math.pi / 2, 0, 0), (0.180 * k, y + 0.0002, 0.080 * k)
    parts += [face, send]
    tick = [(-0.026, 0.002), (-0.018, 0.010), (-0.008, -0.001), (0.018, 0.026), (0.026, 0.018), (-0.008, -0.017)]
    p = plate('tick', [(a * k * 0.9, b * k * 0.9) for a, b in tick], 0.0016, paint('chat tick', '#2fae54', 0.0, glow=0.2, night=1.2))
    p.location = (-0.170 * k, y - 0.0012, 0.248 * k)
    parts.append(p)
    prop = limb('prop', (0, 0.05 * k, 0.72 * k), (0, 0.34 * k, -0.01), 0.013 * k, metal('steel', '#dfe9f0'), sides=7)
    for ob in parts:
        ob.data.transform(lay @ ob.matrix_basis)
        ob.matrix_basis = Matrix.Identity(4)
    w.set(parts + [prop], at, turn, late=0.48, fine=1.9)
    c, s = math.cos(turn), math.sin(turn)
    out = lambda x, y_, z: (at[0] + c * x - s * y_, at[1] + s * x + c * y_, at[2] + z)
    # the note that comes back when it is done: a bubble with a tick that pops up beside the phone
    bub, white = paint('bubble', '#2fae54', 0.0, glow=0.18, night=1.0), paint('spark2', '#fffdf2', 0.0, glow=0.3, night=1.8)
    b = loft('bubble', [(-0.008, 0.120, 0.085, 0.030), (0.008, 0.120, 0.085, 0.030)], bub, 4)
    tail = plate('point', [(0.020, -0.038), (0.050, -0.060), (0.044, -0.028)], 0.012, bub)
    p = plate('tick', [(a * 1.35, b_ * 1.35 - 0.004) for a, b_ in tick], 0.006, white)
    p.location.y = -0.010
    spot = out(-0.155, -0.020, 0.400)
    w.set([b, tail, p], spot, turn, move='done', foot=at, late=0.58, fine=1.5)
    w.pivot('done', spot, turn)
    w.mark('send', out(0.075, -0.030, 0.050))


def shelf(w):
    """Books, a globe and a radio on the left, and the picture that hangs over it."""
    wood, gold = paint('shelf', '#8d4f2a', 0.2, 40), metal('brass', '#f2bd58')
    at = (-0.505, 0.225, FLOOR)
    parts = []
    for z in (0.0, 0.112, 0.224):
        b = box('board', (0.270, 0.090, 0.012), wood, 0)
        b.location.z = z
        parts.append(b)
    for s in (-1, 1):
        b = box('side', (0.012, 0.090, 0.236), wood, 0)
        b.location.x = s * 0.129
        parts.append(b)
    b = box('back', (0.260, 0.006, 0.230), paint('desk dark', '#7a3d1d', 0.2, 30), 0)
    b.location.y = 0.040
    parts.append(b)
    rng = np.random.default_rng(7)
    hues = ['#1f5f66', '#c9882f', '#a8321f', '#f0dcb2', '#2f6478', '#7e4fa0', '#4f8746']
    for z, a, b_ in ((0.012, -0.120, 0.120), (0.124, -0.120, 0.010)):
        x = a
        while x < b_ - 0.02:
            t, h = rng.uniform(0.013, 0.024), rng.uniform(0.066, 0.092)
            q = box('book', (t - 0.002, 0.064, h), paint(f'spine{int(rng.integers(0, 7))}', hues[int(rng.integers(0, 7))], 0.06), 0)
            q.location = (x + t / 2, -0.004, z)
            parts.append(q)
            x += t
    w.set(parts, at, 0, late=0.30, fine=0.9)
    # the globe
    sea, landm = paint('sea', '#2f8a96', 0.05, 20), paint('lands', '#d9a441', 0.05)
    g = ball('globe', 0.040, sea, 18, 12)
    g.location.z = 0.066
    parts = [g, lathe('foot', [(0, 0), (0.024, 0), (0.024, 0.005), (0.006, 0.012), (0.005, 0.022), (0, 0.022)], gold, 14, 40)]
    ring = torus('ring', 0.046, 0.0028, gold, 24, 5)
    ring.rotation_euler, ring.location = (math.pi / 2, 0.4, 0), (0, 0, 0.066)
    parts.append(ring)
    for a, b_, r in ((0.3, 0.4, 0.022), (-0.5, 0.1, 0.018), (-0.15, -0.5, 0.016), (0.9, -0.2, 0.017), (-1.2, 0.5, 0.016)):
        d = Vector((math.sin(a) * math.cos(b_), -math.cos(a) * math.cos(b_), math.sin(b_)))
        q = lathe('land', [(r, 0), (r * 0.8, 0.0035), (0, 0.0045)], landm, 9, 60)
        q.data.transform(Matrix.Translation(d * 0.0375) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4())
        q.location.z = 0.066
        parts.append(q)
    w.set(parts, (at[0] - 0.070, at[1], FLOOR + 0.236), 0, foot=at, late=0.36, fine=1.3)
    # a plant on it, and one on the floor
    plant(w, (at[0] + 0.070, at[1], FLOOR + 0.236), 0.12, 2, at)
    # an abstract picture, as on the poster
    frame = [box('frame', (0.170, 0.014, 0.205), paint('frame', '#3b2314', 0.1), 0.003, 1)]
    frame.append(slabs('canvas', [(0, -0.0070, 0.1025, 0.146, 0.181, 0.0012)], paint('canvas', '#f2dfb4', 0.05)))
    disc = cyl('disc', 0.026, 0.0016, paint('disc', '#d8402c', 0.0), 18)
    disc.rotation_euler, disc.location = (math.pi / 2, 0, 0), (0.026, -0.0080, 0.135)
    frame.append(disc)
    for i in range(6):
        a = math.pi * i / 6
        frame.append(limb('ray', (-0.026 - math.cos(a) * 0.036, -0.0088, 0.080 - math.sin(a) * 0.036), (-0.026 + math.cos(a) * 0.036, -0.0088, 0.080 + math.sin(a) * 0.036), 0.0016, paint('ink', '#1c1a1c', 0.0), sides=4))
    w.set(frame, (-0.245, WALL - 0.008, 0.355), 0, foot=(-0.245, WALL, 0.05), late=0.26, fine=1.2)


def plant(w, at, k, seed, foot=None):
    rng = np.random.default_rng(seed)
    pot, leaf = paint('pot', '#c8402c', 0.08), [paint(f'leaf{i}', c, 0.2, 30) for i, c in enumerate(('#3f7d4a', '#55944f', '#2f6a45'))]
    parts = [lathe('pot', [(0, 0), (0.24 * k, 0), (0.30 * k, 0.36 * k), (0.33 * k, 0.38 * k), (0.33 * k, 0.44 * k), (0.28 * k, 0.44 * k), (0.27 * k, 0.40 * k), (0, 0.40 * k)], pot, 14, 40)]
    for i in range(11):
        a, reach, high = TAU * i / 11 * 2.0 + rng.uniform(-0.2, 0.2), rng.uniform(0.45, 0.85) * k, rng.uniform(0.75, 1.35) * k
        c, s = math.cos(a), math.sin(a)
        rows = []
        for t in (0, 0.25, 0.5, 0.75, 1):
            out, z = reach * t ** 1.2, 0.40 * k + high * (math.sin(t * 2.1) / math.sin(1.7) * 0.62)
            wide = 0.105 * k * math.sin(math.pi * min(1, 0.10 + 0.88 * t)) + 0.004 * k
            rows.append([(c * out - s * wide * v, s * out + c * wide * v, z + abs(v) * wide * 0.35) for v in (-1, 0, 1)])
        parts.append(sheet('leaf', rows, leaf[i % 3]))
    w.set(parts, at, 0, late=0.5, foot=foot or at)


def cat(w, at, turn):
    """It sits on the rug and follows the planes with its eyes."""
    fur, pale, ink = paint('fur', '#dd8d3c', 0.08, 60, lines=('#a9571a', 30)), paint('fur pale', '#f9e9cb', 0.05), paint('ink', '#1c1a1c', 0.0)
    k = 0.094
    body = blob('body', [(0, 0.16 * k, 0.34 * k, 0.36 * k), (0, 0.02 * k, 0.62 * k, 0.28 * k), (0, -0.05 * k, 0.86 * k, 0.20 * k), (0.20 * k, 0.06 * k, 0.24 * k, 0.24 * k), (-0.20 * k, 0.06 * k, 0.24 * k, 0.24 * k)], fur, 2, 80, 420)
    parts = [body]
    bib = ball('bib', 0.17 * k, pale, 9, 7, 1.35)
    bib.location = (0, -0.17 * k, 0.74 * k)
    parts.append(bib)
    for s in (-1, 1):
        parts.append(limb('leg', (s * 0.11 * k, -0.16 * k, 0.60 * k), (s * 0.13 * k, -0.25 * k, 0.07 * k), 0.085 * k, fur, 0.065 * k, 8))
        for x, y in ((0.13, -0.30), (0.27, -0.20)):
            paw = ball('paw', 0.088 * k, pale, 8, 6, 0.72)
            paw.location = (s * x * k, y * k, 0.060 * k)
            parts.append(paw)
    ring = [(0.10, 0.44, 0.10), (0.40, 0.40, 0.08), (0.56, 0.12, 0.08), (0.50, -0.20, 0.09), (0.34, -0.38, 0.13)]
    parts.append(tube('tail', spline([tuple(v * k for v in p) for p in ring], 4), lambda t: (0.095 - 0.030 * t) * k, fur, 8))
    w.set(parts, at, turn, late=0.56, fine=1.4)

    # the head, from the neck up
    head = ball('head', 0.285 * k, fur, 16, 12, 0.88)
    head.location = (0, -0.03 * k, 0.20 * k)
    top = [head]
    for s in (-1, 1):
        ear = lathe('ear', [(0.105 * k, 0), (0.070 * k, 0.12 * k), (0, 0.25 * k)], fur, 7, 30)
        ear.location = (s * 0.165 * k, 0.0, 0.345 * k)
        ear.rotation_euler = (0, s * 0.30, 0)
        inner = lathe('inner ear', [(0.058 * k, 0), (0.038 * k, 0.08 * k), (0, 0.17 * k)], paint('nose', '#d0705c', 0.0), 6, 30)
        inner.location = (s * 0.165 * k, -0.052 * k, 0.360 * k)
        inner.rotation_euler = (0, s * 0.30, 0)
        eye = ball('eye', 0.050 * k, paint('eye', '#b7d65a', 0.0, glow=0.25), 8, 6)
        eye.location = (s * 0.105 * k, -0.255 * k, 0.225 * k)
        slit = ball('slit', 0.030 * k, ink, 7, 5, 1.35)
        slit.location = (s * 0.108 * k, -0.286 * k, 0.228 * k)
        cheek = ball('cheek', 0.070 * k, pale, 8, 6, 0.8)
        cheek.location = (s * 0.050 * k, -0.262 * k, 0.130 * k)
        top += [ear, inner, eye, slit, cheek]
        for q in (-0.10, 0.10):
            top.append(tube('whisker', [(s * 0.09 * k, -0.30 * k, 0.135 * k), (s * 0.34 * k, -0.27 * k, (0.135 + q) * k)], 0.006 * k, pale, 3))
    n = ball('nose', 0.026 * k, paint('nose', '#d0705c', 0.0), 6, 5)
    n.location = (0, -0.322 * k, 0.165 * k)
    neck = (at[0] + math.sin(turn) * 0.05 * k, at[1] - math.cos(turn) * 0.05 * k, at[2] + 0.97 * k)
    w.set(top + [n], neck, turn, move='gaze', foot=at, late=0.56, fine=1.7)
    w.pivot('gaze', neck, turn)


def build():
    x, y, r, h, c = floor()
    w = World()
    w.add(land('land', x, y, h, c, painted('land', 0, 90, 0.04), r < EDGE), late=0, foot=(0, 0, 0))
    brass = metal('brass', '#f2bd58')
    walls(w)
    town(w)
    desk(w, brass)
    jarvis(w, brass)
    phone(w)
    shelf(w)
    plant(w, (-0.665, -0.050, FLOOR), 0.20, 6)
    plant(w, (0.655, 0.165, FLOOR), 0.19, 8)
    # an armchair with a cat's cushion in the front left, and a lamp to read by
    red, leg = paint('armchair', '#d08a2e', 0.10, 26), paint('leg', '#3b2314', 0.1)
    chair = [box('seat', (0.150, 0.140, 0.050), red, 0.014, 2), box('back', (0.150, 0.040, 0.150), red, 0.014, 2)]
    chair[0].location.z, chair[1].location = 0.022, (0, 0.062, 0.040)
    for s in (-1, 1):
        b = box('arm', (0.030, 0.140, 0.078), red, 0.012, 2)
        b.location = (s * 0.078, 0, 0.022)
        chair.append(b)
        for q in (-1, 1):
            chair.append(limb('leg', (s * 0.062, q * 0.052, 0.030), (s * 0.070, q * 0.060, 0), 0.006, leg, 0.004, 6))
    cushion = box('cushion', (0.080, 0.028, 0.080), paint('cushion', '#1f6a70', 0.08), 0.012, 2)
    cushion.location, cushion.rotation_euler = (0.010, 0.030, 0.075), (-0.25, 0, 0)
    chair.append(cushion)
    w.set(chair, (-0.500, -0.350, FLOOR), 0.90, 1.35, late=0.50)
    cat(w, (-0.030, -0.500, FLOOR), 0.85)
    # the desk lamp fills the room, the moon comes in at the window, and the phone shines on the carpet
    w.lamp((-0.10, -0.10, 0.50), '#ffd49a', 1.7, 0, 0.10)
    w.lamp((-0.28, -0.46, 0.42), '#ffc98a', 0.55, 0, 0.10)
    w.lamp((0.47, -0.47, 0.30), '#cfeee4', 0.22, 0, 0.08)
    # three planes: two on their way, one that turns up at the end as the answer
    paper, shade = paint('plane', '#ffffff', 0.0, glow=0.10, night=0.35), paint('plane shade', '#d5dde0', 0.0, glow=0.05, night=0.22)
    for i, (px, py, pz, t) in enumerate(((0.300, -0.030, 0.560, -1.9), (0.100, -0.250, 0.500, -2.4), (0.360, -0.200, 0.440, 2.2))):
        w.set(plane(0.066, paper, shade), (px, py, pz), t, move=f'plane{i}', foot=(PHONE[0], PHONE[1], FLOOR), late=0.62 + 0.03 * i, fine=1.6)
        w.pivot(f'plane{i}', (px, py, pz), t)
    w.mark('window', ((0.190 + 0.490) / 2, WALL, 0.440))
    return w
