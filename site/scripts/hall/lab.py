"""
The Data Lab corner: the bench with its instruments, the tape archive, the chair, what hangs on the
wall and stands about. The bench keeps the web scene's place (src/scene/zones/DataLab.tsx), moved
back to touch the wall.

Parts on a `live_...` layer are the ones the site animates or draws on; the rest is baked.
"""
import math
import os
import random
from mathutils import Vector
from kit import (TAU, Prop, ball, bend, box, cyl, lathe, lens, loft, merge, plate, prism, rrect, sheet, skin, spline, text, torus, tube, web)
from paint import paint, deg
from shell import lamp_light, mats as shell_mats

HERE = os.path.dirname(os.path.abspath(__file__))
RIGHTEOUS = os.path.join(HERE, '..', '..', 'public', 'fonts', 'Righteous.ttf')
BENCH = (3.66, 0, -0.9)
TURN = -math.pi / 2
TOP = 0.80      # the bench's working surface


def mats():
    M = shell_mats()
    M.update(
        walnut=paint('walnut', '#cfae93', rough=0.36, art='mat/walnut.webp', tile=0.9, spin=deg(0, 0, 90), grime=0.5, coat=0.35, vary=0.05),
        walnut_up=paint('walnut-up', '#c9a486', rough=0.4, art='mat/walnut.webp', tile=0.9, spin=deg(0, 90, 0), grime=0.6, coat=0.3, vary=0.05),
        bakelite=paint('bakelite', '#2a1b14', rough=0.32, dust=0.1),
        black=paint('black', '#141211', rough=0.45),
        rubber=paint('rubber', '#191716', rough=0.75),
        steel=paint('steel', '#4f6b78', rough=0.42, wear=0.8, vary=0.1),
        slate=paint('slate', '#5d7d86', rough=0.38, wear=0.8, vary=0.08),
        plate=paint('plate', '#b9b3a6', rough=0.36, metal=0.85, brushed=True, dust=0),
        keys=paint('keys', '#e9dcbd', rough=0.4, dust=0.05),
        rust=paint('rust', '#b5532f', rough=0.4, dust=0.05),
        vinyl=paint('vinyl', '#b52d26', rough=0.27, vary=0.05, grime=0.6),
        piping=paint('piping', '#eee2c8', rough=0.4),
        sheet=paint('sheet', '#efe7d2', rough=0.85, vary=0.02, dust=0),
        green=paint('green-bar', '#9fbf9b', rough=0.85, dust=0),
        leaf=paint('leaf', '#31583a', rough=0.36, vary=0.16, grime=0.7, dust=0.05),
        edge=paint('leaf-edge', '#b9b863', rough=0.4, vary=0.1, dust=0),
        soil=paint('soil', '#2b1c12', rough=1),
        tape=paint('tape', '#3a2115', rough=0.3, dust=0),
        ink=paint('ink', '#3d2a1d', rough=0.7, dust=0),
        ruby=paint('ruby', '#d42a1c', rough=0.2, dust=0),
        screen=paint('screen', '#ffb347', glow=1.3),
        poster=paint('poster', '#c8b58e', rough=0.8, dust=0),
        frame=paint('frame', '#4a2d1b', rough=0.4, dust=0.1),
    )
    return M


def build():
    M = mats()
    bench(M)
    terminal(M)
    scope(M)
    recorder(M)
    tapes(M)
    chair(M)
    desk_lamp(M)
    clutter(M)
    plant(M)
    clock(M)
    poster(M)
    pinboard(M)


def on_bench(name, x, y=0.0, z=TOP, turn=0.0):
    """A thing on the bench: x along it from its middle (toward the street), y toward the wall."""
    P = Prop(name, BENCH, TURN)
    from mathutils import Matrix
    P.frame = P.frame @ Matrix.Translation((x, y, z)) @ Matrix.Rotation(turn, 4, 'Z')
    return P


def bench(M):
    P = Prop('bench', BENCH, TURN)
    t = TOP - 0.04
    P.add(loft('top', [(0, 2.37, 0.75, 0.09), (0.005, 2.39, 0.77, 0.1), (0.035, 2.39, 0.77, 0.1), (0.04, 2.375, 0.755, 0.095)], M['walnut'], 6, axis='Z'), (0, 0, t))
    ribs = []
    for i in range(4):
        z = 0.004 + i * 0.008
        ribs += [(z, 2.392, 0.772, 0.1), (z + 0.002, 2.402, 0.782, 0.105), (z + 0.006, 2.402, 0.782, 0.105)]
    ribs.append((0.036, 2.392, 0.772, 0.1))
    P.add(loft('band', ribs, M['alu'], 6, (False, False), 'Z', 20), (0, 0, t))
    # drawers under the right half
    x = 0.8
    P.add(box('plinth', (0.5, 0.56, 0.07), M['black'], 0.006), (x, 0.03, 0.01))
    P.add(box('pedestal', (0.56, 0.66, t - 0.08), M['walnut_up'], 0.01), (x, 0.03, 0.08))
    h = (t - 0.08 - 0.05) / 3
    for i in range(3):
        z = 0.08 + 0.015 + i * (h + 0.01)
        P.add(box('drawer', (0.52, 0.022, h), M['cream'], 0.009, 3), (x, -0.31, z))
        P.add(tube('pull', spline([(-0.09, 0, 0), (-0.085, -0.028, 0), (0, -0.034, 0), (0.085, -0.028, 0), (0.09, 0, 0)], 5), 0.0065, M['chrome'], 8), (x, -0.32, z + h * 0.62))
    # two splayed legs with brass feet under the left half, and a board between
    for y in (-0.26, 0.28):
        s = 1 if y > 0 else -1
        P.add(lathe('leg', [(0, 0.0), (0.011, 0.0), (0.013, 0.09), (0.0145, 0.092), (0.027, 0.735), (0, 0.735)], M['walnut_up'], 16), (-1.04, y, 0.02), (0.075 * s, -0.085, 0))
        P.add(lathe('ferrule', [(0, -0.002), (0.0135, -0.002), (0.016, 0.1), (0.0135, 0.102)], M['brass'], 16), (-1.04, y, 0.02), (0.075 * s, -0.085, 0))
        P.add(box('block', (0.12, 0.09, 0.03), M['walnut'], 0.008), (-0.975, y - 0.05 * s, t - 0.03))
    P.add(box('modesty', (1.5, 0.018, 0.36), M['walnut_up'], 0.004), (-0.24, 0.3, t - 0.36))


def knob(P, at, r, mat, M, h=0.018, mark=0.0, ticks=0):
    """A control knob on a front panel: a skirt, a grip and a white line at `mark` radians."""
    x, y, z = at
    face = deg(90, 0, 0)
    P.add(lathe('knob', [(0, h), (r * 0.62, h), (r * 0.72, h * 0.88), (r * 0.76, h * 0.35), (r, h * 0.28), (r * 1.02, 0)], mat, 20), (x, y, z), face)
    P.add(box('mark', (r * 0.13, r * 0.6, 0.0012), M['white'], 0), (x + math.sin(mark) * r * 0.36, y - h + 0.0003, z + math.cos(mark) * r * 0.36), (math.pi / 2, mark, 0))
    for i in range(ticks):
        a = -2.2 + 4.4 * i / (ticks - 1)
        P.add(box('tick', (0.0016, 0.007, 0.001), M['ink'], 0), (x + math.sin(a) * r * 1.35, y - 0.0003, z + math.cos(a) * r * 1.35), (math.pi / 2, a, 0))


def terminal(M):
    P = on_bench('terminal', -0.66, 0.1)
    c = 0.365       # the housing's middle, above the bench
    P.add(loft('foot', [(0, 0.44, 0.34, 0.06), (0.012, 0.45, 0.35, 0.065), (0.02, 0.43, 0.33, 0.06)], M['bakelite'], 5, axis='Z'), (0, 0.02, 0))
    P.add(cyl('neck', 0.1, 0.05, M['bakelite'], 24), (0, 0.02, 0.015))
    P.add(loft('housing', [
        (-0.246, 0.655, 0.425, 0.05, 0, 0.055), (-0.262, 0.672, 0.442, 0.056, 0, 0.055), (-0.264, 0.75, 0.565, 0.075), (-0.258, 0.778, 0.59, 0.085), (-0.24, 0.795, 0.605, 0.092), (-0.215, 0.8, 0.61, 0.095),
        (-0.02, 0.8, 0.61, 0.095), (-0.016, 0.79, 0.60, 0.09), (-0.008, 0.79, 0.60, 0.09), (-0.004, 0.8, 0.61, 0.095), (0.05, 0.795, 0.605, 0.1),
        (0.13, 0.72, 0.53, 0.11), (0.21, 0.56, 0.42, 0.11), (0.25, 0.50, 0.37, 0.09), (0.262, 0.46, 0.33, 0.07)], M['cream'], 6, (False, True)), (0, 0, c))
    P.add(loft('bezel', [(-0.248, 0.657, 0.427, 0.05, 0, 0.055), (-0.226, 0.62, 0.39, 0.055, 0, 0.055), (-0.200, 0.585, 0.36, 0.06, 0, 0.055)], M['bakelite'], 6, (False, False)), (0, 0, c))
    # the picture tube: swelling toward the eye
    w, h, n, k = 0.60, 0.375, 12, 8
    grid = [[((j / n - 0.5) * w, -0.196 - 0.032 * (1 - (2 * j / n - 1) ** 2) * (1 - (2 * i / k - 1) ** 2) - 0.004, (i / k - 0.5) * h + 0.055) for j in range(n + 1)] for i in range(k + 1)]
    P.add(sheet('live_term', grid, M['screen']), (0, 0, c), layer='live_term')
    # under the screen: name, lamp, knobs
    y = -0.2645
    zb = c - 0.222
    P.add(text('name', 'DATA-LAB 1', 0.036, M['ink'], RIGHTEOUS, 0.0012, 1.05, 'LEFT'), (-0.315, y, zb))
    P.add(torus('ring', 0.0125, 0.0035, M['chrome'], 18, 6), (0.035, y - 0.001, zb), deg(90, 0, 0))
    P.add(ball('jewel', 0.0115, M['ruby'], 14, 8, 0.8), (0.035, y - 0.001, zb), layer='live_ruby')
    for i, x in enumerate((0.12, 0.185, 0.25)):
        knob(P, (x, y, zb), 0.0215, M['bakelite'], M, mark=(-0.7, 0.4, 1.6)[i])
    P.add(box('switch', (0.03, 0.012, 0.018), M['rust'], 0.003), (0.315, y - 0.003, zb - 0.009), deg(12, 0, 0))
    # slots over the tube
    for i in range(9):
        P.add(box('slot', (0.34, 0.0075, 0.003), M['black'], 0.001, 1), (0, -0.17 + i * 0.0165, c + 0.3035))
    for s in (-1, 1):
        for i in range(6):
            P.add(box('slot', (0.003, 0.0075, 0.18), M['black'], 0.001, 1), (s * 0.3995, -0.17 + i * 0.0165, c - 0.09))
    # the keyboard, on its own coiled lead
    K = on_bench('keyboard', -0.67, -0.262, TOP, 0.03)
    K.add(loft('deck', [(-0.088, 0.57, 0.014, 0.006, 0, 0.012), (-0.083, 0.582, 0.022, 0.008, 0, 0.014), (0.08, 0.582, 0.048, 0.012, 0, 0.027), (0.088, 0.57, 0.04, 0.012, 0, 0.026)], M['bakelite'], 4))
    key = box('key', (0.0345, 0.0305, 0.015), M['keys'], 0.0035, 1, (0.8, 0.76))
    tilt = math.atan2(0.026, 0.163)
    first = True
    for r in range(4):
        yy = -0.052 + r * 0.0355
        zz = 0.025 + (yy + 0.083) * math.tan(tilt) + 0.001
        for i in range(13):
            x = (i - 6) * 0.0402 + (r - 1.5) * 0.008
            if abs(x) > 0.27:
                continue
            m = M['rust'] if (i in (0, 12)) or (r == 3 and i > 9) else M['mint'] if (r == 1 and i == 11) else None
            if first and not m:
                K.add(key, (x, yy, zz), (tilt, 0, 0))
                first = False
            else:
                K.copy(key, (x, yy, zz), (tilt, 0, 0), mat=m)
    K.add(box('space', (0.24, 0.02, 0.012), M['keys'], 0.0035, 1, (0.96, 0.76)), (-0.01, -0.0775, 0.024), (tilt, 0, 0))
    coil = [(0.29 + 0.045 * math.sin(i / 90 * 1.6), 0.05 + i * 0.0017 + math.cos(i * 0.9) * 0.0075, 0.018 + math.sin(i * 0.9) * 0.0075) for i in range(80)]
    K.add(tube('lead', coil, 0.0028, M['rubber'], 5))


def scope(M):
    P = on_bench('scope', 0.24, 0.13)
    w, h, d = 0.47, 0.42, 0.44
    P.add(loft('case', [(-0.2, w - 0.03, h - 0.03, 0.015), (-0.208, w - 0.012, h - 0.012, 0.022), (-0.2, w, h, 0.028), (d - 0.225, w, h, 0.028), (d - 0.21, w - 0.02, h - 0.02, 0.02)], M['steel'], 4), (0, 0, h / 2 + 0.018))
    c = h / 2 + 0.018
    cx, cz, r = -0.075, 0.052, 0.128
    hole = [(cx + math.cos(TAU * i / 36) * (r + 0.006), cz + math.sin(TAU * i / 36) * (r + 0.006)) for i in range(36)]
    P.add(plate('face', rrect(w - 0.036, h - 0.036, 0.012, 3), 0.012, M['plate'], 0.002, [hole]), (0, -0.219, c))
    P.add(lathe('hood', [(r + 0.02, 0.0), (r + 0.021, 0.012), (r + 0.014, 0.022), (r + 0.004, 0.018), (r - 0.004, -0.012)], M['chrome'], 40), (cx, -0.219, c + cz), deg(90, 0, 0))
    P.add(lens('live_scope', r + 0.004, 0.012, M['screen']), (cx, -0.214, c + cz), layer='live_scope')
    y = -0.2195
    knob(P, (0.15, y, c + 0.125), 0.027, M['bakelite'], M, 0.022, -0.8, 11)
    knob(P, (0.15, y, c + 0.035), 0.027, M['bakelite'], M, 0.022, 0.9, 11)
    for i in range(4):
        knob(P, (-0.18 + i * 0.07, y, c - 0.135), 0.0165, M['rust'] if i == 1 else M['bakelite'], M, 0.016, -1.4 + i * 0.9, 0)
        P.add(box('label', (0.03, 0.001, 0.004), M['ink'], 0), (-0.18 + i * 0.07, y - 0.0003, c - 0.108))
    for x in (0.125, 0.18):
        P.add(lathe('jack', [(0.013, 0), (0.013, 0.005), (0.0085, 0.006), (0.0085, 0.018), (0.005, 0.018), (0.005, 0.008), (0, 0.008)], M['brass'], 16), (x, y, c - 0.065), deg(90, 0, 0))
    P.add(lathe('collar', [(0.012, 0), (0.012, 0.004), (0.006, 0.007), (0, 0.007)], M['chrome'], 14), (0.153, y, c - 0.135), deg(90, 0, 0))
    P.add(lathe('toggle', [(0, 0.0), (0.0028, 0.0), (0.0045, 0.022), (0.003, 0.026), (0, 0.027)], M['chrome'], 10), (0.153, y - 0.004, c - 0.135), deg(68, 0, 0))
    # rack handles, a strap on top, feet, louvres
    for s in (-1, 1):
        x = s * (w / 2 - 0.013)
        P.add(tube('grip', spline([(x, -0.21, -0.12), (x, -0.245, -0.115), (x, -0.258, -0.09), (x, -0.258, 0.09), (x, -0.245, 0.115), (x, -0.21, 0.12)], 4), 0.006, M['chrome'], 8), (0, 0, c))
        P.add(box('foot', (0.03, 0.03, 0.02), M['rubber'], 0.004), (s * 0.18, -0.15, 0))
        P.add(box('foot', (0.03, 0.03, 0.02), M['rubber'], 0.004), (s * 0.18, 0.15, 0))
        for i in range(7):
            P.add(box('slot', (0.003, 0.011, 0.16), M['black'], 0.001, 1), (s * w / 2, -0.09 + i * 0.03, c - 0.06))
    P.add(tube('strap', spline([(-0.1, 0, 0), (-0.094, 0, 0.022), (-0.06, 0, 0.032), (0.06, 0, 0.032), (0.094, 0, 0.022), (0.1, 0, 0)], 5), 0.013, M['bakelite'], 10, flat=0.38), (0, 0.0, c + h / 2 - 0.004))
    for s in (-1, 1):
        P.add(box('lug', (0.026, 0.034, 0.008), M['chrome'], 0.003), (s * 0.1, 0, c + h / 2 - 0.002))
    # a probe on its lead, lying in front
    lead = spline([(0.125, y - 0.016, c - 0.065), (0.13, y - 0.06, c - 0.09), (0.15, y - 0.075, 0.03), (0.2, y - 0.05, 0.004), (0.27, y - 0.09, 0.004), (0.22, y - 0.15, 0.004), (0.12, y - 0.135, 0.004), (0.05, y - 0.15, 0.007)], 6)
    P.add(tube('lead', lead, 0.0032, M['rubber'], 6))
    P.add(lathe('probe', [(0, 0.0), (0.003, 0.0), (0.007, 0.01), (0.0065, 0.085), (0.003, 0.092), (0.0012, 0.115), (0, 0.118)], M['rust'], 10), (0.052, y - 0.15, 0.008), deg(90, 0, -84))


def recorder(M):
    P = on_bench('recorder', 0.86, 0.06)
    w = 0.42
    P.add(prism('case', [(-0.23, 0.015), (0.25, 0.015), (0.25, 0.235), (0.0, 0.235), (-0.23, 0.125)], w, M['slate'], 0.014, 3))
    for x in (-0.17, 0.17):
        for y in (-0.19, 0.2):
            P.add(cyl('foot', 0.013, 0.02, M['rubber'], 12), (x, y, 0))
    slope = math.atan2(0.11, 0.23)
    # a steel platen on the slope for the paper to run over
    P.add(box('platen', (0.33, 0.235, 0.008), M['plate'], 0.003), (0, -0.115, 0.178), (slope, 0, 0))
    # the paper: out of the slot, over the platen, off the front of the bench and down
    path = spline([(0, 0.15, 0.245), (0, 0.08, 0.252), (0, 0.0, 0.246), (0, -0.115, 0.193), (0, -0.225, 0.139), (0, -0.285, 0.075), (0, -0.365, 0.024), (0, -0.44, 0.006), (0, -0.475, -0.05), (0, -0.483, -0.16), (0, -0.478, -0.28), (0, -0.468, -0.38), (0, -0.485, -0.45), (0, -0.53, -0.475)], 3)
    rows = [[(x, p.y, p.z) for x in (-0.135, 0.0, 0.135)] for p in path[::-1]]
    P.add(sheet('live_paper', rows, M['sheet']), layer='live_paper')
    P.add(cyl('roll', 0.036, 0.29, M['sheet'], 24, 0.002), (-0.145, 0.175, 0.262), deg(0, 90, 0))
    for s in (-1, 1):
        P.add(box('cheek', (0.012, 0.1, 0.075), M['alu'], 0.005), (s * 0.158, 0.17, 0.225))
        P.add(box('cheek', (0.014, 0.05, 0.075), M['alu'], 0.005), (s * 0.18, -0.06, 0.195), (slope, 0, 0))
    P.add(cyl('rail', 0.0045, 0.36, M['chrome'], 10), (-0.18, -0.075, 0.262), deg(0, 90, 0))
    # the pen runs along the rail: the site moves it
    pen = [cyl('pen', 0.007, 0.05, M['ruby'], 12, 0.002), box('carriage', (0.03, 0.03, 0.022), M['bakelite'], 0.004), lathe('nib', [(0, -0.018), (0.0016, -0.017), (0.006, 0.0)], M['brass'], 10)]
    pen[1].location = (0, 0.004, 0.02)
    for o in pen:
        o.rotation_euler = (0, 0, 0)
    import bpy
    bpy.context.view_layer.update()
    P.add(merge('live_pen', pen), (0, -0.085, 0.226), (slope, 0, 0), layer='live_pen')
    P.add(lathe('crank', [(0, 0.03), (0.026, 0.03), (0.029, 0.026), (0.029, 0.006), (0.022, 0.0)], M['bakelite'], 24), (w / 2 - 0.002, 0.1, 0.15), deg(0, 90, 0))
    P.add(lathe('hub', [(0, 0.034), (0.008, 0.034), (0.01, 0.028)], M['chrome'], 14), (w / 2 - 0.002, 0.1, 0.15), deg(0, 90, 0))
    for i in range(3):
        P.add(cyl('button', 0.009, 0.01, (M['ruby'], M['keys'], M['mint'])[i], 14, 0.002), (-0.19 + 0.0, -0.2 + i * 0.028, 0.139 + i * 0.0134), (slope, 0, 0))
    P.add(text('name', 'RAINFALL', 0.024, M['white'], RIGHTEOUS, 0.001, 1.1), (0, -0.2305, 0.07))


def reel(M, r=0.13):
    """A tape reel: three spokes, a full pack of tape. Built flat, facing up."""
    import bpy
    parts = []
    spokes = []
    for k in range(3):
        a0 = k * TAU / 3 + 0.34
        hole = [(math.cos(a0 + 1.4 * i / 8) * r * 0.88, math.sin(a0 + 1.4 * i / 8) * r * 0.88) for i in range(9)] + [(math.cos(a0 + 1.4 - 1.4 * i / 8) * r * 0.42, math.sin(a0 + 1.4 - 1.4 * i / 8) * r * 0.42) for i in range(9)]
        spokes.append(hole)
    ring = [(math.cos(TAU * i / 48) * r, math.sin(TAU * i / 48) * r) for i in range(48)]
    front = plate('flange', ring, 0.004, M['alu'], 0.001, spokes)
    front.location = (0, -0.03, 0)
    parts.append(front)
    pack = lathe('pack', [(r * 0.3, 0.0), (r * 0.86, 0.0), (r * 0.86, 0.02), (r * 0.3, 0.02)], M['tape'], 40)
    pack.rotation_euler = deg(90, 0, 0)
    pack.location = (0, -0.003, 0)
    parts.append(pack)
    hub = lathe('hub', [(r * 0.34, 0.0), (r * 0.34, 0.03), (r * 0.2, 0.034), (r * 0.18, 0.046), (r * 0.12, 0.05), (0, 0.05)], M['cream'], 28)
    hub.rotation_euler = deg(90, 0, 0)
    parts.append(hub)
    for k in range(3):
        s = box('spline', (r * 0.05, 0.004, r * 0.1), M['bakelite'], 0)
        a = k * TAU / 3
        s.location = (math.sin(a) * r * 0.2, -0.048, math.cos(a) * r * 0.2 - r * 0.0)
        s.rotation_euler = (0, a, 0)
        parts.append(s)
    bpy.context.view_layer.update()
    return merge('live_reel', parts)


def tapes(M):
    P = Prop('tapes', (2.93, 0, -2.33), 0.0)
    w, h, d = 0.70, 1.62, 0.42
    P.add(box('plinth', (w - 0.05, d - 0.05, 0.08), M['black'], 0.005), (0, 0.01, 0.01))
    P.add(loft('cabinet', [(-d / 2, w - 0.02, h - 0.02, 0.025), (-d / 2 - 0.0, w - 0.02, h - 0.02, 0.025), (-d / 2 + 0.012, w, h, 0.035), (d / 2 - 0.01, w, h, 0.035), (d / 2, w - 0.02, h - 0.02, 0.025)][1:], M['slate'], 5), (0, 0, 0.09 + h / 2))
    f = -d / 2
    # the deck: a black well behind a steel surround
    zc = 1.31
    dw, dh = 0.60, 0.62
    P.add(plate('surround', rrect(dw + 0.05, dh + 0.05, 0.05, 6), 0.022, M['alu'], 0.005, [rrect(dw, dh, 0.03, 5)]), (0, f - 0.02, zc))
    P.add(box('well', (dw + 0.02, 0.01, dh + 0.02), M['black'], 0), (0, f - 0.004, zc - dh / 2 - 0.01))
    r = 0.13
    at = [(-0.148, zc + 0.135), (0.148, zc + 0.135)]
    one = reel(M, r)
    P.add(one, (at[0][0], f - 0.01, at[0][1]), layer='live_reel')
    P.copy(one, (at[1][0], f - 0.01, at[1][1]), (0, 0.7, 0), layer='live_reel2')
    # heads, rollers and the tape's own path between them
    hz = zc - 0.12
    P.add(box('heads', (0.2, 0.045, 0.1), M['plate'], 0.008), (0, f - 0.028, hz - 0.05))
    P.add(box('shield', (0.09, 0.05, 0.06), M['chrome'], 0.012, 3), (0, f - 0.032, hz - 0.03))
    rollers = [(-0.21, hz + 0.01), (-0.15, hz - 0.085), (0.15, hz - 0.085), (0.21, hz + 0.01)]
    for x, z in rollers:
        P.add(lathe('roller', [(0.013, 0), (0.013, 0.006), (0.008, 0.008), (0.008, 0.026), (0.013, 0.028), (0.013, 0.032), (0.004, 0.034), (0, 0.034)], M['chrome'], 18), (x, f - 0.008, z), deg(90, 0, 0))
    run = [(at[0][0] - r * 0.85, at[0][1]), (-0.222, hz + 0.01), (-0.158, hz - 0.094), (-0.09, hz + 0.0), (0.09, hz + 0.0), (0.158, hz - 0.094), (0.222, hz + 0.01), (at[1][0] + r * 0.85, at[1][1])]
    P.add(tube('path', [(x, f - 0.024, z) for x, z in run], 0.009, M['tape'], 4, flat=0.12))
    P.add(text('name', 'RAIN ARCHIVE', 0.034, M['cream'], RIGHTEOUS, 0.001, 1.1), (0, f - 0.0095, zc - dh / 2 + 0.045))
    # the panel: two rows of lamps and four rockers
    pz = 0.86
    P.add(plate('panel', rrect(0.62, 0.17, 0.02, 4), 0.016, M['cream'], 0.004), (0, f - 0.014, pz))
    lamps = []
    for i in range(12):
        x, z = -0.255 + (i % 6) * 0.045, pz + (0.03 if i < 6 else -0.03)
        P.add(lathe('socket', [(0.0135, 0), (0.0135, 0.005), (0.0095, 0.007), (0.0095, 0.003)], M['chrome'], 11), (x, f - 0.013, z), deg(90, 0, 0))
        o = ball('live_lamps', 0.009, M['screen'], 10, 6, 0.7)
        lamps.append((o, (x, f - 0.0185, z)))
    for i, (o, a) in enumerate(lamps):
        o['i'] = i
        P.add(o, a, layer='live_lamps')
    for i in range(4):
        x = 0.07 + i * 0.062
        P.add(box('rocker-well', (0.044, 0.006, 0.07), M['bakelite'], 0.003), (x, f - 0.016, pz - 0.035))
        P.add(box('rocker', (0.034, 0.014, 0.056), (M['rust'], M['keys'], M['keys'], M['mint'])[i], 0.004), (x, f - 0.02, pz - 0.028), deg(10 if i % 2 else -10, 0, 0))
    # two louvred doors below
    for s in (-1, 1):
        x = s * 0.158
        P.add(box('door', (0.302, 0.014, 0.58), M['slate'], 0.006), (x, f - 0.006, 0.15))
        for i in range(8):
            P.add(box('louvre', (0.2, 0.012, 0.012), M['slate'], 0.004, 1), (x, f - 0.013, 0.44 + i * 0.027), deg(35, 0, 0))
        P.add(box('latch', (0.012, 0.016, 0.075), M['chrome'], 0.004), (x - s * 0.125, f - 0.016, 0.33))
    for i in range(7):
        P.add(box('slot', (0.4, 0.012, 0.003), M['black'], 0.001, 1), (0, -0.09 + i * 0.03, 0.09 + h - 0.0015))


def chair(M):
    P = Prop('chair', (2.66, 0.01, -1.36), math.pi / 2 - 0.62)
    z = 0.44
    P.add(loft('pad', [(0, 0.33, 0.33, 0.1), (0.004, 0.375, 0.375, 0.12), (0.022, 0.405, 0.4, 0.13), (0.044, 0.40, 0.395, 0.13), (0.06, 0.365, 0.36, 0.12), (0.068, 0.27, 0.265, 0.1), (0.07, 0.1, 0.1, 0.05)], M['vinyl'], 8, axis='Z', smooth=70), (0, 0, z))
    P.add(tube('piping', [(x, y, 0) for x, y in rrect(0.407, 0.402, 0.131, 8)], 0.0048, M['piping'], 6, closed=True), (0, 0, z + 0.03))
    P.add(cyl('button', 0.013, 0.008, M['vinyl'], 16, 0.003), (0, 0, z + 0.064))
    P.add(tube('ring', [(x, y, 0) for x, y in rrect(0.33, 0.33, 0.1, 6)], 0.0095, M['chrome'], 8, closed=True), (0, 0, z - 0.008))
    for sx in (-1, 1):
        for sy in (-1, 1):
            P.add(tube('leg', [(sx * 0.13, sy * 0.13, z - 0.005), (sx * 0.2, sy * 0.2, 0.03)], 0.0095, M['chrome'], 10))
            P.add(cyl('tip', 0.013, 0.035, M['rubber'], 12, 0.003), (sx * 0.2015, sy * 0.2015, 0.0))
        P.add(tube('post', spline([(sx * 0.12, 0.12, z - 0.004), (sx * 0.125, 0.19, z + 0.0), (sx * 0.13, 0.225, z + 0.06), (sx * 0.135, 0.245, z + 0.2), (sx * 0.135, 0.262, z + 0.36)], 5), 0.0095, M['chrome'], 10))
    P.add(torus('stretcher', 0.226, 0.0065, M['chrome'], 40, 8), (0, 0, 0.17))
    back = loft('back', [(-0.036, 0.1, 0.05, 0.02), (-0.034, 0.3, 0.13, 0.06), (-0.026, 0.38, 0.195, 0.085), (-0.008, 0.415, 0.225, 0.1), (0.006, 0.405, 0.215, 0.1), (0.016, 0.37, 0.18, 0.08), (0.018, 0.2, 0.08, 0.04)], M['vinyl'], 8, smooth=70)
    P.add(bend(back, -0.75), (0, 0.262, z + 0.34), deg(-8, 0, 0))
    pip = tube('piping', [(x, 0, y) for x, y in rrect(0.418, 0.228, 0.101, 8)], 0.0046, M['piping'], 6, closed=True)
    P.add(bend(pip, -0.75), (0, 0.256, z + 0.34), deg(-8, 0, 0))


def desk_lamp(M):
    P = on_bench('desk-lamp', -0.12, 0.25)
    P.add(lathe('base', [(0, 0.0), (0.078, 0.0), (0.082, 0.006), (0.078, 0.018), (0.05, 0.03), (0.018, 0.036), (0.012, 0.05), (0, 0.05)], M['tomato'], 32))
    elbow, wrist = Vector((0.03, 0.03, 0.40)), Vector((-0.10, -0.23, 0.69))
    P.add(tube('arm', [(0, 0, 0.04), elbow], 0.0065, M['brass'], 10))
    P.add(tube('arm', [elbow, wrist], 0.0065, M['brass'], 10))
    P.add(ball('joint', 0.016, M['brass'], 12, 8), elbow)
    P.add(ball('joint', 0.014, M['brass'], 12, 8), wrist)
    aim = Vector((-0.22, -0.33, 0.0)) - wrist
    q = aim.to_track_quat('-Z', 'Y').to_euler()
    shade = [(0.016, 0.03), (0.021, 0.028), (0.024, 0.0), (0.03, -0.012), (0.045, -0.03), (0.082, -0.1), (0.086, -0.104), (0.084, -0.109), (0.079, -0.106)]
    P.add(lathe('shade', shade, M['tomato'], 32, 60), wrist, q)
    P.add(lathe('lining', [(0.078, -0.105), (0.042, -0.032), (0.024, -0.014), (0.0, -0.012)], M['white'], 32, 60), wrist, q)
    d = aim.normalized()
    P.add(ball('live_bulb', 0.024, M['bulb'], 16, 10), wrist + d * 0.062, layer='live_bulb')
    lamp_light('desk-lamp', P.frame @ (wrist + d * 0.075), 9, 0.02, kind='SPOT', aim=P.frame @ (wrist + aim), cone=112, blend=0.55)


def clutter(M):
    rnd = random.Random(4)
    # a mug
    P = on_bench('mug', -0.1, -0.24, TOP, 0.9)
    P.add(lathe('mug', [(0, 0.0), (0.034, 0.0), (0.039, 0.005), (0.041, 0.02), (0.041, 0.088), (0.0425, 0.093), (0.0395, 0.0935), (0.0375, 0.088), (0.0365, 0.012), (0, 0.009)], M['cream'], 32))
    P.add(lathe('stripe', [(0.0412, 0.03), (0.0417, 0.031), (0.0417, 0.05), (0.0412, 0.051)], M['tomato'], 32))
    P.add(tube('handle', spline([(0.039, 0, 0.074), (0.062, 0, 0.078), (0.073, 0, 0.055), (0.062, 0, 0.028), (0.039, 0, 0.022)], 5), 0.0058, M['cream'], 8))
    P.add(cyl('coffee', 0.037, 0.002, M['tape'], 28), (0, 0, 0.076))
    # fan-fold printouts with green bars, a pencil on top
    P = on_bench('printout', 0.33, -0.235, TOP, -0.09)
    for i in range(5):
        P.add(box('fold', (0.27, 0.2, 0.0062), M['sheet'], 0.001, 1), (rnd.uniform(-0.002, 0.002), rnd.uniform(-0.002, 0.002), i * 0.0066), (0, 0, rnd.uniform(-0.01, 0.01)))
    for i in range(6):
        P.add(box('bar', (0.232, 0.0145, 0.0006), M['green'], 0), (0, -0.085 + i * 0.033, 0.0328))
    P.add(lathe('pencil', [(0, 0.0), (0.0034, 0.0), (0.0036, 0.135), (0.001, 0.15), (0, 0.152)], M['mustard'], 6, 10), (-0.075, -0.045, 0.0368), deg(90, 0, -58))
    # manuals and a box of punched cards by the wall
    P = on_bench('manuals', -1.105, 0.17, TOP, 0.0)
    x = -0.052
    for th, hh, m in ((0.032, 0.25, 'tomato'), (0.024, 0.235, 'cream'), (0.036, 0.26, 'mint')):
        P.add(box('cover', (th, 0.19, hh), M[m], 0.004), (x + th / 2, 0, 0))
        P.add(box('pages', (th - 0.008, 0.184, hh - 0.01), M['sheet'], 0), (x + th / 2, -0.0045, 0.006))
        P.add(box('label', (th * 0.55, 0.001, 0.05), M['piping'] if m != 'cream' else M['rust'], 0), (x + th / 2, -0.0952, hh * 0.6))
        x += th + 0.002
    # a waste basket with what did not work out
    P = Prop('basket', (3.42, 0.01, 0.52), 0.3)
    P.add(lathe('basket', [(0, 0.004), (0.088, 0.004), (0.092, 0.0), (0.098, 0.006), (0.125, 0.29), (0.13, 0.298), (0.127, 0.304), (0.1215, 0.296), (0.094, 0.012), (0, 0.012)], M['mint'], 36))
    for i in range(6):
        b = ball('paper', 0.05, M['sheet'], 9, 6)
        for v in b.data.vertices:
            v.co *= 1 + rnd.uniform(-0.28, 0.16)
        for p in b.data.polygons:
            p.use_smooth = False
        a = i * TAU / 5
        P.add(b, (math.cos(a) * 0.055 * (i > 0), math.sin(a) * 0.055 * (i > 0), 0.255 + 0.03 * (i == 0) + rnd.uniform(-0.01, 0.012)), (rnd.random() * 6, rnd.random() * 6, 0))
    b = ball('paper', 0.042, M['sheet'], 9, 6)
    for v in b.data.vertices:
        v.co *= 1 + rnd.uniform(-0.28, 0.16)
    for p in b.data.polygons:
        p.use_smooth = False
    P.add(b, (0.24, 0.08, 0.034))
    # power: a socket on the wall and the leads that come down to it
    P = Prop('leads', BENCH, TURN)
    P.add(box('socket', (0.09, 0.02, 0.13), M['cream'], 0.006), (-0.3, 0.415, 0.30))
    for i, (x, z) in enumerate(((-0.66, TOP + 0.2), (0.24, TOP + 0.1), (0.8, TOP + 0.05))):
        e = -0.32 + 0.02 * i
        P.add(tube('lead', spline([(x, 0.36, z), (x, 0.415, z - 0.12), (x * 0.9 + e * 0.1, 0.418, TOP - 0.2 - 0.05 * i), ((x + e) / 2, 0.41, 0.16 + 0.05 * i), (e, 0.40, 0.2), (e, 0.40, 0.33 + 0.02 * i)], 7), 0.0042, M['rubber'], 6))


def plant(M):
    P = Prop('plant', (3.80, 0.01, -2.33), 0.5)
    rnd = random.Random(11)
    for k in range(3):
        a = k * TAU / 3 + 0.4
        P.add(tube('peg', [(math.cos(a) * 0.115, math.sin(a) * 0.115, 0.24), (math.cos(a) * 0.17, math.sin(a) * 0.17, 0.0)], lambda t: 0.014 - 0.006 * t, M['walnut_up'], 10))
    P.add(lathe('pot', [(0, 0.10), (0.06, 0.10), (0.105, 0.115), (0.138, 0.15), (0.152, 0.22), (0.156, 0.40), (0.16, 0.415), (0.154, 0.418), (0.147, 0.405), (0.145, 0.37)], M['cream'], 40))
    P.add(cyl('soil', 0.146, 0.01, M['soil'], 24), (0, 0, 0.365))
    for i in range(15):
        a = i * 2.4 + rnd.uniform(-0.3, 0.3)
        r = 0.02 + 0.075 * math.sqrt(i / 15)
        L = rnd.uniform(0.62, 1.08) * (1.12 - 0.5 * i / 15)
        w = rnd.uniform(0.030, 0.042)
        lean = 0.08 + 0.30 * i / 15 + rnd.uniform(-0.03, 0.05)
        twist = rnd.uniform(-0.7, 0.7)
        rows = []
        n = 9
        for j in range(n + 1):
            t = j / n
            half = w * (0.72 + 0.62 * t) * (1 if t < 0.55 else max(1 - ((t - 0.55) / 0.45) ** 2.2, 0.02))
            out = r + L * t * lean * (0.5 + 0.7 * t)
            z = 0.37 + L * t * (1 - 0.10 * lean * t)
            th = a + math.pi / 2 + twist * t
            c = Vector((math.cos(a) * out, math.sin(a) * out, z))
            side = Vector((math.cos(th), math.sin(th), 0))
            deep = Vector((math.cos(a), math.sin(a), 0)) * half * 0.35
            rows.append([c - side * half + deep, c - side * half * 0.84 + deep * 0.7, c, c + side * half * 0.84 + deep * 0.7, c + side * half + deep])
        P.add(leaf(rows, M), (0, 0, 0))


def leaf(rows, M):
    """A blade from rows of five points: green down the middle, yellow along both edges, seen from both sides."""
    import bmesh
    import bpy
    bm = bmesh.new()
    n = Vector((0, 0, 0))
    vs = [[bm.verts.new(p) for p in row] for row in rows]
    for a, b in zip(vs, vs[1:]):
        for k in range(4):
            f = bm.faces.new((a[k], a[k + 1], b[k + 1], b[k]))
            f.material_index = 1 if k in (0, 3) else 0
    front = bm.faces[:]
    ret = bmesh.ops.duplicate(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:])
    back = [g for g in ret['geom'] if isinstance(g, bmesh.types.BMFace)]
    bmesh.ops.reverse_faces(bm, faces=back)
    bm.normal_update()
    # a hair of thickness, so the two sides do not fight
    moved = {v for f in back for v in f.verts}
    for v in moved:
        v.co += v.normal * 0.0014
    for f in bm.faces:
        f.smooth = True
    me = bpy.data.meshes.new('leaf')
    bm.to_mesh(me)
    bm.free()
    me.materials.append(M['leaf'])
    me.materials.append(M['edge'])
    ob = bpy.data.objects.new('leaf', me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def clock(M):
    """A sunburst clock over the terminal. Its hands are the site's: they show the visitor's own time."""
    P = Prop('clock', (4.095, 2.36, -1.62), TURN)
    face = deg(90, 0, 0)
    for i in range(24):
        a = TAU * i / 24
        long = i % 2 == 0
        L = 0.335 if i % 6 == 0 else 0.295 if long else 0.215
        w = 0.0125 if long else 0.0085
        d = Vector((math.sin(a), 0, math.cos(a)))
        s = Vector((math.cos(a), 0, -math.sin(a)))
        k = 0.42 if long else 0.6      # where along it the spike is widest
        body = [Vector((0, -0.012, 0)) + d * r + s * o for r, o in ((0.1, -w * 0.3), (0.1 + (L - 0.1) * k, -w), (L, -0.0008), (L, 0.0008), (0.1 + (L - 0.1) * k, w), (0.1, w * 0.3))]
        ridge = [Vector((0, -0.024 if 0 < j < 5 and j not in (2, 3) else -0.016, 0)) + d * r for j, r in enumerate((0.1, 0.1 + (L - 0.1) * k, L, L, 0.1 + (L - 0.1) * k, 0.1))]
        P.add(skin('ray', [body, ridge], M['brass'] if long else M['walnut_up'], (True, False), 10))
        if long:
            P.add(ball('bead', 0.0125 if i % 6 else 0.017, M['brass'], 9, 6), d * (L + 0.006) + Vector((0, -0.014, 0)))
    P.add(lathe('body', [(0.128, 0.0), (0.13, 0.014), (0.128, 0.026), (0.118, 0.03), (0.112, 0.026), (0.108, 0.018), (0, 0.018)], M['brass'], 48), (0, 0, 0), face)
    P.add(lathe('dial', [(0.1085, 0.0185), (0, 0.0195)], M['white'], 48), (0, 0, 0), face)
    for i in range(12):
        a = TAU * i / 12
        big = i % 3 == 0
        P.add(box('hour', (0.008 if big else 0.004, 0.02 if big else 0.013, 0.0014), M['ink'], 0), (math.sin(a) * 0.089, -0.0195, math.cos(a) * 0.089), (math.pi / 2, a, 0))
    # the hands point at twelve and turn about the middle of the dial
    for name, L, w, y in (('live_hour', 0.056, 0.0085, -0.022), ('live_minute', 0.086, 0.006, -0.0245), ('live_second', 0.092, 0.002, -0.027)):
        t = 0.018
        P.add(plate(name, [(-w * 0.6, -t), (w * 0.6, -t), (w * 0.5, L * 0.86), (0, L), (-w * 0.5, L * 0.86)], 0.0015, M['ruby'] if name == 'live_second' else M['ink']), (0, y, 0), layer=name)
    P.add(lathe('cap', [(0.0085, 0.0), (0.0085, 0.004), (0.004, 0.007), (0, 0.007)], M['brass'], 16), (0, -0.0275, 0), face)


def pinboard(M):
    """Cork, pins and string: charts that are still being argued about. Shapes only, no figures."""
    cork = paint('cork', '#b48a58', rough=0.95, vary=0.22, grain=70, grime=0.7, dust=0)
    P = Prop('pinboard', (4.095, 2.0, 0.72), TURN)
    w, h = 1.06, 0.74
    P.add(plate('frame', rrect(w + 0.07, h + 0.07, 0.012, 2), 0.024, M['frame'], 0.005, [rrect(w - 0.006, h - 0.006, 0.002, 1)]), (0, -0.024, 0))
    P.add(box('cork', (w, 0.012, h), cork, 0), (0, -0.007, -h / 2))
    rnd = random.Random(7)
    y0 = -0.0135
    pins = []

    def note(x, z, sw, sh, turn, mat, pin):
        """A sheet hung by one pin; returns a way to draw on it."""
        ca, sa = math.cos(turn), math.sin(turn)
        lift = 0.0015 * len(pins)
        P.add(box('note', (sw, 0.001, sh), mat, 0), (x + sa * sh / -2, y0 - lift, z - ca * sh / 2), (0, turn, 0))

        def at(u, v, out=0.0009):
            return Vector((x + ca * u + sa * v, y0 - lift - out, z - sa * u + ca * v))
        p = at(0, sh / 2 - 0.014, 0.004)
        P.add(ball('pin', 0.0085, M[pin], 9, 6), p)
        pins.append(p)
        return at, turn

    def bar(at, turn, u, v, bw, bh, mat):
        P.add(box('mark', (bw, 0.0006, bh), mat, 0), at(u, v), (0, turn, 0))

    at, t = note(-0.33, 0.13, 0.27, 0.35, -0.05, M['sheet'], 'tomato')
    bar(at, t, -0.02, 0.105, 0.15, 0.012, M['ink'])
    bar(at, t, -0.045, 0.082, 0.10, 0.006, M['ink'])
    for i, v in enumerate((0.05, 0.085, 0.06, 0.12, 0.155, 0.10, 0.07)):
        bar(at, t, -0.096 + i * 0.032, -0.135, 0.021, v, M['tomato'] if i == 4 else M['wains'])
    bar(at, t, 0, -0.1385, 0.23, 0.0025, M['ink'])

    at, t = note(0.07, 0.175, 0.38, 0.25, 0.035, M['sheet'], 'mustard')
    bar(at, t, -0.09, 0.077, 0.14, 0.010, M['ink'])
    bar(at, t, 0, -0.095, 0.32, 0.002, M['ink'])
    bar(at, t, -0.16, -0.095, 0.002, 0.15, M['ink'])
    for mat, f, a in ((M['tomato'], 1.0, 0.05), (M['wains'], 1.7, 0.028)):
        line = [at(-0.155 + 0.31 * i / 24, -0.03 + math.sin(i * 0.42 * f) * a * (0.5 + i / 40) + rnd.uniform(-0.006, 0.006), 0.0016) for i in range(25)]
        P.add(tube('curve', line, 0.0019, mat, 4))

    at, t = note(0.39, 0.02, 0.21, 0.27, -0.07, M['sheet'], 'mint')
    bar(at, t, -0.03, 0.082, 0.10, 0.009, M['ink'])
    bar(at, t, 0, -0.105, 0.17, 0.002, M['ink'])
    bar(at, t, -0.085, -0.105, 0.002, 0.16, M['ink'])
    for i in range(20):
        u = rnd.uniform(0, 1)
        P.add(cyl('dot', 0.0042, 0.0006, M['tomato'] if i % 5 == 0 else M['ink'], 8), at(-0.072 + 0.15 * u, -0.088 + 0.11 * u + rnd.gauss(0, 0.017)), deg(90, 0, 0))

    note(-0.06, -0.195, 0.085, 0.085, 0.09, M['mustard'], 'tomato')
    note(0.075, -0.215, 0.085, 0.085, -0.06, paint('note', '#a9cdb8', rough=0.9, dust=0), 'tomato')
    for a, b in ((0, 3), (3, 2), (3, 1)):
        q = pins[a].lerp(pins[b], 0.5) + Vector((0, -0.002, -0.012))
        P.add(tube('string', spline([pins[a], q, pins[b]], 5), 0.0013, M['tomato'], 4))


def poster(M):
    P = Prop('poster', (4.095, 2.03, -0.5), TURN)
    w, h = 0.72, 0.955
    P.add(plate('frame', rrect(w + 0.075, h + 0.075, 0.012, 2), 0.026, M['frame'], 0.006, [rrect(w - 0.008, h - 0.008, 0.002, 1)]), (0, -0.026, 0))
    P.add(sheet('poster', [[(-w / 2, -0.012, -h / 2), (w / 2, -0.012, -h / 2)], [(-w / 2, -0.012, h / 2), (w / 2, -0.012, h / 2)]], M['poster']), layer='poster')
    # a brass picture light
    z = h / 2 + 0.085
    P.add(tube('stem', spline([(0, 0.0, z - 0.035), (0, -0.05, z + 0.0), (0, -0.12, z + 0.03), (0, -0.155, z + 0.012)], 5), 0.0055, M['brass'], 8))
    P.add(cyl('hood', 0.021, 0.34, M['brass'], 20, 0.004), (-0.17, -0.165, z), deg(0, 90, 0))
    P.add(box('live_strip', (0.3, 0.014, 0.004), M['bulb'], 0), (0, -0.158, z - 0.0225), layer='live_strip')
    for i in range(3):
        lamp_light(f'picture-{i}', P.frame @ Vector(((i - 1) * 0.11, -0.155, z - 0.03)), 1.5, 0.012, kind='SPOT', aim=P.frame @ Vector(((i - 1) * 0.12, 0.0, -0.05)), cone=120, blend=0.7)
