"""
The jukebox: a round-topped walnut cabinet with an arch of light, a record turning behind the glass,
four keys and a speaker. It stands where the web scene has always had it (src/scene/zones/Jukebox.tsx).
"""
import math
import os
from mathutils import Vector
from kit import (TAU, Prop, arch, ball, box, cyl, lathe, loft, plate, prism, rrect, sheet, skin, spline, text, torus, tube)
from paint import paint, deg

HERE = os.path.dirname(os.path.abspath(__file__))
RIGHTEOUS = os.path.join(HERE, '..', '..', 'public', 'fonts', 'Righteous.ttf')
W, H = 0.94, 1.60
RECORDS = ('Atomic Lullaby', 'Reactor Boogie', 'Half-Life Slow Dance', 'Isotope Twist')


def ring(outline, y):
    return [(x, y, z) for x, z in outline]


def grown(w, h, k, y, z=0.0):
    """The cabinet's outline drawn in by k on every side, at depth y."""
    return [(x, y, zz + k + z) for x, zz in arch(w - 2 * k, h - 2 * k, 0.02)]


def hoop(name, w, h, foot, y, r, mat, sides=10, n=30):
    """A bar bent to the cabinet's shape: up one side, over the top and down the other."""
    pts = [(-w / 2, y, foot), (-w / 2, y, (foot + h - w / 2) / 2)]
    pts += [(-math.cos(math.pi * i / n) * w / 2, y, h - w / 2 + math.sin(math.pi * i / n) * w / 2) for i in range(n + 1)]
    pts += [(w / 2, y, (foot + h - w / 2) / 2), (w / 2, y, foot)]
    return tube(name, pts, r, mat, sides)


def build(M):
    P = Prop('jukebox', (1.85, 0.01, -2.2), -0.1)
    veneer = paint('veneer', '#d8a57d', rough=0.3, art='mat/walnut.webp', tile=0.8, spin=deg(0, 90, 0), grime=0.6, coat=0.5, vary=0.05)
    cloth = paint('cloth', '#d8ab5c', rough=0.95, art='mat/cloth.webp', tile=0.22, grime=0.8, dust=0)
    inside = paint('inside', '#8a4a24', rough=0.6, grime=0.3, dust=0)
    disc = paint('disc', '#0f0d0c', rough=0.2, vary=0.01, dust=0, grime=0)
    lit = paint('lit', '#ffb14a', glow=2.2)
    f = -0.27       # the plane of the face
    # the cabinet: rounded over at the front, a wall all round the hollow front
    P.add(skin('cabinet', [grown(W, H, 0.012, 0.25), grown(W, H, 0.0, 0.238), grown(W, H, 0.0, f + 0.05), grown(W, H, 0.006, f + 0.025), grown(W, H, 0.022, f + 0.008), grown(W, H, 0.045, f)], veneer, (True, False), 50))
    # the face: from the cabinet's rim in to the window, the grille and the keys
    win_w, win_h, win_z = 0.60, 0.66, 0.80
    window = [(x, z + win_z) for x, z in arch(win_w, win_h, 0.03)]
    grille = [(x, z + 0.33) for x, z in rrect(0.66, 0.40, 0.05, 5)]
    outline = [(x, z + 0.045) for x, z in arch(W - 0.09, H - 0.09, 0.02, 30)]
    P.add(plate('face', outline, 0.016, M['cream'], 0.0, [window, grille]), (0, f, 0))
    P.add(skin('skirt', [[(x, f, z) for x, z in outline], [(x, f + 0.03, z) for x, z in outline]], M['cream'], (False, False)))
    # the light: a fat tube in a chrome channel, following the outline
    P.add(hoop('live_arch', W - 0.20, H - 0.10, 0.60, f - 0.016, 0.034, lit, 12), layer='live_arch')
    P.add(hoop('channel', W - 0.115, H - 0.0575, 0.60, f - 0.006, 0.0075, M['chrome'], 8))
    P.add(hoop('channel', W - 0.285, H - 0.1425, 0.60, f - 0.006, 0.0075, M['chrome'], 8))
    for s in (-1, 1):
        P.add(loft('shoe', [(-0.05, 0.098, 0.03, 0.012), (-0.045, 0.106, 0.036, 0.014), (0.0, 0.106, 0.036, 0.014)], M['chrome'], 3), (s * (W - 0.20) / 2, f, 0.588))
        # collars round the tube
        for z in (0.80, 1.0):
            P.add(torus('collar', 0.037, 0.006, M['chrome'], 18, 6), (s * (W - 0.20) / 2, f - 0.016, z))
    for a in (45, 90, 135):
        R = (W - 0.20) / 2
        t = math.radians(a)
        P.add(torus('collar', 0.037, 0.006, M['chrome'], 18, 6), (math.cos(t) * R, f - 0.016, H - 0.10 - R + math.sin(t) * R), (0, math.pi / 2 - t + math.pi / 2, 0))
    # the hollow behind the glass
    d = 0.24
    P.add(skin('box', [[(x, f + 0.008, z) for x, z in window], [(x, f + d, z) for x, z in window]], inside, (False, True), 50))
    P.add(hoop('bead', win_w + 0.018, win_h + 0.009, 0.0, f - 0.004, 0.0095, M['chrome'], 8), (0, 0, win_z))
    P.add(tube('bead', [(-win_w / 2 - 0.009, f - 0.004, win_z), (win_w / 2 + 0.009, f - 0.004, win_z)], 0.0095, M['chrome'], 8))
    # a warm lamp hidden under the arch of the window
    P.add(hoop('live_glow', win_w - 0.07, win_h - 0.035, 0.30, f + 0.045, 0.011, lit, 8, 24), (0, 0, win_z), layer='live_glow')
    # the records in their rack at the back
    for i in range(15):
        a = (i - 7) * 0.036
        P.add(cyl('stack', 0.105, 0.003, disc, 28), (a, f + 0.165, win_z + 0.40), (0, math.pi / 2, 0), fine=0.3)
        if i % 2 == 0:
            P.add(cyl('tab', 0.03, 0.0045, (M['tomato'], M['mustard'], M['mint'])[(i // 2) % 3], 16), (a, f + 0.165, win_z + 0.40), (0, math.pi / 2, 0), fine=0.4)
    P.add(cyl('rod', 0.007, 0.56, M['chrome'], 10), (-0.28, f + 0.165, win_z + 0.40), (0, math.pi / 2, 0))
    P.add(box('rack', (0.56, 0.05, 0.02), M['chrome'], 0.006), (0, f + 0.165, win_z + 0.278))
    # the turntable, tipped toward whoever is looking
    tilt = 0.52
    T = Vector((0.0, f + 0.115, win_z + 0.135))
    P.add(lathe('platter', [(0, 0.0), (0.186, 0.0), (0.19, 0.004), (0.19, 0.014), (0.184, 0.018), (0, 0.018)], M['alu'], 48), T, (tilt, 0, 0))
    up = Vector((0, -math.sin(tilt), math.cos(tilt)))
    rec = record(M, disc)
    P.add(rec, T + up * 0.0195, (tilt, 0, 0), layer='live_disc')
    P.add(lathe('spindle', [(0.004, 0.0), (0.004, 0.014), (0.002, 0.018), (0, 0.018)], M['chrome'], 10), T + up * 0.02, (tilt, 0, 0))
    # the tone arm turns about its post: the site lifts it when the record changes
    post = T + up * 0.012 + Vector((0.222, 0, 0)) + Vector((0, math.cos(tilt), math.sin(tilt))) * 0.10
    P.add(lathe('post', [(0.021, 0.0), (0.021, 0.02), (0.014, 0.026), (0.012, 0.04), (0, 0.04)], M['chrome'], 20), post, (tilt, 0, 0))
    P.add(tonearm(M), post + up * 0.036, (tilt, 0, 0), layer='live_arm')
    P.add(box('deck', (win_w - 0.01, 0.23, 0.02), M['bakelite'], 0.004), (0, f + 0.118, win_z + 0.0))
    # the keys on a sloping sill, a title card over each
    P.add(prism('sill', [(0.0, 0.0), (-0.062, 0.0), (-0.072, 0.012), (-0.03, 0.115), (0.0, 0.125)], 0.70, M['chrome'], 0.006, 2), (0, f + 0.002, 0.648))
    lean = math.atan2(0.042, 0.103)

    def slope(x, up_it, out):
        """A point on the sill: `up_it` along the slope from its foot, `out` from its face."""
        return (x, f + 0.002 - 0.072 + math.sin(lean) * up_it - math.cos(lean) * out, 0.660 + math.cos(lean) * up_it + math.sin(lean) * out)
    P.add(box('bed', (0.655, 0.003, 0.094), M['bakelite'], 0.001, 1), slope(0, 0.0085, 0.0), (-lean, 0, 0))
    for i in range(4):
        x = (i - 1.5) * 0.158
        P.add(box('card', (0.146, 0.002, 0.036), M['sheet'], 0.0), slope(x, 0.060, 0.002), (-lean, 0, 0))
        P.add(box('line', (0.146, 0.0006, 0.004), M['tomato'], 0.0), slope(x, 0.0615, 0.0032), (-lean, 0, 0))
        P.add(text('title', RECORDS[i], 0.0150 if len(RECORDS[i]) < 18 else 0.0125, M['ink'], RIGHTEOUS, 0.0004), slope(x, 0.0805, 0.0032), (-lean, 0, 0))
        k = box('live_keys', (0.112, 0.024, 0.030), paint(f'key-{i}', '#f4e2bd', rough=0.3, dust=0), 0.006, 3)
        k['i'] = i
        P.add(k, slope(x, 0.020, 0.008), (-lean, 0, 0), layer='live_keys')
    # the name, raised in chrome on a bakelite plate
    P.add(plate('plate', rrect(0.46, 0.066, 0.033, 6), 0.012, M['bakelite'], 0.004), (0, f - 0.012, 0.582))
    P.add(text('name', 'ATOMIC HI-FI', 0.052, M['brass'], RIGHTEOUS, 0.003, 1.12), (0, f - 0.0145, 0.581))
    # the speaker: cloth behind bars that fan out from an atom
    P.add(box('cloth', (0.68, 0.006, 0.42), cloth, 0.0), (0, f + 0.022, 0.12))
    P.add(tube('surround', [(x, f - 0.003, z + 0.33) for x, z in rrect(0.672, 0.412, 0.056, 6)], 0.0095, M['chrome'], 8, closed=True))
    c = Vector((0, f + 0.004, 0.33))
    for i in range(12):
        a = TAU * (i + 0.5) / 12
        dx, dz = math.cos(a), math.sin(a)
        L = min(0.33 / max(abs(dx), 1e-3), 0.20 / max(abs(dz), 1e-3))
        L = min(L, 0.345)
        P.add(tube('bar', [c + Vector((dx * 0.05, 0, dz * 0.05)), c + Vector((dx * L, 0, dz * L))], lambda t: 0.0052 + 0.0035 * t, M['chrome'], 8))
    P.add(ball('core', 0.026, M['tomato'], 20, 12), (0, f - 0.008, 0.33))
    for i in range(3):
        a = i * math.pi / 3 + 0.2
        orbit = [(math.cos(TAU * k / 36) * 0.088, 0, math.sin(TAU * k / 36) * 0.032) for k in range(36)]
        P.add(tube('orbit', orbit, 0.0036, M['brass'], 5, closed=True), (0, f - 0.008, 0.33), (0, a, 0))
        t = 0.7 + i * 2.1
        p = Vector((math.cos(t) * 0.088, 0, math.sin(t) * 0.032))
        ca, sa = math.cos(a), math.sin(a)
        P.add(ball('electron', 0.0085, M['mustard'], 12, 8), (p.x * ca + p.z * sa, f - 0.008, 0.33 - p.x * sa + p.z * ca))
    # the foot, and chrome strips down the sides
    P.add(box('kick', (W - 0.06, 0.44, 0.07), M['black'], 0.006), (0, 0.0, 0.0))
    P.add(loft('base', [(0, W + 0.03, 0.56, 0.03), (0.006, W + 0.045, 0.575, 0.035), (0.04, W + 0.045, 0.575, 0.035), (0.048, W + 0.02, 0.55, 0.03)], M['chrome'], 4, axis='Z'), (0, -0.01, 0.045))
    for s in (-1, 1):
        for i in range(3):
            P.add(box('strip', (0.008, 0.40, 0.012), M['chrome'], 0.003, 1), (s * (W / 2 + 0.002), 0.0, 0.70 + i * 0.035))


def record(M, disc):
    import bpy
    from kit import merge
    parts = [lathe('live_disc', [(0.17, 0.0), (0.175, 0.0012), (0.17, 0.0024), (0.150, 0.0016), (0.1495, 0.0010), (0.147, 0.0016), (0.118, 0.0016), (0.1175, 0.0010), (0.115, 0.0016), (0.086, 0.0016), (0.0855, 0.0010), (0.083, 0.0016), (0.062, 0.0014), (0.06, 0.0022), (0, 0.0022)], disc, 56, 60),
             lathe('label', [(0.057, 0.0024), (0, 0.0026)], M['tomato'], 40),
             lathe('dot', [(0.006, 0.0032), (0, 0.0032)], M['black'], 14)]
    bar = box('band', (0.082, 0.018, 0.0004), M['piping'], 0)
    bar.location = (0, 0.026, 0.0027)
    parts.append(bar)
    bpy.context.view_layer.update()
    return merge('live_disc', parts)


def tonearm(M):
    import bpy
    from kit import merge
    # from the post it runs down across the record; 0 is the resting angle over the outer groove
    bend = spline([(0.0, 0.032, 0.006), (0.0, 0.0, 0.006), (-0.004, -0.09, 0.008), (-0.03, -0.155, 0.006), (-0.062, -0.185, 0.0)], 6)
    parts = [tube('live_arm', bend, 0.0048, M['chrome'], 10), cyl('weight', 0.013, 0.03, M['chrome'], 18, 0.003), box('head', (0.022, 0.042, 0.013), M['bakelite'], 0.003), cyl('pivot', 0.013, 0.014, M['chrome'], 18, 0.003)]
    parts[1].location, parts[1].rotation_euler = (0, 0.028, 0.006), deg(-90, 0, 0)
    parts[2].location, parts[2].rotation_euler = (-0.076, -0.195, -0.008), (0, 0, math.radians(-52))
    bpy.context.view_layer.update()
    return merge('live_arm', parts)
