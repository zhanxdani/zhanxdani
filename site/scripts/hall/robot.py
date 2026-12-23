"""
Atomo-9, the cook: an enamelled barrel on tracks with a face in a glass jar, a chef's hat on the lid and a
pastry board of his own. He keeps the web scene's place and the height of his board (src/scene/zones/
RobotChef.tsx, zones/kitchen.ts), where the site turns him, bends his arms and blinks his eyes.
"""
import math
import os
from mathutils import Matrix, Vector
from kit import (TAU, Prop, arc, ball, box, curved, cyl, gem, lathe, loft, plate, pour, prism, roll, rrect, sheet, spline, studs, sweep, text, torus, tube)
from paint import WORK, paint, deg

HERE = os.path.dirname(os.path.abspath(__file__))
RIGHTEOUS = os.path.join(HERE, '..', '..', 'public', 'fonts', 'Righteous.ttf')
AT = (0.4, 0, -0.9)
TURN = -0.35                    # how he stands when nobody wants anything
SHOULDER = Vector((0.42, -0.1, 1.35))
UPPER, FORE = 0.47, 0.53        # shoulder to elbow, elbow to where the fingers close
REST = (0.10, -1.22)            # how the arm hangs: the shoulder's angle, the elbow's
BOARD = 1.022


def mats(M):
    M.update(
        enamel=paint('enamel', '#93c7b0', rough=0.24, wear=0.4, dust=0.05, coat=0.5, grime=0.6, vary=0.04),
        face=paint('face', '#f0e4c8', rough=0.3, dust=0, grime=0.5, coat=0.4, vary=0.02),
        bellows=paint('bellows', '#2b2724', rough=0.6, dust=0.1, grime=0.5),
        tread=paint('tread', '#272422', rough=0.85, dust=0.5, grime=0.4),
        toque=paint('toque', '#f6f1e6', rough=0.95, dust=0, grime=0.75, vary=0.02, dirt='#b9a98e'),
        scarf=paint('scarf', '#c9301f', rough=0.85, dust=0, grime=0.6),
        maple=paint('maple', '#d9b88a', rough=0.62, brushed=(40, 2.5, 40), grime=0.5, dust=0.6, powder='#f3ead8', vary=0.09),
        beech=paint('beech', '#c39a68', rough=0.62, brushed=(40, 2.5, 40), grime=0.5, dust=0.6, powder='#f3ead8', vary=0.09),
        turned=paint('turned', '#cf9f66', rough=0.45, brushed=(2.5, 45, 45), grime=0.6, dust=0.3, powder='#f3ead8', vary=0.10, coat=0.2),
        amber=paint('amber', '#ffb14a', glow=1.6),
        eye=paint('eye', '#ffd98a', glow=1.6),
        voice=paint('voice', '#ff9a3c', glow=1.0),
        tip=paint('tip', '#ff3b2a', glow=1.4),
        **{'dial-dough': paint('dial-dough', '#ffffff', rough=0.35, picture=os.path.join(WORK, 'dial-dough.png'), grime=0.35, dust=0, vary=0.03, coat=0.5)},
    )
    return M


def build(M):
    mats(M)
    P = Prop('chef', AT, TURN).limb('live_chef')
    tracks(P, M)
    torso(P, M)
    head(P, M)
    board(P, M)
    for s in (-1, 1):
        arm(P, M, s)
    pin = P.limb('live_pin', (0, -1.0, BOARD + 0.042))
    pin.add(rolling_pin(M))


def tracks(P, M):
    P.add(loft('hull', [(0.13, 0.50, 0.44, 0.10), (0.15, 0.54, 0.48, 0.12), (0.30, 0.54, 0.48, 0.12), (0.355, 0.49, 0.43, 0.13), (0.385, 0.40, 0.36, 0.14)], M['enamel'], 5, axis='Z'), fine=0.7)
    P.add(loft('belt', [(0.196, 0.545, 0.485, 0.122), (0.20, 0.556, 0.496, 0.126), (0.224, 0.556, 0.496, 0.126), (0.228, 0.545, 0.485, 0.122)], M['chrome'], 5, (False, False), 'Z'), fine=0.5)
    for s in (-1, 1):
        x = s * 0.345
        side = [(math.cos(t) * 0.125 + (0.20 if math.cos(t) > 0 else -0.20), 0.128 + math.sin(t) * 0.125) for t in (TAU * (i + 0.5) / 20 for i in range(20))]
        P.add(prism('track', side, 0.115, M['tread'], 0.006, 1), (x, 0, 0), fine=0.5)
        # the cleats run round it
        n, long = 26, 0.8 + TAU * 0.125
        places = []
        for i in range(n):
            d = (i + 0.5) / n * long
            if d < 0.4:
                q, a = (d - 0.2, 0.253), 0
            elif d < 0.4 + math.pi * 0.125:
                a = (d - 0.4) / 0.125
                q = (0.20 + math.sin(a) * 0.125, 0.128 + math.cos(a) * 0.125)
            elif d < 0.8 + math.pi * 0.125:
                q, a = (0.6 + math.pi * 0.125 - d, 0.003), math.pi
            else:
                a = math.pi + (d - 0.8 - math.pi * 0.125) / 0.125
                q = (-0.20 + math.sin(a) * 0.125, 0.128 + math.cos(a) * 0.125)
            places.append(((x, q[0], q[1]), (-a, 0, 0)))
        P.add(pour('cleats', places, lambda: box('cleat', (0.122, 0.018, 0.011), M['tread'], 0, 1)), fine=0.3)
        for y in (-0.2, 0.0, 0.2):
            P.add(lathe('wheel', [(0.084, -0.004), (0.080, 0.006), (0.066, 0.001), (0.030, 0.001), (0.024, 0.011), (0, 0.012)], M['face'], 14), (s * 0.4035, y, 0.128), (0, s * math.pi / 2, 0), fine=0.6)


def torso(P, M):
    P.add(lathe('hips', [(0.25, 0.375), (0.285, 0.38), (0.30, 0.395), (0.30, 0.43), (0.285, 0.445), (0.26, 0.45)], M['chrome'], 40), fine=0.6)
    ribs = []
    for i in range(4):
        z = 0.452 + i * 0.063
        ribs += [(0.236, z), (0.264, z + 0.018), (0.264, z + 0.045)]
    P.add(lathe('bellows', ribs + [(0.236, 0.704)], M['bellows'], 24, 70), fine=0.5)
    body = [(0.250, 0.700), (0.292, 0.702), (0.303, 0.712), (0.322, 0.76), (0.352, 0.87), (0.373, 1.00), (0.383, 1.12), (0.380, 1.23), (0.362, 1.33), (0.328, 1.405), (0.284, 1.452), (0.246, 1.472)]
    P.add(lathe('barrel', body, M['enamel'], 40, 60))
    P.add(lathe('belt', [(0.300, 0.704), (0.312, 0.708), (0.318, 0.724), (0.318, 0.744), (0.316, 0.752)], M['chrome'], 48), fine=0.6)
    # chrome lines round the chest, broken by the panel
    for z, r in ((1.235, 0.3795), (1.262, 0.3762), (1.289, 0.3715)):
        P.add(sweep('line', arc(r, 0.62, TAU - 0.62, 0.11), [(0.0, z - 0.0065), (0.007, z - 0.004), (0.007, z + 0.004), (0.0, z + 0.0065)], M['chrome']), fine=0.6)
    P.add(lathe('shoulders', [(0.262, 1.462), (0.262, 1.474), (0.244, 1.486), (0.196, 1.512), (0.156, 1.535), (0.150, 1.55)], M['chrome'], 40, 50))
    # the panel on his chest
    w, h, z = 0.33, 0.37, 1.075
    P.add(loft('panel', [(-0.415, w, h, 0.05), (-0.409, w + 0.012, h + 0.012, 0.055), (-0.30, w + 0.012, h + 0.012, 0.055)], M['chrome'], 6, (True, False)), (0, 0, z))
    P.add(loft('enamel', [(-0.4215, w - 0.034, h - 0.034, 0.036), (-0.419, w - 0.028, h - 0.028, 0.038), (-0.410, w - 0.028, h - 0.028, 0.038)], M['tomato'], 6, (True, False)), (0, 0, z))
    y = -0.4215
    from reactor import disc_picture
    c = (-0.062, y, z + 0.082)
    P.add(lathe('gauge', [(0.066, 0.0), (0.066, 0.014), (0.062, 0.019), (0.055, 0.016), (0.053, 0.006)], M['chrome'], 32), c, deg(90, 0, 0))
    P.add(disc_picture('dial', 0.054, M['dial-dough'], 32), (c[0], y - 0.0065, c[2]), fine=1.6)
    P.add(plate('needle', [(-0.003, -0.012), (0.003, -0.012), (0.001, 0.037), (-0.001, 0.037)], 0.002, M['ink']), (c[0], y - 0.010, c[2]), (0, 0.75, 0), fine=0.6)
    P.add(ball('boss', 0.007, M['chrome'], 10, 6), (c[0], y - 0.010, c[2]), fine=0.5)
    # three lamps beside it, a speaker under them, two knobs
    for i, k in enumerate(('jewelgreen', 'jewelamber', 'jewel')):
        q = (0.082, y, z + 0.132 - i * 0.050)
        P.add(lathe('bezel', [(0.0205, -0.002), (0.0205, 0.007), (0.0165, 0.010), (0.0145, 0.006)], M['chrome'], 16), q, deg(90, 0, 0), fine=0.6)
        lamp = lathe('live_chest', [(0.0145, 0.004), (0.0125, 0.012), (0.007, 0.017), (0, 0.0185)], M[k], 14)
        lamp['i'] = i
        P.add(lamp, q, deg(90, 0, 0), layer='live_chest')
    P.add(plate('hollow', rrect(0.236, 0.082, 0.02, 4), 0.002, M['black'], 0), (0, y - 0.0006, z - 0.055), fine=0.5)
    for i in range(6):
        P.add(box('slat', (0.226, 0.005, 0.0075), M['chrome'], 0.002, 1), (0, y - 0.003, z - 0.0905 + i * 0.0128), fine=0.6)
    for s in (-1, 1):
        q = (s * 0.076, y, z - 0.132)
        P.add(lathe('knob', [(0.024, 0.0), (0.024, 0.004), (0.019, 0.006), (0.017, 0.022), (0.014, 0.025), (0, 0.025)], M['mustard' if s < 0 else 'cream'], 18), q, deg(90, 0, 0))
        P.add(box('mark', (0.003, 0.002, 0.014), M['ink'], 0), (q[0] + s * 0.004, y - 0.0252, q[2]), (0, s * 0.6, 0), fine=0.4)
    P.add(text('name', 'ATOMO-9', 0.024, M['cream'], RIGHTEOUS, 0.0012, 1.1), (0, y - 0.0004, z - 0.132 - 0.0))
    P.add(studs('screws', [((s * (w / 2 - 0.008), -0.4148, z + t * (h / 2 - 0.008)), (0, -1, 0)) for s in (-1, 1) for t in (-1, 1)], 0.0055, M['chrome'], 6))
    # the sockets his arms turn in
    for s in (-1, 1):
        P.add(lathe('socket', [(0.098, 0.0), (0.098, 0.050), (0.090, 0.060), (0.078, 0.064), (0.070, 0.092)], M['chrome'], 20), (s * 0.285, -0.082, 1.35), (0, s * (math.pi / 2), -s * 0.13), fine=0.7)
    # a red scarf, knotted in front
    P.add(tube('scarf', [(math.sin(TAU * i / 20) * 0.163, -math.cos(TAU * i / 20) * 0.163, 1.565 - 0.018 * math.cos(TAU * i / 20)) for i in range(20)], lambda t: 0.030 + 0.004 * math.sin(t * TAU * 5), M['scarf'], 8, closed=True, flat=0.8))
    P.add(ball('knot', 0.030, M['scarf'], 12, 8, 0.85), (0, -0.200, 1.545))
    for s in (-1, 1):
        g = [[(s * (0.004 + (0.022 + 0.052 * t) * (u + 0.35) * 0.8), -0.214 - 0.075 * t - 0.012 * math.sin(u * 5 + t * 3), 1.538 - 0.115 * t - 0.012 * (1 - abs(u * 2 - 1)) * t) for u in (0, 0.33, 0.66, 1)] for t in (0, 0.35, 0.7, 1)]
        P.add(sheet('tail', g, M['scarf']))


def head(P, M):
    P.add(lathe('neck', [(0.120, 1.545), (0.120, 1.60), (0.155, 1.612), (0.300, 1.632), (0.318, 1.642), (0.322, 1.656), (0.318, 1.672), (0.303, 1.680), (0.292, 1.678), (0.288, 1.664)], M['chrome'], 36))
    P.add(studs('bolts', [((math.sin(TAU * i / 12) * 0.3215, -math.cos(TAU * i / 12) * 0.3215, 1.656), (math.sin(TAU * i / 12), -math.cos(TAU * i / 12), 0)) for i in range(12)], 0.010, M['brass'], 6))
    # what he thinks with: a crystal among glowing valves
    P.add(cyl('floor', 0.27, 0.012, M['bakelite'], 32, 0.004), (0, 0, 1.664), fine=0.5)
    P.add(lathe('stand', [(0.05, 1.676), (0.05, 1.70), (0.018, 1.715), (0.018, 1.86), (0.034, 1.875), (0.036, 1.89)], M['brass'], 18), (0, 0.055, 0), fine=0.6)
    P.add(gem('live_brain', 0.098, M['amber'], 1), (0, 0.055, 1.975), layer='live_brain')
    for i in range(3):
        a = TAU * i / 3 + 0.5
        P.add(tube('prong', spline([(math.cos(a) * 0.03, 0.055 + math.sin(a) * 0.03, 1.885), (math.cos(a) * 0.105, 0.055 + math.sin(a) * 0.105, 1.92), (math.cos(a) * 0.112, 0.055 + math.sin(a) * 0.112, 1.99)], 3), 0.006, M['brass'], 6), fine=0.5)
    for i in range(5):
        a = math.pi / 2 + (i - 2) * 0.62
        q = (math.cos(a) * 0.198, math.sin(a) * 0.198, 1.676)
        P.add(cyl('base', 0.022, 0.022, M['black'], 12, 0.003), q, fine=0.4)
        P.add(lathe('live_brain', [(0.019, 0.022), (0.021, 0.034), (0.021, 0.078), (0.014, 0.094), (0.004, 0.100), (0, 0.101)], M['amber'], 12), q, layer='live_brain')
    # the face: a mask of cream enamel that stands behind the glass
    r = 0.232
    P.add(curved('mask', r, -0.86, 0.86, 1.752, 2.072, M['face'], 0.05, 0.014))
    P.add(sweep('rim', arc(r, -0.87, 0.87, 0.05), [(-0.012, 2.062), (0.006, 2.064), (0.010, 2.073), (0.004, 2.081), (-0.014, 2.081)], M['chrome']), fine=0.7)
    P.add(sweep('rim', arc(r, -0.87, 0.87, 0.05), [(-0.014, 1.743), (0.004, 1.743), (0.010, 1.751), (0.006, 1.760), (-0.012, 1.762)], M['chrome']), fine=0.7)
    ex, ez = 0.092, 1.968
    a = math.asin(ex / r)
    lids = P.limb('live_lids', (0, -r * math.cos(a) + 0.008, ez))
    for s in (-1, 1):
        c = Vector((s * ex, -r * math.cos(a) + 0.008, ez))
        P.add(ball('live_eyes', 0.052, M['eye'], 18, 12), c, layer='live_eyes')
        P.add(lathe('socket', [(0.050, 0.0), (0.066, 0.004), (0.070, 0.012), (0.066, 0.020), (0.056, 0.020)], M['chrome'], 22), c + Vector((0, 0.004, 0)), (math.pi / 2, 0, s * a * 0.8))
        gaze = Vector((-s * 0.10, -1, -0.06)).normalized()
        P.add(dome('pupil', 0.0528, 0.40, M['ink'], 16, 3), c, gaze.to_track_quat('Z', 'Y').to_euler(), fine=0.7)
        P.add(dome('glint', 0.0535, 0.105, M['white'], 8, 1), c, Vector((-s * 0.10 + 0.22, -1, 0.22)).to_track_quat('Z', 'Y').to_euler(), fine=0.4)
        # an eyelid, half shut when he is up: it closes when he blinks
        lids.add(lid('live_lids', 0.0555, M['enamel']), (s * ex, 0, 0))
    # his mouth: a row of lights behind a slot
    w = 0.150
    P.add(roll(plate('slot', rrect(w + 0.022, 0.062, 0.030, 5), 0.006, M['chrome'], 0.002), r + 0.004), (0, 0, 1.826))
    P.add(roll(plate('dark', rrect(w + 0.006, 0.046, 0.023, 5), 0.001, M['black'], 0), r + 0.0050), (0, 0, 1.826), fine=0.5)
    for i in range(9):
        x = (i - 4) * w / 9.4
        long = 0.034 - 0.0012 * abs(i - 4) ** 1.7
        b = box('live_voice', (0.0085, 0.002, long), M['voice'], 0.0)
        b['i'] = i
        b.data.transform(Matrix.Translation((x, 0, -long / 2)))
        P.add(roll(b, r + 0.0062), (0, 0, 1.826), layer='live_voice')
    # the jar, closed by a lid with the hat on it
    jar = [(0.294, 1.678), (0.297, 1.70), (0.297, 1.95), (0.289, 2.03), (0.264, 2.105), (0.222, 2.168), (0.168, 2.212), (0.118, 2.234)]
    P.limb('live_jar').add(lathe('live_jar', jar, M['hidden'], 32, 80))
    P.add(lathe('lid', [(0.112, 2.212), (0.128, 2.222), (0.146, 2.226), (0.150, 2.236), (0.146, 2.248), (0.132, 2.252)], M['chrome'], 36))
    P.add(hat(M), (0.004, 0.012, 2.246), (-0.05, 0.045, 0))
    # ears, and an aerial on each
    for s in (-1, 1):
        P.add(lathe('ear', [(0.072, -0.012), (0.072, 0.010), (0.064, 0.018), (0.040, 0.022), (0.036, 0.034), (0.028, 0.040), (0, 0.042)], M['chrome'], 24), (s * 0.297, 0, 1.935), (0, s * math.pi / 2, 0), fine=0.8)
        P.add(torus('ring', 0.052, 0.006, M['tomato'], 18, 5), (s * 0.317, 0, 1.935), (0, math.pi / 2, 0), fine=0.6)
    for s in (-1, 1):
        A = P.limb('live_antenna', (0.327, 0, 1.955)) if s > 0 else P
        at = Vector((0, 0, 0)) if s > 0 else Vector((-0.327, 0, 1.955))
        way = Vector((s * 0.20, 0, 1)).normalized()
        coil = [at + way * (0.02 + 0.07 * i / 24) + Vector((math.cos(i * TAU / 6), math.sin(i * TAU / 6), 0)) * 0.0125 for i in range(25)]
        A.add(tube('live_antenna' if s > 0 else 'aerial', [at + way * -0.01, at + way * 0.38], lambda t: 0.0062 - 0.003 * t, M['chrome'], 7), fine=0.6)
        A.add(tube('spring', coil, 0.0032, M['chrome'], 3), fine=0.4)
        if s > 0:
            A.add(ball('live_tip', 0.028, M['tip'], 16, 10), at + way * 0.40, layer='live_tip')
        else:
            A.add(ball('ball', 0.025, M['mustard'], 16, 10), at + way * 0.40)


def dome(name, r, half, mat, seg=16, rows=3):
    """The cap of a ball about +Z, `half` radians from its pole."""
    return lathe(name, [(math.sin(half * i / rows) * r, math.cos(half * i / rows) * r) for i in range(rows, -1, -1)], mat, seg, 80)


def lid(name, r, mat):
    """A quarter of a hollow ball: from straight up round to the front, a little open."""
    rows = []
    for i in range(7):
        t = math.radians(-16 + 88 * i / 6)              # from just behind the top down over the front
        rows.append([(math.sin(math.radians(-90 + 180 * k / 12)) * r, -math.cos(math.radians(-90 + 180 * k / 12)) * r * math.sin(t), math.cos(math.radians(-90 + 180 * k / 12)) * r * math.cos(t)) for k in range(13)])
    # folded under at the lower edge, or it would be as thin as paper
    rows.append([(x * 0.93, y * 0.93, z * 0.93) for x, y, z in rows[-1]])
    ob = sheet(name, rows, mat, smooth=60)
    if sum(p.normal.dot(p.center) for p in ob.data.polygons) < 0:
        ob.data.flip_normals()
    return ob


def hat(M):
    """A chef's hat: a stiff band and a crown of pleats."""
    n = 36
    prof = [(0.128, 0.0, 0), (0.134, 0.004, 0), (0.137, 0.085, 0), (0.133, 0.092, 0.004), (0.150, 0.125, 0.010), (0.182, 0.175, 0.013), (0.198, 0.222, 0.012), (0.192, 0.262, 0.010), (0.160, 0.290, 0.007), (0.100, 0.303, 0.004), (0.045, 0.300, 0.0), (0.02, 0.296, 0)]
    grid = []
    for k in range(n + 1):
        a = TAU * k / n
        fold = math.cos(a * 12)
        lean = 1 + 0.05 * math.cos(a + 0.8)
        grid.append([(math.sin(a) * (r + d * fold) * (lean if z > 0.1 else 1), -math.cos(a) * (r + d * fold) * (lean if z > 0.1 else 1), z + (0.012 * math.cos(a * 2 + 1) if z > 0.15 else 0)) for r, z, d in prof])
    ob = sheet('hat', grid, M['toque'], smooth=70)
    if sum(p.normal.dot(p.center - Vector((0, 0, 0.12))) for p in ob.data.polygons) < 0:
        ob.data.flip_normals()
    return ob


def arm(P, M, s):
    U = P.limb(f'live_upper_{"r" if s > 0 else "l"}', (s * SHOULDER.x, SHOULDER.y, SHOULDER.z), (REST[0], 0, 0))
    U.add(ball('shoulder', 0.080, M['mustard'], 18, 11))
    ribs = [(0.050, -0.066)]
    for i in range(7):
        z = -0.074 - i * 0.043
        ribs += [(0.042, z), (0.054, z - 0.013), (0.054, z - 0.028)]
    U.add(lathe('sleeve', list(reversed(ribs)), M['bellows'], 14, 70), fine=0.6)
    U.add(lathe('cuff', [(0.048, -0.425), (0.058, -0.420), (0.060, -0.385), (0.056, -0.372), (0.044, -0.370)], M['chrome'], 20), fine=0.7)
    F = U.limb(f'live_fore_{"r" if s > 0 else "l"}', (0, 0, -UPPER), (REST[1], 0, 0))
    F.add(ball('elbow', 0.062, M['mustard'], 16, 9))
    F.add(lathe('forearm', [(0.040, -0.345), (0.050, -0.335), (0.057, -0.22), (0.054, -0.12), (0.044, -0.060), (0.036, -0.050)], M['enamel'], 22, 50))
    for z in (-0.10, -0.115):
        F.add(torus('ring', 0.0515, 0.0045, M['chrome'], 16, 4), (0, 0, z), fine=0.5)
    F.add(lathe('gauntlet', [(0.052, -0.410), (0.072, -0.404), (0.074, -0.396), (0.056, -0.340), (0.046, -0.330)], M['tomato'], 24), fine=0.9)
    F.add(lathe('wrist', [(0.0, -0.450), (0.034, -0.448), (0.042, -0.440), (0.042, -0.425), (0.030, -0.418), (0.030, -0.400)], M['chrome'], 18), fine=0.7)
    # two fingers behind and one in front close on whatever he holds, at FORE from the elbow
    for x, side in ((-0.021, 1), (0.021, 1), (0.0, -1)):
        pts = [(x * 0.8, side * 0.020, -0.438), (x, side * 0.046, -0.470), (x, side * 0.050, -0.510), (x, side * 0.036, -0.545), (x, side * 0.010, -0.560)]
        F.add(tube('finger', spline(pts, 3), lambda t: 0.0115 - 0.003 * t, M['chrome'], 6), fine=0.7)
        F.add(ball('pad', 0.0115, M['bellows'], 8, 5), (x, side * 0.012, -0.559), fine=0.4)


def board(P, M):
    # seven staves glued side by side, then the bracket they rest on
    n, w, d = 7, 0.68, 0.50
    for i in range(n):
        P.add(box('stave', (w / n - 0.0006, d, 0.042), M['maple' if i % 2 else 'beech'], 0.0035, 1), ((i - (n - 1) / 2) * w / n, -1.0, BOARD - 0.042))
    for y in (-0.80, -1.20):
        P.add(box('batten', (w - 0.06, 0.045, 0.022), M['beech'], 0.004, 1), (0, y, BOARD - 0.064), fine=0.6)
    P.add(tube('bracket', spline([(0, -0.30, 0.775), (0, -0.40, 0.80), (0, -0.66, 0.905), (0, -0.84, BOARD - 0.075)], 4), 0.022, M['chrome'], 12), fine=0.7)
    P.add(cyl('boss', 0.046, 0.030, M['chrome'], 20, 0.006), (0, -0.298, 0.775), deg(90, 0, 0), fine=0.6)
    for s in (-1, 1):
        P.add(tube('stay', [(s * 0.02, -0.50, 0.845), (s * 0.24, -0.80, BOARD - 0.066)], 0.0105, M['chrome'], 8), fine=0.5)
        P.add(tube('stay', [(s * 0.24, -0.80, BOARD - 0.070), (s * 0.24, -1.17, BOARD - 0.070)], 0.0105, M['chrome'], 8), fine=0.4)


def rolling_pin(M):
    """Turned from one piece of beech; it lies along X."""
    half = [(0.0150, 0.446), (0.019, 0.425), (0.0145, 0.330), (0.017, 0.292), (0.012, 0.280), (0.012, 0.264), (0.037, 0.262), (0.042, 0.250)]
    prof = [(r, -z) for r, z in half] + [(r, z) for r, z in reversed(half)]
    ob = lathe('live_pin', [(0, -0.4525)] + prof + [(0, 0.4525)], M['turned'], 14, 50)
    ob.data.transform(Matrix.Rotation(math.pi / 2, 4, 'Y'))
    return ob
