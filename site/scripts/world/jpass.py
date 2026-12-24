"""
jpass: a vault that serves machines. A blindfolded robot hands in sealed letters, more robots queue behind it, and every
letter signs one of them in at the desk on the right. The keys hang behind the round door, and nobody ever gets to see one.
"""
import math
import numpy as np
from mathutils import Matrix, Vector
from ground import EDGE, fbm, grid, lin, mix, step
from little import TAU, World, along, ball, box, cyl, land, lathe, letter, limb, loft, metal, new_object, paint, painted, plate, robot, sheet, slabs, spline, torus, tube

FLOOR = 0.10
# the round door: its middle, its size, and where its hinge stands
VX, VY, VZ, R = 0.14, 0.30, 0.40, 0.262
HINGE, SWUNG = (VX + 0.305, VY - 0.055), math.radians(118)
QUEUE = [(-0.06, -0.86), (-0.20, -0.66), (-0.40, -0.45), (-0.56, -0.20), (-0.60, 0.04), (-0.54, 0.20)]
ROBOT, FACING, TALL = (-0.53, 0.20), math.radians(100), 0.345


def floor():
    """Polished stone in rays that go out from the door, brass between them, and a runner for those who wait."""
    x, y = grid(820)
    r = np.hypot(x, y)
    k = step(EDGE - 0.05, EDGE - 0.004, r)
    h = FLOOR * (1 - k) + 0.085 * k
    dx, dy = x - VX, y - (VY - 0.02)
    d, a = np.hypot(dx, dy), np.arctan2(dy, dx) + TAU
    wide = TAU / 32
    ray, ring = np.floor(a / wide), np.searchsorted([0.235, 0.47, 0.72, 0.98], d)
    stone = fbm(x * 7, y * 7, 11, 5)
    vein = step(0.035, 0.0, np.abs(fbm(x * 5 + 3, y * 5, 12, 4) - 0.5))
    pale, deep = mix(lin('#86c6be'), lin('#a6dcd0'), stone), mix(lin('#337b88'), lin('#4596a1'), stone)
    c = np.where((((ray + ring) % 2) == 0)[..., None], pale, deep)
    c = mix(c, lin('#d3efe6'), vein * 0.26)
    gold = lin('#e3ad45')
    off = np.abs((a / wide + 0.5) % 1 - 0.5) * wide * d
    c = mix(c, gold, step(0.0045, 0.0022, off) * (d > 0.235))
    for q in (0.235, 0.47, 0.72, 0.98):
        c = mix(c, gold, step(0.0055, 0.003, np.abs(d - q)))
    c = mix(c, lin('#16404b'), step(0.232, 0.226, d))
    # a keyhole let into the floor in front of the door
    kx, ky = x - 0.17, y + 0.36
    hole = (np.hypot(kx, ky - 0.035) < 0.058) | ((np.abs(kx) < 0.022 + 0.30 * np.clip(0.02 - ky, 0, 1) * 0.6) & (ky < 0.02) & (ky > -0.105))
    plate_ = np.hypot(kx / 0.8, ky) < 0.165
    edge = np.abs(np.hypot(kx / 0.8, ky) - 0.150) < 0.006
    c = np.where(plate_[..., None], gold * (0.86 + 0.3 * stone)[..., None], c)
    c = np.where((edge | hole)[..., None], lin('#16323b'), c)
    q, _ = along(QUEUE, x, y)
    red = mix(lin('#b3261c'), lin('#cf3a28'), fbm(x * 60, y * 60, 13, 2))
    c = np.where((q < 0.078)[..., None], red, c)
    c = np.where(((q > 0.060) & (q < 0.068))[..., None], gold, c)
    c = np.where((r > EDGE - 0.035)[..., None], mix(lin('#16323b'), gold, step(0.004, 0.002, np.abs(r - EDGE + 0.030))), c)
    return x, y, r, h, c


def lockers(w, blue, brass):
    """The wall round the back, in bays that step up toward the middle, and in every bay rows of little doors."""
    rng = np.random.default_rng(3)
    rows_ = [2, 3, 4, 5, 6, 6, 6, 6, 5, 4, 3, 2]
    a0, a1 = math.radians(-13), math.radians(193)
    q = (a1 - a0) / len(rows_)
    half = 0.79 * math.tan(q / 2)
    wall, cap = paint('wall', '#3f7888', 0.08, 14), paint('cornice', '#efe0bd', 0.05)
    doors = [paint(f'door{c}', c, 0.10, 12) for c in ('#8fc6c9', '#78b3bd', '#aad8d4', '#e6ad4e')]
    for i, n in enumerate(rows_):
        a = a0 + q * (i + 0.5)
        at, turn = (math.cos(a) * 0.79, math.sin(a) * 0.79, FLOOR), a - math.pi / 2
        high, late = 0.030 + n * 0.064, 0.24 + 0.05 * abs(i - 5.5) / 5.5
        foot = (at[0], at[1], 0.05)
        more = dict(foot=foot, late=late)
        b = box('bay', (half * 2, 0.045, high + 0.05), wall, 0)
        b.location = (0, 0.0225, -0.05)
        w.set([b], at, turn, fine=0.55, **more)
        b = box('cornice', (half * 2 + 0.012, 0.066, 0.020), cap, 0.006, 1)
        b.location = (0, 0.016, high)
        w.set([b], at, turn, **more)
        b = box('trim', (half * 2, 0.058, 0.007), brass, 0)
        b.location = (0, 0.019, high - 0.007)
        w.set([b], at, turn, fine=0.7, **more)
        places = {}
        plates, knobs = [], []
        for row in range(n):
            for col in range(3):
                x, z = (col - 1) * (half * 2 - 0.040) / 3, 0.018 + 0.064 * (row + 0.5)
                kind, out = (3 if rng.random() < 0.09 else int(rng.integers(0, 3))), (0.040 if rng.random() < 0.05 else 0.010)
                places.setdefault(kind, []).append((x, 0, z, (half * 2 - 0.040) / 3 - 0.007, 0.056, out))
                plates.append((x, -out, z + 0.012, 0.030, 0.011, 0.002))
                knobs.append((x, -out, z - 0.012, 0.013, 0.013, 0.007))
        for kind, items in places.items():
            w.set([slabs('doors', items, doors[kind])], at, turn, **more)
        w.set([slabs('plates', plates, cap), slabs('knobs', knobs, brass)], at, turn, fine=1.3, **more)
    # pillars between the bays, with a lamp on each
    globe = paint('globe', '#fff0cd', 0.0, glow=7.0, night=9.0)
    for i in range(len(rows_) + 1):
        a = a0 + q * i
        high = 0.055 + 0.064 * max(rows_[max(0, i - 1)], rows_[min(len(rows_) - 1, i)])
        at = (math.cos(a) * 0.785, math.sin(a) * 0.785, FLOOR)
        g = ball('globe', 0.026, globe, 12, 8)
        g.location.z = high + 0.034
        parts = [lathe('pillar', [(0.026, 0), (0.026, 0.02), (0.018, 0.03), (0.018, high - 0.02), (0.024, high - 0.008), (0.024, high + 0.006), (0.010, high + 0.012), (0, high + 0.012)], cap, 10, 40), g]
        w.set(parts, at, a - math.pi / 2, foot=(at[0], at[1], 0.05), late=0.27 + 0.05 * abs(i - 6) / 6)
        w.lamp((math.cos(a) * 0.715, math.sin(a) * 0.715, FLOOR + high + 0.034), '#ffd59a', 0.42)


def keys(brass, steel):
    """Three rows of them on their rods: only the middle row is loose."""
    def key(long, m, teeth):
        parts = [torus('bow', 0.017, 0.0052, m, 14, 6)]
        parts[0].rotation_euler, parts[0].location = (math.pi / 2, 0, 0), (0, 0, -0.017)
        parts.append(cyl('shaft', 0.0048, long, m, 7))
        parts[-1].location = (0, 0, -0.032 - long)
        for i, wide in enumerate(teeth):
            parts.append(box('tooth', (wide, 0.0055, 0.0085), m, 0))
            parts[-1].location = (wide / 2, 0, -0.030 - long + 0.013 * i)
        return parts
    out = {'still': [], 'loose': []}
    for row, (z, n, long) in enumerate(((0.130, 5, 0.040), (0.018, 6, 0.050), (-0.098, 5, 0.040))):
        for i in range(n):
            x = (i - (n - 1) / 2) * (0.062 if n == 6 else 0.066)
            for p in key(long + 0.006 * ((i * 3 + row) % 3), steel if (i + row) % 4 == 2 else brass, ((0.017, 0.012) if (i + row) % 2 else (0.012, 0.018, 0.010))):
                p.location += Vector((x, 0, z))
                p.rotation_euler.z = 0
                out['loose' if row == 1 else 'still'].append(p)
        rod = cyl('rod', 0.0045, 0.40, steel, 6)
        rod.rotation_euler, rod.location = (0, math.pi / 2, 0), (-0.20, 0, z)
        out['still'].append(rod)
    return out


def vault(w, blue, brass, steel, gold):
    up = (math.pi / 2, 0, 0)
    foot = (VX, VY, 0.05)

    def round_(name, prof, m, seg=48, y=VY, rot=up, smooth=38):
        ob = lathe(name, prof, m, seg, smooth)
        ob.rotation_euler, ob.location = rot, (VX, y, VZ)
        return ob
    parts = [
        round_('drum', [(0, -0.40), (0.31, -0.40), (0.33, -0.385), (0.33, -0.10)], blue),
        round_('drum', [(0.33, -0.10), (0.33, -0.030), (0.352, -0.026), (0.362, -0.010), (0.362, 0.034), (0.348, 0.052), (0.306, 0.056)], blue),
        round_('ring', [(0.306, 0.056), (0.303, 0.068), (0.280, 0.068), (0.276, 0.056)], brass),
        round_('reveal', [(0.276, 0.056), (0.272, 0.030), (0.252, 0.024), (0.248, 0.0)], steel),
        round_('tunnel', [(0.248, 0.0), (0.246, -0.20)], gold, 40),
        round_('back', [(0.246, -0.20), (0, -0.20)], paint('velvet', '#8f2418', 0.14, 40), 40),
        # the lamp is hidden behind the rim
        round_('light', [(0.2455, -0.012), (0.236, -0.022), (0.2455, -0.034)], paint('vault light', '#ffd27a', 0.0, glow=20.0, night=30.0), 40),
    ]
    for d in (-0.12, -0.25):
        parts.append(round_('band', [(0.329, d - 0.018), (0.340, d - 0.014), (0.340, d + 0.014), (0.329, d + 0.018)], brass))
    for i in range(24):
        a = TAU * (i + 0.5) / 24
        s = lathe('stud', [(0.0125, 0), (0.0105, 0.007), (0, 0.011)], brass, 7, 60)
        s.rotation_euler, s.location = up, (VX + math.cos(a) * 0.330, VY - 0.052, VZ + math.sin(a) * 0.330)
        parts.append(s)
    # a floor to walk on, a step up to it, and what the drum rests on
    b = box('walk', (0.36, 0.20, 0.010), paint('walk', '#b98a3c', 0.15), 0)
    b.location = (VX, VY + 0.098, VZ - 0.172)
    parts.append(b)
    for r, z, m in ((0.215, 0.018, steel), (0.170, 0.036, brass), (0.165, 0.040, paint('step', '#efe0bd', 0.06))):
        s = lathe('step', [(r, 0), (r, z - 0.003), (r - 0.003, z), (0, z)], m, 28, 40)
        s.location = (VX, VY - 0.075, FLOOR)
        parts.append(s)
    for s in (-1, 1):
        b = box('foot', (0.12, 0.34, 0.13), blue, 0.012, 1)
        b.location = (VX + s * 0.285, VY + 0.19, FLOOR - 0.01)
        parts.append(b)
    w.set(parts, foot=foot, late=0.16)
    ks = keys(brass, steel)
    for p in ks['still'] + ks['loose']:
        p.location += Vector((VX, VY + 0.120, VZ))
    w.set(ks['still'], foot=foot, late=0.16, fine=1.8)
    w.set(ks['loose'], foot=foot, late=0.16, fine=1.8, move='keys')
    w.pivot('keys', (VX, VY + 0.120, VZ + 0.018))
    # the post that the door hangs on
    post = [cyl('post', 0.021, 0.46, steel, 14, 0.004)]
    post[0].location = (*HINGE, VZ - 0.23)
    for z in (-0.20, -0.02, 0.16):
        c = cyl('collar', 0.029, 0.045, brass, 14, 0.004)
        c.location = (*HINGE, VZ + z)
        post.append(c)
    for z in (-0.13, 0.09):
        b = box('arm', (0.060, 0.075, 0.050), blue, 0.008, 1)
        b.location = (HINGE[0] - 0.005, HINGE[1] + 0.045, VZ + z)
        post.append(b)
    w.set(post, foot=foot, late=0.18)

    # the door in two halves. What faces the keys was lit as it stands open, what faces the street as it is shut
    cx, cy = VX - HINGE[0], VY - HINGE[1]

    def leaf(name, prof, m, seg=48, smooth=38):
        ob = lathe(name, prof, m, seg, smooth)
        ob.rotation_euler, ob.location = up, (cx, cy, VZ)
        return ob
    inner = [leaf('inner', [(0, -0.006), (0.150, -0.006), (0.158, 0.004), (0.225, 0.004), (0.232, 0.030), (0.268, 0.034), (0.268, 0.050)], steel),
             leaf('cog', [(0, -0.040), (0.050, -0.040), (0.062, -0.032), (0.062, -0.006)], brass, 24),
             leaf('hoop', [(0.128, -0.006), (0.130, -0.018), (0.146, -0.018), (0.148, -0.006)], brass, 40)]
    for i in range(10):
        a = TAU * (i + 0.5) / 10
        c, s = math.cos(a), math.sin(a)
        inner.append(limb('bolt', (cx + c * 0.060, cy + 0.024, VZ + s * 0.060), (cx + c * 0.222, cy + 0.024, VZ + s * 0.222), 0.0125, steel if i % 2 else brass, sides=9))
        inner.append(limb('sleeve', (cx + c * 0.150, cy + 0.022, VZ + s * 0.150), (cx + c * 0.186, cy + 0.022, VZ + s * 0.186), 0.020, blue, sides=8))
    w.set(inner, (*HINGE, 0), SWUNG, move='door', foot=(*HINGE, 0.05), late=0.16)
    w.pivot('door', (*HINGE, 0), SWUNG)
    front = [leaf('front', [(0.268, 0.050), (0.268, 0.066), (0.256, 0.078), (0.186, 0.080), (0.180, 0.090), (0.096, 0.092), (0.090, 0.100), (0, 0.100)], blue),
             leaf('line', [(0.176, 0.089), (0.174, 0.096), (0.160, 0.096), (0.158, 0.090)], brass, 40)]
    for i in range(16):
        a = TAU * (i + 0.5) / 16
        s = lathe('stud', [(0.0125, 0), (0.0105, 0.007), (0, 0.011)], brass, 7, 60)
        s.rotation_euler, s.location = up, (cx + math.cos(a) * 0.220, cy - 0.078, VZ + math.sin(a) * 0.220)
        front.append(s)
    for z in (-0.11, 0.11):
        b = box('strap', (0.215, 0.022, 0.044), steel, 0.006, 1)
        b.location = (-0.100, -0.020, VZ + z - 0.022)
        front.append(b)
    shut = (HINGE[0], HINGE[1] - 0.16, 0)
    w.set(front, shut, 0, move='front', foot=(HINGE[0], HINGE[1], 0.05), late=0.16)
    w.pivot('front', shut, 0)
    # its wheel
    hub = (VX, VY - 0.135, VZ)
    wheel = [torus('wheel', 0.088, 0.0095, brass, 32, 8), lathe('hub', [(0.026, -0.030), (0.026, 0.0), (0.030, 0.006), (0.022, 0.018), (0, 0.022)], brass, 16, 40)]
    for ob in wheel:
        ob.rotation_euler = up
    for i in range(6):
        a = TAU * i / 6
        c, s = math.cos(a), math.sin(a)
        wheel.append(limb('spoke', (c * 0.018, 0, s * 0.018), (c * 0.110, 0, s * 0.110), 0.0062, brass, sides=7))
        g = ball('grip', 0.0125, brass, 8, 6)
        g.location = (c * 0.114, 0, s * 0.114)
        wheel.append(g)
    lit = (hub[0], hub[1] - 0.16, hub[2])
    w.set(wheel, lit, 0, move='wheel', foot=(hub[0], hub[1], 0.05), late=0.16, fine=1.5)
    w.pivot('wheel', lit, 0)
    c, s = math.cos(SWUNG), math.sin(SWUNG)
    dx, dy = hub[0] - HINGE[0], hub[1] - HINGE[1]
    w.stand.update(door=((*HINGE, 0), SWUNG), front=((*HINGE, 0), SWUNG), wheel=((HINGE[0] + c * dx - s * dy, HINGE[1] + s * dx + c * dy, VZ), SWUNG))
    w.mark('hinge', (*HINGE, 0))
    w.mark('hub', hub)


def ahead(d, side=0.0, up=0.0):
    """A place in front of the robot at the slot."""
    c, s = math.sin(FACING), -math.cos(FACING)
    return (ROBOT[0] + c * d - s * side, ROBOT[1] + s * d + c * side, FLOOR + up)


def desk(w, blue, brass, steel):
    """Where one signs in: a terminal with the form on its screen, and a flag that pops up when it went through."""
    at, turn = (0.50, -0.42, FLOOR), math.radians(-24)
    wood, cream, dark = paint('desk', '#a8602f', 0.22, 22), paint('case', '#eee0c2', 0.05), paint('screen', '#0c241c', 0.0, glow=0.06, night=0.10)
    light = paint('phosphor', '#7df0a0', 0.0, glow=0.9, night=3.2)
    parts = [box('top', (0.29, 0.17, 0.016), wood, 0.004, 1)]
    parts[0].location.z = 0.115
    for x in (-0.115, 0.115):
        b = box('drawers', (0.052, 0.14, 0.115), blue, 0.004, 1)
        b.location.x = x
        parts.append(b)
        parts.append(slabs('pulls', [(x, -0.070, z, 0.030, 0.007, 0.006) for z in (0.03, 0.062, 0.094)], brass))
    parts.append(loft('case', [(0.055, 0.130, 0.125, 0.020, 0, 0.196), (0.040, 0.150, 0.140, 0.022, 0, 0.202), (-0.035, 0.168, 0.150, 0.024, 0, 0.207), (-0.047, 0.164, 0.146, 0.024, 0, 0.207)][::-1], cream, 3))
    b = plate('bezel', [(p * 0.140, q * 0.104) for p, q in ((-0.5, -0.5), (0.5, -0.5), (0.5, 0.5), (-0.5, 0.5))], 0.004, dark, 0.0)
    b.location = (0, -0.050, 0.211)
    parts.append(b)
    y, z = -0.0505, 0.211
    line = lambda x, u, wide, high=0.0045: (x, y, z + u, wide, high, 0.001)
    parts.append(slabs('form', [line(0, 0.035, 0.060, 0.007), line(-0.030, 0.0155, 0.044, 0.0035), line(0, 0.0215, 0.112, 0.0018), line(0, 0.0085, 0.112, 0.0018), line(-0.0555, 0.015, 0.0018, 0.013), line(0.0555, 0.015, 0.0018, 0.013),
                                line(0, 0.0005, 0.112, 0.0018), line(0, -0.0145, 0.112, 0.0018), line(-0.0555, -0.007, 0.0018, 0.015), line(0.0555, -0.007, 0.0018, 0.015)]
                       + [line(-0.043 + 0.0125 * i, -0.007, 0.0068, 0.0068) for i in range(8)] + [line(0, -0.033, 0.052, 0.013)], light))
    keyboard = loft('keyboard', [(-0.030, 0.150, 0.010, 0.003, 0, 0.005), (0.030, 0.150, 0.024, 0.004, 0, 0.012)], cream, 2)
    keyboard.location = (0, -0.088 + 0.03, 0.131)
    parts.append(keyboard)
    w.set(parts, at, turn, late=0.42, fine=1.4)
    # the flag stands up in the light, and sinks into the case behind the screen
    green, white = paint('yes', '#34a853', 0.02, glow=0.22, night=1.6), paint('tick', '#fffdf2', 0.0, glow=0.25, night=1.8)
    f = [cyl('disc', 0.052, 0.014, green, 26, 0.004), cyl('stick', 0.0055, 0.075, steel, 7)]
    f[0].rotation_euler, f[0].location = (math.pi / 2, 0, 0), (0, 0.007, 0.060)
    f[1].location.z = -0.055
    t = [(-0.030, 0.002), (-0.021, 0.011), (-0.009, -0.001), (0.021, 0.029), (0.030, 0.020), (-0.009, -0.019)]
    f.append(plate('check', t, 0.004, white))
    f[2].location = (0, -0.011, 0.055)
    c, s = math.cos(turn), math.sin(turn)
    top = (at[0] - s * 0.010, at[1] + c * 0.010, FLOOR + 0.300)
    w.set(f, top, turn, move='flag', foot=(at[0], at[1], FLOOR), late=0.44, fine=1.6)
    w.pivot('flag', top, turn)


def plant(w, at, k, seed):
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
    w.set(parts, at, 0, late=0.5)


def build():
    x, y, r, h, c = floor()
    w = World()
    w.add(land('land', x, y, h, c, painted('land', 0, 90, 0.03), r < EDGE), late=0, foot=(0, 0, 0))
    blue, gold = paint('vault', '#2f6478', 0.07, 9), paint('inside', '#f0b54e', 0.10, 12)
    brass, steel, tin = metal('brass', '#f2bd58'), metal('steel', '#dfe9f0'), metal('tin', '#d3e0e8')
    lockers(w, blue, brass)
    vault(w, blue, brass, steel, gold)

    # the cabinet that takes the letters, and the pipe they go up through
    box_ = (-0.262, 0.235, FLOOR)
    hatch = 0.247
    parts = [box('cabinet', (0.112, 0.140, 0.30), blue, 0.010, 2), box('lid', (0.124, 0.152, 0.016), brass, 0.005, 1)]
    parts[1].location.z = 0.298
    for a, m in ((box('mouth', (0.006, 0.112, 0.082), brass, 0.002, 1), brass),):
        a.location = (-0.057, 0, hatch - 0.041)
        parts.append(a)
    parts.append(box('slit', (0.004, 0.090, 0.064), paint('slit', '#0b1114', 0.0), 0))
    parts[-1].location = (-0.0590, 0, hatch - 0.032)
    parts.append(slabs('sign', [(0, -0.070, 0.225, 0.080, 0.054, 0.005)], paint('paper sign', '#fbf4e2', 0.03, glow=0.1, night=0.5)))
    for s in (-1, 1):
        parts.append(limb('fold', (s * 0.038, -0.0765, 0.250), (0, -0.0770, 0.222), 0.0020, paint('ink', '#1c1a1c', 0.0), sides=4))
    q = cyl('wax', 0.0095, 0.004, paint('wax', '#d8321f', 0.02, night=0.25, glow=0.05), 10)
    q.rotation_euler, q.location = (math.pi / 2, 0, 0), (0, -0.075, 0.221)
    parts.append(q)
    w.set(parts, box_, 0, late=0.30, fine=1.2)
    path = spline([(-0.262, 0.250, 0.40), (-0.262, 0.265, 0.50), (-0.245, 0.310, 0.585), (-0.175, 0.360, 0.635), (-0.090, 0.390, 0.625)], 5)
    w.add(tube('pipe', path, 0.024, brass, 10), foot=(-0.262, 0.25, FLOOR), late=0.34)
    for i in (1, 7, 13, 18):
        g, d = Vector(path[i]), (Vector(path[i + 1]) - Vector(path[i])).normalized()
        o = lathe('collar', [(0.024, -0.010), (0.031, -0.008), (0.031, 0.008), (0.024, 0.010)], steel, 12, 30)
        o.data.transform(d.to_track_quat('Z', 'Y').to_matrix().to_4x4())
        w.add(o, g, foot=(-0.262, 0.25, FLOOR), late=0.34)

    # the one at the slot, with a crate of letters in front of it
    red = paint('blindfold', '#d42a1c', 0.05, 30)
    joint = paint('joint', '#46586a', 0.06)
    body, arm = robot(TALL, tin, steel, joint, red)
    at = (*ROBOT, FLOOR)
    w.set(body, at, FACING, late=0.52, fine=1.5)
    c_, s_ = math.cos(FACING), math.sin(FACING)
    out = lambda a, b, z: (ROBOT[0] + (c_ * a - s_ * b) * TALL, ROBOT[1] + (s_ * a + c_ * b) * TALL, FLOOR + z * TALL)
    w.set(arm, at, FACING, late=0.52, fine=1.5, move='arm')
    w.pivot('arm', out(-0.195, 0, 0.762), FACING)
    held = out(-0.085, -0.47, 0.715)
    w.set(letter(TALL), held, FACING, late=0.54, fine=2.2, move='letter', foot=at)
    w.pivot('letter', held, FACING)
    crate = ahead(0.112, 0.030)
    wood = paint('crate', '#b77b41', 0.25, 40)
    parts = []
    for px, py, sx, sy in ((0, -0.052, 0.076, 0.008), (0, 0.052, 0.076, 0.008), (-0.034, 0, 0.008, 0.10), (0.034, 0, 0.008, 0.10)):
        b = box('board', (sx, sy, 0.085), wood, 0)
        b.location = (px, py, 0)
        parts.append(b)
    for i in range(6):
        for p in letter(TALL * 0.88, '#d8321f')[:1]:
            p.location += Vector((-0.024 + 0.0095 * i, 0.004 * ((i * 5) % 3 - 1), 0.066 + 0.006 * ((i * 7) % 4)))
            parts.append(p)
    w.set(parts, crate, FACING, late=0.5)

    # those behind it
    path = [Vector((*v[:2], 0)) for v in spline([(a, b, 0) for a, b in QUEUE], 14)]
    for i, (t, k, hue) in enumerate(((0.62, 0.225, metal('copper', '#f0a07a')), (0.44, 0.205, paint('mint', '#8fc7b0', 0.05)), (0.26, 0.235, paint('mustard', '#e8a93a', 0.05)))):
        n = round(t * (len(path) - 1))
        p, d = path[n], (path[n + 1] - path[n - 1]).normalized()
        turn = math.atan2(d.x, -d.y)
        body, arm = robot(k, hue, steel, joint, red, fine=False)
        spot = (p.x, p.y, FLOOR)
        w.set(body + arm, spot, turn, late=0.60 + 0.06 * i, fine=1.3, move='line')
        q, s = math.cos(turn), math.sin(turn)
        a, b = -0.085 * k, -0.47 * k
        w.set(letter(k), (p.x + q * a - s * b, p.y + s * a + q * b, FLOOR + 0.715 * k), turn, late=0.60 + 0.06 * i, fine=1.6, move='line', foot=spot)
    w.pivot('line', (*path[round(0.44 * (len(path) - 1))][:2], FLOOR))
    # a red rope keeps them in line
    rope, last = paint('rope', '#c22a1e', 0.05), None
    for t in (0.14, 0.32, 0.50, 0.68):
        n = round(t * (len(path) - 1))
        d = (path[n + 1] - path[n - 1]).normalized()
        p = path[n] + Vector((d.y, -d.x, 0)) * 0.122
        w.set([lathe('post', [(0, 0), (0.026, 0), (0.026, 0.006), (0.007, 0.014), (0.0055, 0.115), (0.012, 0.122), (0.012, 0.132), (0, 0.140)], brass, 12, 40)], (p.x, p.y, FLOOR), late=0.45)
        if last is not None:
            mid = (p + last) / 2
            w.add(tube('rope', spline([(*last[:2], FLOOR + 0.118), (*last.lerp(p, 0.25)[:2], FLOOR + 0.088), (*mid[:2], FLOOR + 0.078), (*last.lerp(p, 0.75)[:2], FLOOR + 0.088), (*p[:2], FLOOR + 0.118)], 3), 0.0075, rope, 6), foot=(mid.x, mid.y, FLOOR), late=0.47)
        last = p
    desk(w, blue, brass, steel)
    # what the open vault and the screen throw into the room
    w.lamp((VX, VY - 0.20, VZ), '#ffc266', 1.6, 0.5, 0.12)
    w.lamp((0.455, -0.525, FLOOR + 0.21), '#7df0a0', 0.10, 0, 0.05)
    plant(w, (0.665, 0.255, FLOOR), 0.17, 4)
    plant(w, (-0.33, 0.52, FLOOR), 0.17, 6)
    return w
