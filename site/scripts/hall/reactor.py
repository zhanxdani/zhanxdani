"""
The reactor oven: a riveted copper boiler with a round mouth, a stone to bake on and a green core over it,
three gauges on an enamel collar, and a ring of fuel rods round its flue. It keeps the web scene's place
and the height of its mouth (src/scene/zones/ReactorOven.tsx, zones/kitchen.ts). The site turns the core
and the needles, lowers the rods, and writes the two texts it owns: the warning and the names of the rods.
"""
import math
import os
from mathutils import Matrix, Vector
from kit import (TAU, Prop, arc, ball, box, curved, cyl, gem, lathe, loft, on, picture, plate, roll, rrect, sector, sheet, spline, studs, sweep, text, torus, tube, web, wrap)
from paint import WORK, paint, deg

HERE = os.path.dirname(os.path.abspath(__file__))
RIGHTEOUS = os.path.join(HERE, '..', '..', 'public', 'fonts', 'Righteous.ttf')
AT = (-2.5, 0, -1.8)
R = 1.0
MOUTH = 1.25            # the height of the middle of the mouth
HOLE = 0.485
STONE = 0.945
DECK = 2.405            # the plate on top that the rods go down through
RODS = 0.45


def mats(M):
    M.update(
        copper=paint('copper', '#c9713f', rough=0.3, metal=1, vary=0.17, grain=4, dust=0, grime=0.9, clay='#8a4a2c', dirt='#4d7364'),
        copperband=paint('copperband', '#d98a56', rough=0.24, metal=1, vary=0.1, dust=0, grime=0.8, clay='#8a4a2c', dirt='#3f4a3a'),
        iron=paint('iron', '#3a3733', rough=0.55, metal=1, vary=0.12, dust=0.25, grime=0.7, clay='#2e2b28'),
        firebrick=paint('firebrick', '#b98a62', rough=0.95, vary=0.1, dust=0, grime=0.7, bricks=(15, 11)),
        hearth=paint('hearth', '#b9a68c', rough=0.9, vary=0.14, dust=0, grime=0.5),
        porcelain=paint('porcelain', '#e9dcc4', rough=0.18, dust=0, grime=0.8, coat=0.5),
        hazard=paint('hazard', '#ffffff', rough=0.5, picture=os.path.join(WORK, 'hazard.png'), grime=0.8, dust=0.2, vary=0.06),
        core=paint('core', '#5cff7a', glow=3.0),
        jewel=paint('jewel', '#ff3b2a', glow=1.0),
        jewelgreen=paint('jewelgreen', '#46d06a', glow=0.6),
        jewelamber=paint('jewelamber', '#ffb14a', glow=0.6),
        yellow=paint('yellow', '#f0bc1c', rough=0.38, wear=0.5, dust=0, coat=0.3),
        redlead=paint('redlead', '#b5261a', rough=0.35, wear=0.6, dust=0.1, coat=0.3),
        **{f'dial-{k}': paint(f'dial-{k}', '#ffffff', rough=0.35, picture=os.path.join(WORK, f'dial-{k}.png'), grime=0.35, dust=0, vary=0.03, coat=0.5) for k in ('core', 'temp', 'crust')},
    )
    return M


def build(M):
    mats(M)
    P = Prop('reactor', AT)
    vessel(P, M)
    mouth(P, M)
    panel(P, M)
    top(P, M)
    pipes(P, M)
    from shell import lamp_light
    lamp_light('core', web(AT[0], 1.315, AT[2] + 0.24), 34, 0.13, (0.30, 1.0, 0.42))


def rivets(P, M, rows, mat='copperband', r=0.0125):
    P.add(studs('rivets', [(q, Vector((q.x, q.y, 0))) for q in rows], r, M[mat]))


def row(R_, a0, a1, up, gap=0.11):
    n = max(1, round((a1 - a0) * R_ / gap))
    return [on(R_, a0 + (a1 - a0) * (i + 0.5) / n, up) for i in range(n)]


def column(R_, a, z0, z1, gap=0.11):
    n = max(1, round((z1 - z0) / gap))
    return [on(R_, a, z0 + (z1 - z0) * (i + 0.5) / n) for i in range(n)]


def vessel(P, M):
    # what it stands on
    P.add(lathe('plinth', [(1.0, 0.128), (1.105, 0.128), (1.125, 0.12)], M['iron'], 48), fine=0.6)
    P.add(wrap('stripes', 1.13, 0.11, M['hazard'], 48, taper=0.996), (0, 0, 0.01), fine=0.8)
    # three courses of plates, the ones beside the mouth laid over the front one
    seam = 0.74
    P.add(curved('front', R, -seam, seam, 0.60, 1.84, M['copper'], hole=(HOLE + 0.055, MOUTH)))
    for s in (-1, 1):
        a0, a1 = sorted((s * (seam - 0.05), s * 2.3))
        P.add(curved('side', R + 0.006, a0, a1, 0.60, 1.84, M['copper']), fine=0.8)
    P.add(curved('skirt', R + 0.006, -2.3, 2.3, 0.12, 0.64, M['copper']), fine=0.8)
    P.add(curved('shoulder', R + 0.006, -2.3, 2.3, 1.81, 2.18, M['copper']), fine=0.7)
    # hoops where the courses meet
    for z in (0.62, 1.825):
        band = [(0.005, z - 0.042), (0.014, z - 0.038), (0.014, z + 0.038), (0.005, z + 0.042)]
        P.add(sweep('hoop', arc(R, -2.3, 2.3), band, M['copperband']))
        rivets(P, M, row(R + 0.0145, -2.2, 2.2, z, 0.115))
    for s in (-1, 1):
        rivets(P, M, column(R + 0.0062, s * (seam - 0.022), 0.68, 1.78))
        rivets(P, M, column(R + 0.0062, s * 1.62, 0.68, 1.78))
        rivets(P, M, column(R + 0.0062, s * 1.18, 0.17, 0.57))
    P.add(sweep('foot', arc(R, -2.3, 2.3), [(0.0, 0.215), (0.02, 0.205), (0.028, 0.18), (0.028, 0.125), (0.05, 0.12)], M['iron']), fine=0.6)
    rivets(P, M, row(R + 0.0285, -2.2, 2.2, 0.165, 0.125), 'iron', 0.015)

    # the name, on an enamel plate that follows the boiler
    w, h, z = 0.47, 0.088, 0.415
    P.add(curved('plate', R + 0.022, -w - 0.02, w + 0.02, z - h, z + h, M['brass'], 0.06, 0.02))
    P.add(curved('enamel', R + 0.026, -w, w, z - h + 0.018, z + h - 0.018, M['tomato'], 0.06, 0.004))
    P.add(roll(text('name', 'REACTOR OVEN', 0.094, M['brass'], RIGHTEOUS, 0.0018, 1.06), R + 0.0268), (0, 0, z + 0.022))
    P.add(roll(text('name', 'MODEL II   EST. 1955', 0.030, M['cream'], RIGHTEOUS, 0.0012, 1.25), R + 0.0275), (0, 0, z - 0.048))
    for s in (-1, 1):
        P.add(studs('screws', [(on(R + 0.026, s * (w - 0.022), z), on(1, s * (w - 0.022), 0))], 0.010, M['brass'], 8))


def ahead(P, ob, up, out, **more):
    """Stands a turned thing on its side, so that its axis points at whoever is in front of the oven."""
    P.add(ob, (0, -out, up), deg(90, 0, 0), **more)


def mouth(P, M):
    # a heavy ring, bolted on
    ring = [(HOLE + 0.05, -0.16), (HOLE + 0.05, 0.045), (HOLE + 0.10, 0.054), (HOLE + 0.112, 0.066), (HOLE + 0.112, 0.094), (HOLE + 0.100, 0.106),
            (HOLE + 0.052, 0.110), (HOLE + 0.036, 0.118), (HOLE + 0.018, 0.120), (HOLE + 0.004, 0.112), (HOLE - 0.002, 0.095), (HOLE - 0.002, 0.0)]
    ahead(P, lathe('ring', ring, M['brass'], 56), MOUTH, 1.0)
    bolts = []
    for i in range(16):
        t = TAU * (i + 0.5) / 16
        bolts.append(((math.cos(t) * (HOLE + 0.078), -1.1075, MOUTH + math.sin(t) * (HOLE + 0.078)), (0, -1, 0)))
    P.add(studs('bolts', bolts, 0.0165, M['brass'], 6, 0.55))
    # the lining: a short throat, then a room as round as a beehive
    prof = [(HOLE - 0.002, 1.005), (HOLE - 0.004, 0.84), (HOLE + 0.05, 0.76), (0.60, 0.68), (0.665, 0.50), (0.675, 0.28), (0.63, 0.03), (0.54, -0.16), (0.42, -0.29), (0.26, -0.375), (0.04, -0.40)]
    grid = [[(math.sin(TAU * k / 36) * r, -out, MOUTH + math.cos(TAU * k / 36) * r) for k in range(37)] for r, out in prof]
    P.add(sheet('lining', grid, M['firebrick'], smooth=70), fine=0.55)
    # the stone, and the steel lip in front of it that a peel rests on
    half = 0.66
    deep = [(-half, 0.40), (half, 0.40), (half, -0.62), (0.40, -0.80), (0.374, -0.86), (0.374, -1.02), (-0.374, -1.02), (-0.374, -0.86), (-0.40, -0.80), (-half, -0.62)]
    slab = plate('stone', [(x, y) for x, y in deep], 0.05, M['hearth'], 0.004)
    P.add(slab, (0, 0, STONE), deg(-90, 0, 0), fine=0.8)
    lip = plate('lip', [(-0.372, 0.0), (0.372, 0.0), (0.372, 0.10), *[(math.cos(t) * 0.07 + 0.302, 0.17 + math.sin(t) * 0.07) for t in (0, 0.4, 0.8, 1.2, math.pi / 2)],
                          *[(-0.302 - math.sin(t) * 0.07, 0.17 + math.cos(t) * 0.07) for t in (0, 0.4, 0.8, 1.2, math.pi / 2)], (-0.372, 0.10)], 0.016, M['stainless'], 0.004)
    P.add(lip, (0, -1.012, STONE - 0.002), deg(90, 0, 0))
    for s in (-1, 1):
        P.add(tube('stay', [(s * 0.27, -1.20, STONE - 0.02), (s * 0.27, -1.115, STONE - 0.17)], 0.0085, M['chrome'], 8), fine=0.6)

    # the core: a crystal in three brass orbits, between two porcelain insulators
    C = Vector((0, -0.24, 1.315))
    P.add(gem('live_core', 0.135, M['core'], 1), C, layer='live_core')
    for i in range(3):
        P.add(torus('orbit', 0.232, 0.0072, M['brass'], 32, 5), C, (math.radians(62), 0, i * TAU / 6 + 0.35), fine=0.7)
    for i in range(3):
        a, t = i * TAU / 6 + 0.35, 0.9 + i * 2.1
        p = Matrix.Rotation(a, 3, 'Z') @ Matrix.Rotation(math.radians(62), 3, 'X') @ Vector((math.cos(t) * 0.232, math.sin(t) * 0.232, 0))
        P.add(ball('electron', 0.021, M['core'], 10, 6), C + p, layer='live_electrons')
    for up, turn in ((0.232, 0), (-0.232, math.pi)):
        ribs = [(0.0, 0.0), (0.016, 0.002), (0.02, 0.012)]
        for i in range(4):
            z = 0.02 + i * 0.026
            ribs += [(0.026 + i * 0.003, z), (0.048 + i * 0.004, z + 0.007), (0.048 + i * 0.004, z + 0.014)]
        P.add(lathe('insulator', ribs + [(0.036, 0.128), (0.036, 0.40 if up > 0 else 0.16)], M['porcelain'], 14, 40), C + Vector((0, 0, up)), (turn, 0, 0), fine=0.8)


def panel(P, M):
    """The collar over the mouth: three gauges, lamps and switches between them."""
    r, z, h, wide = R + 0.03, 2.005, 0.145, 1.02
    P.add(curved('collar', r, -wide, wide, z - h, z + h, M['mint'], 0.07, 0.03))
    for s in (-1, 1):
        P.add(sweep('trim', arc(r, -wide, wide), [(0.0, z + s * h - 0.012), (0.009, z + s * h - 0.008), (0.012, z + s * h), (0.009, z + s * h + 0.008), (-0.01, z + s * h + 0.010)], M['chrome']))
    for i, (kind, a) in enumerate((('core', -0.60), ('temp', 0.0), ('crust', 0.60))):
        big = 0.172 if i == 1 else 0.158
        face = Matrix.Translation(on(r, a, z)) @ Matrix.Rotation(a, 4, 'Z')
        case = [(big, -0.03), (big, 0.036), (big - 0.004, 0.046), (big - 0.012, 0.050), (big - 0.021, 0.047), (big - 0.024, 0.036), (big - 0.026, 0.028)]
        P.add(lathe('gauge', case, M['chrome'], 36), face @ Vector((0, 0, 0)), (math.pi / 2, 0, a))
        d = (big - 0.025) * 2
        P.add(disc_picture('dial', d / 2, M[f'dial-{kind}']), face @ Vector((0, -0.029, 0)), (0, 0, a), fine=1.7)
        P.add(needle(M, big), face @ Vector((0, -0.036, 0)), (0, 0, a), layer=f'live_needle{i}')
        P.add(lathe('boss', [(0.016, 0.028), (0.016, 0.040), (0.011, 0.044), (0, 0.045)], M['chrome'], 16), face @ Vector((0, 0, 0)), (math.pi / 2, 0, a), fine=0.6)
    # between them: a pair of lamps over a pair of switches
    k = 0
    for a in (-0.305, 0.305):
        for j, dx in enumerate((-0.028, 0.028)):
            q = a + dx / r
            face = Matrix.Translation(on(r, q, z + 0.045)) @ Matrix.Rotation(q, 4, 'Z')
            P.add(lathe('bezel', [(0.0185, -0.004), (0.0185, 0.008), (0.0145, 0.011), (0.0125, 0.007)], M['chrome'], 16), face @ Vector((0, 0, 0)), (math.pi / 2, 0, q), fine=0.7)
            lamp = lathe('live_jewels', [(0.0125, 0.005), (0.011, 0.012), (0.006, 0.0165), (0, 0.018)], M[('jewelgreen', 'jewelamber', 'jewelamber', 'jewelgreen')[k]], 14)
            lamp['i'] = k
            P.add(lamp, face @ Vector((0, 0, 0)), (math.pi / 2, 0, q), layer='live_jewels')
            face = Matrix.Translation(on(r, q, z - 0.045)) @ Matrix.Rotation(q, 4, 'Z')
            P.add(lathe('nut', [(0.0125, -0.002), (0.0125, 0.005), (0.007, 0.007), (0.0065, 0.012)], M['chrome'], 6, 20), face @ Vector((0, 0, 0)), (math.pi / 2, 0, q), fine=0.6)
            up = 1 if (k * 7) % 3 else -1
            P.add(tube('bat', [face @ Vector((0, -0.008, 0)), face @ Vector((0, -0.032, up * 0.014))], lambda t: 0.0032 + 0.0022 * t, M['chrome'], 8), fine=0.6)
            k += 1
    # the warning lamp beside the mouth, and under it the plate the site writes on
    a, z = 0.74, 0.845
    face = Matrix.Translation(on(R + 0.006, a, z)) @ Matrix.Rotation(a, 4, 'Z')
    P.add(box('lampbox', (0.105, 0.05, 0.105), M['black'], 0.01, 2), face @ Vector((0, -0.024, -0.0525)), (0, 0, a))
    P.add(lathe('lampring', [(0.042, 0.045), (0.042, 0.056), (0.036, 0.060), (0.033, 0.054)], M['chrome'], 20), face @ Vector((0, 0, 0)), (math.pi / 2, 0, a))
    P.add(lathe('live_crit', [(0.0335, 0.053), (0.031, 0.072), (0.022, 0.086), (0.010, 0.0925), (0, 0.0935)], M['jewel'], 18), face @ Vector((0, 0, 0)), (math.pi / 2, 0, a), layer='live_crit')
    for t in (0.0, math.pi / 2):
        cage = [Vector((math.cos(t) * math.cos(b) * 0.043, -0.052 - math.sin(b) * 0.05, math.sin(t) * math.cos(b) * 0.043)) for b in (math.pi * i / 8 for i in range(9))]
        P.add(tube('cage', cage, 0.003, M['chrome'], 5), face @ Vector((0, 0, 0)), (0, 0, a), fine=0.6)
    half, z = 0.31, 0.735
    P.add(curved('signback', R + 0.021, a - half - 0.012, a + half + 0.012, z - 0.036, z + 0.036, M['black'], 0.08, 0.02))
    q = wrap('live_text', R + 0.0225, 0.053, M['hidden'], 8, half * 2, a)
    lay_text(q, 0)
    P.add(q, (0, 0, z - 0.0265), layer='live_text')

    # what one should have read before leaning on it
    a = -0.93
    face = Matrix.Translation(on(R + 0.006, a, 1.25)) @ Matrix.Rotation(a, 4, 'Z')
    P.add(lathe('warning', [(0.135, -0.02), (0.135, 0.006), (0.130, 0.011), (0, 0.011)], M['yellow'], 36), face @ Vector((0, 0, 0)), (math.pi / 2, 0, a))
    front = face @ Vector((0, -0.0122, 0))
    P.add(sector('leaf', 0, 0.026, 0, TAU, M['ink'], 20), front, (0, 0, a), fine=0.4)
    for i in range(3):
        P.add(sector('leaf', 0.040, 0.112, TAU * i / 3 + math.pi - math.pi / 6, TAU * i / 3 + math.pi + math.pi / 6, M['ink'], 8), front, (0, 0, a), fine=0.4)


# The two texts the site paints on one canvas: where each stands in it (u0, v0, u1, v1), from below.
TEXTS = {0: (0.0, 0.875, 1.0, 1.0), 1: (0.0, 0.0, 1.0, 0.875)}


def lay_text(ob, which):
    u0, v0, u1, v1 = TEXTS[which]
    for loop in ob.data.uv_layers['UVMap'].data:
        u, v = loop.uv
        loop.uv = (u0 + (u1 - u0) * u, v0 + (v1 - v0) * v)


def disc_picture(name, r, mat, seg=40):
    """A round picture facing -Y."""
    import bmesh
    from kit import new_object
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new('UVMap')
    f = bm.faces.new([bm.verts.new((math.cos(TAU * i / seg) * r, 0, math.sin(TAU * i / seg) * r)) for i in range(seg)])
    f.normal_update()
    if f.normal.y > 0:
        f.normal_flip()
    for loop in f.loops:
        loop[uv].uv = (loop.vert.co.x / r / 2 + 0.5, loop.vert.co.z / r / 2 + 0.5)
    return new_object(name, bm, mat)


def needle(M, big):
    """Points straight up; the site turns it about its boss."""
    long = big * 0.66
    return plate('live_needle', [(-0.0055, -big * 0.2), (0.0055, -big * 0.2), (0.0042, 0), (0.0009, long), (-0.0009, long), (-0.0042, 0)], 0.003, M['ink'], 0.0)


def top(P, M):
    dome = [(R + 0.004, 2.165), (R - 0.004, 2.20), (0.965, 2.255), (0.90, 2.305), (0.81, 2.345), (0.70, 2.372), (0.615, 2.385)]
    P.add(lathe('dome', dome, M['copper'], 56, 60), fine=0.7)
    P.add(torus('rim', 1.004, 0.013, M['copperband'], 56, 5), (0, 0, 2.172), fine=0.7)
    rivets(P, M, [Vector((math.sin(a) * 0.945, -math.cos(a) * 0.945, 2.268)) for a in (-2.2 + 4.4 * i / 32 for i in range(33))])
    # the deck, with a slot all round for the rods
    k = RODS
    deck = [(0.615, 2.375), (0.622, 2.392), (0.612, DECK), (k + 0.052, DECK), (k + 0.048, DECK - 0.006), (k + 0.044, DECK - 0.05), (k - 0.044, DECK - 0.05), (k - 0.048, DECK - 0.006), (k - 0.052, DECK), (0.20, DECK)]
    P.add(lathe('deck', deck, M['stainless'], 40, 30), fine=0.8)
    # the flue, up through the ceiling
    from shell import ceil_y
    up = ceil_y(AT[2])
    P.add(lathe('collar', [(0.215, DECK - 0.002), (0.215, DECK + 0.018), (0.20, DECK + 0.024), (0.165, DECK + 0.05), (0.142, DECK + 0.085), (0.142, DECK + 0.10)], M['copperband'], 36), fine=0.7)
    P.add(lathe('flue', [(0.132, DECK + 0.05), (0.132, up + 0.05)], M['copper'], 32), fine=0.7)
    P.add(torus('seam', 0.133, 0.0075, M['copperband'], 24, 5), (0, 0, DECK + 0.33), fine=0.6)
    P.add(lathe('flange', [(0.133, -0.052), (0.15, -0.046), (0.21, -0.03), (0.225, -0.024), (0.225, 0.01)], M['copperband'], 36), (0, 0, up), (0.16, 0, 0), fine=0.6)
    # one rod: the site puts as many round the slot as there are names to put on them
    rod = Prop('rods', AT)
    rod.add(rod_mesh(M), (0, -RODS, DECK), layer='live_rod')
    # a safety valve and a whistle on the shoulder
    base = on(0.80, -0.62, 2.345)
    P.add(lathe('valve', [(0.034, -0.02), (0.034, 0.008), (0.022, 0.014), (0.022, 0.05), (0.030, 0.056), (0.030, 0.072), (0.014, 0.082), (0.010, 0.12), (0, 0.122)], M['brass'], 20), base)
    P.add(tube('arm', [base + Vector((0.02, 0.0, 0.10)), base + Vector((-0.15, -0.02, 0.115))], 0.0055, M['chrome'], 6), fine=0.6)
    P.add(lathe('weight', [(0, 0), (0.021, 0.002), (0.023, 0.006), (0.023, 0.04), (0.021, 0.044), (0, 0.046)], M['iron'], 18), base + Vector((-0.135, -0.018, 0.072)))
    base = on(0.80, 0.66, 2.345)
    P.add(lathe('whistle', [(0.030, -0.02), (0.030, 0.006), (0.014, 0.014), (0.014, 0.045), (0.027, 0.050), (0.027, 0.066), (0.016, 0.068), (0.016, 0.074), (0.026, 0.078), (0.026, 0.165), (0.018, 0.176), (0.006, 0.182), (0.006, 0.192), (0, 0.194)], M['brass'], 20), base)


def rod_mesh(M):
    """A fuel rod standing in its slot, handle up: its foot is 0.42 below the deck."""
    import bpy
    from kit import merge
    parts = [lathe('live_rod', [(0.0, -0.42), (0.026, -0.41), (0.026, -0.02), (0.030, -0.016), (0.030, 0.010), (0.026, 0.014), (0.026, 0.40)], M['stainless'], 14),
             lathe('cap', [(0.026, 0.395), (0.037, 0.40), (0.040, 0.408), (0.040, 0.462), (0.037, 0.470), (0.012, 0.474)], M['yellow'], 14),
             torus('grip', 0.021, 0.0055, M['ink'], 16, 6)]
    parts[2].location, parts[2].rotation_euler = (0, 0, 0.490), deg(90, 0, 0)
    for i in range(2):
        parts.append(lathe('band', [(0.0265, 0.0), (0.0272, 0.002), (0.0272, 0.034), (0.0265, 0.036)], M['core'], 14))
        parts[-1].location = (0, 0, 0.16 + i * 0.11)
    bpy.context.view_layer.update()
    return merge('live_rod', parts)


def pipes(P, M):
    def flange(at, rot, r, mat='copperband'):
        P.add(lathe('flange', [(r + 0.043, 0.0), (r + 0.043, 0.015), (r + 0.040, 0.019), (r + 0.004, 0.026)], M[mat], 18), at, rot, fine=0.7)

    def bend_pipe(points, r, mat, n=6):
        P.add(tube('pipe', points, r, M[mat], 14), fine=0.8)
    wall = AT[2] + 2.6          # how far behind the middle of the boiler the back wall stands
    side = 4.1 + AT[0]          # and the left one
    # to the right: out of the boiler, round a bend and into the wall
    for up, r, mat, a, far in ((1.52, 0.046, 'copper', 1.24, 1.16), (0.98, 0.034, 'chrome', 1.30, 1.10)):
        p = on(R, a, up)
        d = Vector((math.sin(a), -math.cos(a), 0))
        q = p + d * ((far - p.x) / d.x)
        out = [p - d * 0.03, p + (q - p) * 0.35] + [q + Vector((0.075 * math.sin(t) - 0.02, 0.075 * (1 - math.cos(t)) - 0.02, 0)) for t in (0.5, 0.9, 1.3)] + [Vector((q.x + 0.055, q.y + 0.16, up)), Vector((q.x + 0.055, wall, up))]
        bend_pipe(spline(out[:-1], 3) + [out[-1]], r, mat)
        P.add(lathe('flange', [(r + 0.036, 0.0), (r + 0.036, 0.014), (r + 0.012, 0.018), (r + 0.003, 0.030)], M['copperband'], 18), p + d * 0.004, (math.pi / 2, 0, a), fine=0.7)
        flange(Vector((q.x + 0.055, wall, up)), (math.pi / 2, 0, 0), r)
        if up > 1.2:
            v = Vector((q.x + 0.055, 0.32, up))
            valve(P, M, v, r)
    # to the left: into the side wall, under the porthole
    p = on(R, -1.42, 1.42)
    bend_pipe([p, Vector((-side, p.y, 1.42))], 0.055, 'copper')
    flange(p + Vector((-0.004, 0, 0)), (0, -math.pi / 2, 0), 0.055)
    flange(Vector((-side, p.y, 1.42)), (0, math.pi / 2, 0), 0.055)
    # a thin line from the middle gauge, with a loop in it to keep the steam out
    for s in (-1, 1):
        a = s * 0.98
        q = on(R + 0.02, a, 1.86)
        d = Vector((math.sin(a), -math.cos(a), 0))
        t = Vector((math.cos(a), math.sin(a), 0))
        loop = [q + d * 0.02, q + d * 0.045 + Vector((0, 0, -0.05))] + [q + d * (0.045 + 0.004 * i) + t * math.sin(TAU * i / 10) * 0.045 + Vector((0, 0, -0.115 + math.cos(TAU * i / 10) * 0.045)) for i in range(11)] + [q + d * 0.05 + Vector((0, 0, -0.22)), q + Vector((0, 0, -0.26))]
        P.add(tube('capillary', spline(loop, 2), 0.0065, M['copperband'], 5), fine=0.6)


def valve(P, M, at, r):
    """A valve on a pipe that runs away from the viewer, its red wheel to the right."""
    P.add(lathe('valve', [(r + 0.004, -0.06), (r + 0.022, -0.058), (r + 0.022, -0.045), (r + 0.010, -0.040), (r + 0.024, 0.0), (r + 0.010, 0.040), (r + 0.022, 0.045), (r + 0.022, 0.058), (r + 0.004, 0.06)], M['brass'], 24), at, (math.pi / 2, 0, 0), fine=0.7)
    x = Vector((1, 0, 0))
    P.add(lathe('stem', [(0.022, r), (0.022, r + 0.035), (0.028, r + 0.037), (0.028, r + 0.055), (0.009, r + 0.060), (0.009, r + 0.105)], M['brass'], 16), at, (0, math.pi / 2, 0), fine=0.7)
    w = at + x * (r + 0.10)
    P.add(torus('wheel', 0.068, 0.0105, M['redlead'], 28, 8), w, (0, math.pi / 2, 0))
    for i in range(5):
        t = TAU * i / 5
        P.add(tube('spoke', [w, w + Vector((0, math.cos(t) * 0.066, math.sin(t) * 0.066))], 0.0065, M['redlead'], 6), fine=0.5)
    P.add(lathe('hub', [(0.018, -0.012), (0.018, 0.010), (0.008, 0.014), (0, 0.014)], M['redlead'], 12), w, (0, math.pi / 2, 0), fine=0.5)
