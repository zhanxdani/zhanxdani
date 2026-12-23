"""
The counter: padded steel with a red enamel band, a ribbed edge round a laminate top, a rail for the
feet, what stands on it, and the three stools in front. It keeps the web scene's place
(src/scene/Building.tsx). Two of the stools get sat on and one place on the top is kept free for the
pizza that comes flying out of the oven: see zones/Patrons.tsx and zones/kitchen.ts.
"""
import math
import os
from mathutils import Matrix, Vector
from kit import (TAU, Line, Prop, ball, box, fillet, lathe, lens, loft, plate, prism, quilt, rrect, spline, sweep, text, torus, tube)
from paint import paint, deg

HERE = os.path.dirname(os.path.abspath(__file__))
RIGHTEOUS = os.path.join(HERE, '..', '..', 'public', 'fonts', 'Righteous.ttf')
VT = os.path.join(HERE, '..', '..', 'public', 'fonts', 'VT323.ttf')
AT = (-1.0, 0, 0.8)
W, D, H = 4.4, 0.7, 1.06
STOOLS = (-2.4, -1.3, -0.2)
STOOL_Z = 1.7


def mats(M):
    M.update(
        stainless=paint('stainless', '#cbc8c1', rough=0.2, metal=1, vary=0.05, dust=0, grime=0.75),
        padded=paint('padded', '#c4c1ba', rough=0.22, metal=1, vary=0.06, dust=0, grime=0.9),
        china=paint('china', '#f2ecdd', rough=0.16, dust=0, grime=0.35, vary=0.02, coat=0.6),
        coffee=paint('coffee', '#2a1408', rough=0.08, dust=0, grime=0, vary=0),
        ketchup=paint('ketchup', '#b3261b', rough=0.32, dust=0, grime=0.4),
        french=paint('french', '#e0a92e', rough=0.32, dust=0, grime=0.4),
        paperwhite=paint('paperwhite', '#f4efe2', rough=0.9, dust=0, vary=0.02),
        emblem=paint('emblem', '#ffffff', rough=0.3, picture='emblem.webp', grime=0.3, dust=0, vary=0.03, coat=0.6),
        # the top is printed: the site lays the picture itself, here it only needs to throw light the same way
        laminate=paint('laminate', '#a9c4b0', rough=0.3, grime=0, dust=0, vary=0.02),
        card=paint('card', '#efe3c6', rough=0.8, dust=0),
    )
    return M


def round_front(w, d, r):
    """The counter seen from above: from its back left corner round the front to the back right one."""
    return Line(fillet([(-w / 2, d / 2), (-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2)], r, 8))


def build(M):
    mats(M)
    counter(M)
    things(M)
    for i, x in enumerate(STOOLS):
        stool(M, x)


def counter(M):
    P = Prop('counter', AT)
    L = round_front(W, D, 0.24)
    P.add(sweep('kick', L, [(-0.075, 0.0), (-0.075, 0.12)], M['black']), fine=0.5)
    P.add(sweep('base', L, [(-0.075, 0.118), (-0.004, 0.118), (0.012, 0.124), (0.014, 0.15), (0.0, 0.158)], M['stainless']))
    P.add(quilt('padding', L, 0.156, 0.424, 0.0945, 0.011, M['padded']), fine=0.8)
    bead = [(0.0, 0.0), (0.012, 0.004), (0.018, 0.013), (0.012, 0.022), (0.0, 0.026)]
    for z in (0.42, 0.694):
        P.add(sweep('bead', L, [(o, u + z) for o, u in bead], M['stainless']))
    P.add(sweep('band', L, [(0.003, 0.44), (0.003, 0.70)], M['tomato']), fine=0.8)
    # three speed lines, broken by the badge
    badge = 1.45
    mid = L.long / 2 + badge
    for i in range(3):
        z = 0.533 + i * 0.037
        strip = [(0.002, z - 0.0065), (0.009, z - 0.004), (0.009, z + 0.004), (0.002, z + 0.0065)]
        for a, b in ((0.05, mid - 0.31), (mid + 0.31, L.long - 0.05)):
            P.add(sweep('strip', L, strip, M['stainless'], a, b), fine=0.7)
    P.add(quilt('padding', L, 0.718, 0.966, 0.0945, 0.011, M['padded']), fine=0.8)
    P.add(sweep('cove', L, [(0.0, 0.962), (0.014, 0.966), (0.03, 0.984), (0.07, 0.996), (0.09, 0.998)], M['stainless']), fine=0.7)
    # the badge
    y = -D / 2 - 0.012
    P.add(lathe('badge', [(0.268, 0.028), (0.281, 0.026), (0.288, 0.016), (0.288, 0.0)], M['brass'], 48), (badge, y + 0.008, 0.57), deg(90, 0, 0))
    P.add(lens('emblem', 0.27, 0.016, M['emblem'], 40, 3), (badge, y - 0.0195, 0.57), fine=1.7)

    # the top: a ribbed edge round a printed sheet
    T = round_front(W + 0.2, D + 0.2, 0.33)
    ribs = [(-0.06, 0.996), (0.0, 0.996)]
    for i in range(4):
        z = 1.001 + i * 0.0135
        ribs += [(0.0, z), (0.006, z + 0.003), (0.006, z + 0.0085), (0.0, z + 0.0115)]
    ribs += [(0.0, 1.057), (-0.004, 1.06), (-0.012, 1.0605)]
    P.add(sweep('edge', T, ribs, M['alu'], smooth=35))
    rim = [T.at(s, -0.0115) for s in T.cut(0, T.long)]
    ob = flat_top('top', [(p.x, p.y) for p in rim], H, M['laminate'])
    P.add(ob, layer='top')
    # and its underside, for whoever looks up at it from beside the counter
    under = flat_top('under', [(p.x, p.y) for p in (T.at(s, -0.03) for s in T.cut(0, T.long))], 0.997, M['alu'])
    under.data.flip_normals()
    P.add(under, fine=0.2)
    P.add(box('back-edge', (W + 0.2, 0.012, 0.062), M['alu'], 0.003), (0, D / 2 + 0.1, 0.998), fine=0.5)

    # the cook's side: steel doors under the top
    P.add(box('back', (W - 0.02, 0.02, 0.88), M['alu'], 0.0), (0, D / 2 - 0.012, 0.118), fine=0.35)
    for i in range(6):
        x = -W / 2 + 0.36 + i * (W - 0.72) / 5
        P.add(box('door', (0.68, 0.016, 0.72), M['stainless'], 0.005), (x, D / 2 + 0.006, 0.16), fine=0.5)
        P.add(box('pull', (0.2, 0.024, 0.016), M['chrome'], 0.006), (x, D / 2 + 0.024, 0.83), fine=0.5)

    # the rail for the feet
    a, b, out, up = 0.16, L.long - 0.16, 0.165, 0.185
    P.add(tube('rail', [L.at(s, out, up) for s in L.cut(a, b)], 0.0195, M['chrome'], 12))
    for s in (a, b):
        P.add(ball('knob', 0.028, M['chrome'], 14, 8), L.at(s, out, up))
    for i in range(7):
        s = a + 0.14 + (b - a - 0.28) * i / 6
        P.add(tube('bracket', spline([L.at(s, -0.02, 0.137), L.at(s, 0.06, 0.137), L.at(s, 0.13, 0.15), L.at(s, out, up)], 3), 0.009, M['chrome'], 6), fine=0.7)


def flat_top(name, outline, z, mat):
    """The printed sheet: one flat face, laid out half a metre to the tile."""
    import bmesh
    bm = bmesh.new()
    f = bm.faces.new([bm.verts.new((x, y, z)) for x, y in outline])
    lay = bm.loops.layers.uv.new('UVMap')
    for loop in f.loops:
        loop[lay].uv = (loop.vert.co.x / 0.5, loop.vert.co.y / 0.5)
    if f.normal.z < 0:
        f.normal_flip()
    import bpy
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


# ---- what stands on it
def on_top(name, x, z, turn=0.0):
    """A thing on the counter, at the web scene's x and z."""
    return Prop(name, (x, H + 0.0008, z), turn)


def cup(M, x, z, turn, full=0.8):
    P = on_top('cup', x, z, turn)
    P.add(lathe('saucer', [(0, 0.004), (0.03, 0.004), (0.034, 0.0), (0.04, 0.001), (0.071, 0.014), (0.074, 0.017), (0.07, 0.0175), (0.036, 0.008), (0, 0.008)], M['china'], 24))
    P.add(lathe('mug', [(0, 0.008), (0.026, 0.008), (0.03, 0.012), (0.038, 0.03), (0.0405, 0.062), (0.0405, 0.078), (0.0385, 0.08), (0.0365, 0.078), (0.036, 0.05), (0.028, 0.02), (0, 0.016)], M['china'], 20))
    P.add(lathe('stripe', [(0.0398, 0.055), (0.0409, 0.057), (0.0409, 0.0615), (0.0402, 0.063)], M['tomato'], 20), fine=0.6)
    P.add(lathe('coffee', [(0.0362, 0.0), (0, 0.0)], M['coffee'], 18), (0, 0, 0.02 + 0.052 * full), fine=0.6)
    P.add(tube('ear', spline([(0.036, 0, 0.068), (0.056, 0, 0.07), (0.063, 0, 0.05), (0.052, 0, 0.03), (0.034, 0, 0.027)], 3), 0.0062, M['china'], 6, flat=0.8))
    P.add(tube('spoon', spline([(-0.062, 0.035, 0.016), (-0.03, 0.05, 0.016), (0.03, 0.055, 0.0155)], 3), 0.0022, M['chrome'], 5), fine=0.6)
    P.add(ball('bowl', 0.012, M['chrome'], 8, 4, 0.3), (0.042, 0.055, 0.0165), scale=(1.4, 0.85, 1), fine=0.6)


def squeeze(P, at, mat):
    """A soft bottle with a cone for a spout."""
    P.add(lathe('bottle', [(0, 0.0), (0.028, 0.0), (0.031, 0.004), (0.031, 0.012), (0.0295, 0.016), (0.0295, 0.118), (0.031, 0.122), (0.031, 0.13), (0.026, 0.137), (0.011, 0.147), (0.0045, 0.182), (0.003, 0.184), (0, 0.184)], mat, 22), at)


def shaker(P, at, mat, M):
    P.add(lathe('shaker', [(0, 0.0), (0.018, 0.0), (0.0205, 0.004), (0.016, 0.052), (0.0165, 0.056)], mat, 10, 20), at)
    P.add(lathe('cap', [(0.0175, 0.055), (0.0178, 0.064), (0.012, 0.075), (0, 0.078)], M['chrome'], 16), at)


def napkins(M, x, z, turn):
    P = on_top('napkins', x, z, turn)
    P.add(loft('case', [(-0.052, 0.1, 0.17, 0.018), (-0.056, 0.106, 0.176, 0.022), (-0.052, 0.112, 0.182, 0.026), (0.052, 0.112, 0.182, 0.026), (0.056, 0.106, 0.176, 0.022)], M['chrome'], 5), (0, 0, 0.098))
    P.add(box('foot', (0.118, 0.12, 0.01), M['black'], 0.004), (0, 0, 0))
    for s in (-1, 1):
        P.add(plate('face', rrect(0.082, 0.146, 0.012, 3), 0.004, M['tomato'], 0.001), (0, -0.0575, 0.098) if s < 0 else (0, 0.0575, 0.098), (0, 0, 0 if s < 0 else math.pi), fine=0.7)
        P.add(plate('napkin', rrect(0.05, 0.108, 0.004, 2), 0.004, M['paperwhite'], 0.001), (0, s * 0.0606, 0.098), (0, 0, 0 if s < 0 else math.pi), fine=0.6)


def caddy(M, x, z, turn):
    """The set every place shares: ketchup, mustard, salt, pepper and sugar on a wire tray."""
    P = on_top('caddy', x, z, turn)
    P.add(loft('tray', [(0, 0.225, 0.105, 0.03), (0.003, 0.235, 0.115, 0.035), (0.014, 0.24, 0.12, 0.037)], M['alu'], 5, (True, False), 'Z'))
    P.add(tube('wire', [(px, py, 0.05) for px, py in rrect(0.236, 0.116, 0.035, 5)], 0.0025, M['chrome'], 6, closed=True), fine=0.7)
    for sx in (-1, 1):
        P.add(tube('hoop', spline([(sx * 0.119, 0, 0.012), (sx * 0.12, 0, 0.09), (sx * 0.1, 0, 0.18), (0, 0, 0.225)], 5), 0.0032, M['chrome'], 6), fine=0.7)
    P.add(ball('knob', 0.009, M['tomato'], 12, 7), (0, 0, 0.23))
    squeeze(P, (-0.072, 0.0, 0.005), M['ketchup'])
    squeeze(P, (0.005, 0.012, 0.005), M['french'])
    shaker(P, (0.056, -0.026, 0.005), M['china'], M)
    shaker(P, (0.094, -0.022, 0.005), M['black'], M)
    # sugar, with a flap over its spout
    P.add(lathe('sugar', [(0, 0.0), (0.024, 0.0), (0.026, 0.003), (0.026, 0.07), (0.021, 0.082)], M['white'], 12, 20), (0.078, 0.026, 0.005))
    P.add(lathe('lid', [(0.0235, 0.078), (0.0235, 0.092), (0.012, 0.102), (0.005, 0.104), (0.0045, 0.116), (0, 0.117)], M['chrome'], 16), (0.078, 0.026, 0.005))


def till(M, x, z, turn):
    """The cash register, its back to the room: a price in the window, and it comes to pi."""
    P = on_top('till', x, z, turn)
    w = 0.36
    P.add(box('drawer', (w + 0.03, 0.40, 0.085), M['walnut'], 0.008), (0, 0, 0.012))
    P.add(box('plinth', (w + 0.045, 0.415, 0.014), M['chrome'], 0.005), (0, 0, 0))
    # stepped like a small skyscraper; the keys run down the far side
    side = [(-0.17, 0.0), (0.185, 0.0), (0.185, 0.045), (0.03, 0.19), (0.0, 0.215), (-0.12, 0.215), (-0.17, 0.17)]
    P.add(prism('body', side, w, M['mint'], 0.02, 4), (0, 0, 0.097))
    for i in range(3):
        P.add(box('fin', (w + 0.004, 0.30 - i * 0.02, 0.008), M['chrome'], 0.003), (0, -0.018, 0.118 + i * 0.021), fine=0.6)
    P.add(plate('shield', [(-0.1, 0.0), (0.1, 0.0), (0.1, 0.055), (0.05, 0.09), (-0.05, 0.09), (-0.1, 0.055)], 0.006, M['chrome'], 0.002), (0, -0.1755, 0.182))
    P.add(text('name', 'ATOMIC', 0.034, M['tomato'], RIGHTEOUS, 0.0012, 1.08), (0, -0.176, 0.218))
    # the window on top, seen from both sides
    P.add(loft('head', [(-0.055, w - 0.05, 0.115, 0.03), (-0.06, w - 0.04, 0.125, 0.035), (-0.05, w - 0.03, 0.135, 0.04), (0.05, w - 0.03, 0.135, 0.04), (0.06, w - 0.04, 0.125, 0.035), (0.055, w - 0.05, 0.115, 0.03)], M['mint'], 6), (0, -0.06, 0.375))
    P.add(tube('trim', [(px, -0.061, pz + 0.375) for px, pz in rrect(w - 0.075, 0.082, 0.018, 4)], 0.005, M['chrome'], 6, closed=True), (0, -0.06, 0))
    P.add(plate('window', rrect(w - 0.08, 0.078, 0.016, 3), 0.002, M['black'], 0), (0, -0.1215, 0.375))
    for i, ch in enumerate('$3.14'):
        P.add(text('name', ch, 0.062, M['white'], RIGHTEOUS, 0.001), (-0.098 + i * 0.049, -0.123, 0.375))
    # keys, four rows of round ones on stalks
    up = Vector((0, 0.145, -0.155)).normalized()
    out = Vector((0, 0.155, 0.145)).normalized()
    ink = ('keys', 'keys', 'keys', 'mustard', 'tomato')
    for r in range(4):
        for c in range(6):
            q = Vector((-0.125 + c * 0.05, 0.03, 0.19 + 0.097)) + up * (0.03 + r * 0.046)
            P.add(lathe('key', [(0.0155, 0.0), (0.0155, 0.009), (0.013, 0.0115), (0, 0.0115)], M[ink[(c + r) % 5 if c > 3 else 0]], 10), q + out * 0.008, (-math.atan2(0.155, 0.145), 0, 0), fine=0.6)
    P.add(tube('crank', spline([(w / 2, 0.04, 0.2), (w / 2 + 0.03, 0.04, 0.2), (w / 2 + 0.036, 0.055, 0.215), (w / 2 + 0.036, 0.12, 0.28)], 4), 0.006, M['chrome'], 8))
    P.add(ball('grip', 0.017, M['black'], 14, 8), (w / 2 + 0.036, 0.128, 0.288))


def bell(M, x, z):
    P = on_top('bell', x, z)
    P.add(lathe('foot', [(0, 0.0), (0.046, 0.0), (0.048, 0.004), (0.044, 0.012), (0.03, 0.015)], M['black'], 28))
    P.add(lathe('dome', [(0.043, 0.017), (0.0435, 0.02), (0.041, 0.034), (0.032, 0.047), (0.018, 0.055), (0.006, 0.0575)], M['chrome'], 28, 50))
    P.add(lathe('plunger', [(0.0045, 0.055), (0.0045, 0.066), (0.009, 0.068), (0.009, 0.072), (0.004, 0.075), (0, 0.075)], M['chrome'], 14))


def menu(M, x, z, turn):
    """A folded card with the day's special."""
    P = on_top('menu', x, z, turn)
    a = 0.30
    for s in (-1, 1):
        P.add(box('card', (0.14, 0.0022, 0.2), M['tomato' if s > 0 else 'card'], 0.0), (0, s * math.sin(a) * 0.2, 0), (-s * a, 0, 0))
    face = Matrix.Translation((0, -math.sin(a) * 0.2, 0)) @ Matrix.Rotation(a, 4, 'X')
    for s, size, up, ink in (('TODAY', 0.026, 0.168, 'tomato'), ('Pizza', 0.040, 0.118, 'ink'), ('& code', 0.032, 0.076, 'ink'), ('fresh', 0.022, 0.034, 'rust')):
        P.add(text('name', s, size, M[ink], RIGHTEOUS, 0.0006), face @ Vector((0, -0.0014, up)), (a, 0, 0))


def pan(M, x, z, r):
    """The tin a pizza is served on. It stays; the pizzas come and go (hall/Cook.tsx, ambient/Ambient.tsx)."""
    P = on_top('pan', x, z)
    P.add(lathe('pan', [(0, 0.0032), (r - 0.022, 0.0032), (r - 0.013, 0.0055), (r - 0.004, 0.0145), (r - 0.0015, 0.0162), (r, 0.0148), (r - 0.009, 0.004), (r - 0.018, 0.0), (0, 0.0)], M['alu'], 40, 40))


def things(M):
    pan(M, -1.85, 0.82, 0.252)
    pan(M, -1.3, 0.64, 0.288)
    # a cup at each of the places that get sat at, and one left behind
    cup(M, -2.13, 1.06, 0.5, 0.85)
    cup(M, -1.02, 1.07, -0.4, 0.6)
    cup(M, 0.12, 1.02, 2.2, 0.15)
    napkins(M, -2.92, 0.74, 0.25)
    caddy(M, -0.62, 0.86, -0.12)
    menu(M, -2.62, 0.62, 0.35)
    till(M, 0.98, 0.72, -0.22)
    bell(M, 0.02, 0.52)


def stool(M, x):
    P = Prop('stool', (x, 0.01, STOOL_Z))
    P.add(lathe('base', [(0, 0.0), (0.2, 0.0), (0.206, 0.005), (0.2, 0.013), (0.15, 0.025), (0.085, 0.047), (0.05, 0.082), (0.036, 0.15), (0.035, 0.57)], M['chrome'], 24, 50))
    P.add(torus('step', 0.155, 0.0105, M['chrome'], 24, 6), (0, 0, 0.245))
    for i in range(3):
        a = TAU * i / 3 + 0.5
        c = Vector((math.cos(a), math.sin(a), 0))
        P.add(tube('spoke', [c * 0.03 + Vector((0, 0, 0.27)), c * 0.155 + Vector((0, 0, 0.245))], 0.0065, M['chrome'], 6), fine=0.6)
    P.add(lathe('hub', [(0.035, 0.24), (0.044, 0.246), (0.044, 0.292), (0.035, 0.298)], M['chrome'], 18), fine=0.6)
    P.add(lathe('pan', [(0.035, 0.565), (0.06, 0.575), (0.13, 0.602), (0.206, 0.614)], M['stainless'], 26), fine=0.7)
    ribs = [(0.206, 0.612)]
    for i in range(3):
        z = 0.616 + i * 0.0145
        ribs += [(0.227, z), (0.2345, z + 0.006)]
    P.add(lathe('hoop', ribs + [(0.226, 0.660)], M['chrome'], 32, 25))
    # the cushion: piped round the edge, pulled in by a button and eight seams
    prof = [(0.222, 0.658), (0.236, 0.663), (0.2425, 0.676), (0.238, 0.692), (0.218, 0.706), (0.17, 0.7165), (0.1, 0.7205), (0.035, 0.7165), (0.016, 0.7115), (0, 0.711)]
    ob = lathe('cushion', prof, M['vinyl'], 32, 75)
    for v in ob.data.vertices:
        r = math.hypot(v.co.x, v.co.y)
        k = round((math.atan2(v.co.y, v.co.x) / TAU * 32)) % 4
        if k == 0 and 0.03 < r < 0.23:
            v.co.z -= 0.0075 * min(1, (r - 0.02) / 0.05) * (1 if r < 0.2 else 0.6)
    P.add(ob)
    P.add(torus('piping', 0.2385, 0.0048, M['piping'], 32, 4), (0, 0, 0.688))
    P.add(lathe('button', [(0.0155, 0.710), (0.0145, 0.7155), (0.008, 0.7185), (0, 0.719)], M['vinyl'], 14))
