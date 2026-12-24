"""
The breaker that the diner is started with: an enamel panel with a gauge, a window for the counter and a slot for the
lever, and the lever's handle as a picture of its own, for it moves. The needle, the drums, the arrows' light and all words
are the page's (src/ui/Loader.tsx), which knows from here where they belong.

    PYTHON -W ignore breaker.py [look] [panel handle]
"""
import math
import os
import sys
import time
import bpy
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from studio import HALL, PUBLIC, WORK, camera, empty, lamp, room, save, shoot
from kit import Prop, arch, ball, box, fillet, lathe, plate, rrect, sweep, torus, tube  # noqa: F401
from paint import paint

# The panel in metres, as the page has it in hundreds of pixels: 0.4 by 0.56, its middle at the origin
W, H = 0.40, 0.56
# how much room the picture leaves round it, for its shadow
EDGE = 0.02
DIAL = (0.0, 0.108)
R = 0.104
SLOT = (0.0, -0.121)
FONT = os.path.join(PUBLIC, 'fonts')
# the picture of the handle, its middle at the handle's: wide enough for its shadow
GRIP = (0.19, 0.15)


def dial(px=1400):
    """The gauge's face: cream enamel, a scale of a hundred, the last tenth of it red."""
    im = Image.new('RGB', (px, px), '#fff4d6')
    d = ImageDraw.Draw(im)
    c = px / 2

    def at(p, r):
        a = math.radians(-120 + 2.4 * p - 90)
        return c + math.cos(a) * r * c, c + math.sin(a) * r * c

    def band(p0, p1, r0, r1, ink):
        n = max(2, round((p1 - p0) * 2))
        d.polygon([at(p0 + (p1 - p0) * i / n, r1) for i in range(n + 1)] + [at(p1 - (p1 - p0) * i / n, r0) for i in range(n + 1)], fill=ink)
    d.ellipse([c - 0.97 * c, c - 0.97 * c, c + 0.97 * c, c + 0.97 * c], outline='#cdbb93', width=px // 220)
    band(0, 90, 0.865, 0.89, '#2a1a12')
    band(90, 100.6, 0.80, 0.90, '#c8372c')
    band(70, 90, 0.80, 0.85, '#e0a92e')
    for p in range(0, 101):
        big, mid = p % 20 == 0, p % 10 == 0
        if p % 2:
            continue
        w = 0.62 if big else 0.42 if mid else 0.2
        band(p - w, p + w, 0.74 if big else 0.78 if mid else 0.82, 0.90, '#2a1a12')
    f = ImageFont.truetype(os.path.join(FONT, 'Righteous.ttf'), round(px * 0.082))
    for p in range(0, 101, 20):
        x, y = at(p, 0.58)
        d.text((x, y), str(p), font=f, fill='#2a1a12', anchor='mm')
    small = ImageFont.truetype(os.path.join(FONT, 'IBMPlexMono-SemiBold.ttf'), round(px * 0.036))
    d.text((c, c - 0.30 * c), 'PER CENT', font=small, fill='#8a4b2a', anchor='mm')
    path = os.path.join(WORK, 'dial.png')
    os.makedirs(WORK, exist_ok=True)
    im.save(path)
    return path


def stage(samples):
    empty(samples)
    # the panel faces -Y: what it mirrors is behind the camera
    room(2, (0.05, 0.03, 0.02), (0.95, 0.62, 0.36), (0.16, 0.11, 0.08), 0.75)
    lamp((-0.7, -1.15, 1.0), (0, 0, 0.05), 0.55, 26)
    lamp((0.95, -0.9, 0.1), (0.1, 0, -0.05), 0.3, 5, (1.0, 0.45, 0.28), 0.9)
    lamp((0.0, -1.6, -0.9), (0, 0, -0.1), 0.8, 5, (1.0, 0.8, 0.6))


def mats():
    return dict(
        teal=paint('b-teal', '#1d6560', rough=0.3, wear=0.8, bare='#6d5a49', grime=0.75, dust=0, vary=0.06, coat=0.5),
        chrome=paint('b-chrome', '#d8d3ca', rough=0.12, metal=1, dust=0, grime=0.8, vary=0.03),
        steel=paint('b-steel', '#bdb7ac', rough=0.32, metal=1, dust=0, grime=0.9, vary=0.05),
        brass=paint('b-brass', '#c99a47', rough=0.24, metal=1, dust=0, grime=0.8, vary=0.05),
        black=paint('b-black', '#0b0807', rough=0.6, dust=0, grime=0.5),
        amber=paint('b-amber', '#5a2f08', rough=0.12, dust=0, grime=0.3, vary=0.03, coat=1.0),
        cream=paint('b-cream', '#e9dcbb', rough=0.35, dust=0, grime=0.5, vary=0.03),
        yellow=paint('b-yellow', '#f2b81c', rough=0.3, wear=0.5, bare='#8d8579', dust=0, grime=0.6, vary=0.05, coat=0.5),
        ink=paint('b-ink', '#14100e', rough=0.36, wear=0.3, dust=0, grime=0.3, vary=0.05, coat=0.4),
        dial=paint('b-dial', '#ffffff', rough=0.5, picture=dial(), dust=0, grime=0.35, vary=0.02),
    )


def chevron(w, h, t):
    """An arrow that points down: its outline."""
    return [(-w / 2, h / 2), (0, -h / 2 + t * 0.0), (w / 2, h / 2), (w / 2, h / 2 - t), (0, -h / 2 - t), (-w / 2, h / 2 - t)]


def disc(P, at, r, mat, y, uv=False):
    """A flat round face, its picture laid across it."""
    import bmesh
    from kit import new_object
    bm = bmesh.new()
    n = 96
    vs = [bm.verts.new((math.cos(math.tau * i / n) * r, 0, math.sin(math.tau * i / n) * r)) for i in range(n)]
    f = bm.faces.new(vs)
    lay = bm.loops.layers.uv.new('UVMap')
    for loop in f.loops:
        co = loop.vert.co
        loop[lay].uv = (co.x / r / 2 + 0.5, co.z / r / 2 + 0.5)
    f.normal_update()
    if f.normal.y > 0:
        f.normal_flip()
    P.add(new_object('disc', bm, mat, 0), (at[0], y, at[1]))


def screw(P, M, x, z, r, turn):
    P.add(lathe('screw', [(0, 0.0), (r, 0.0), (r, 0.0012), (r * 0.86, 0.0034), (0, 0.0042)], M['steel'], 28), (x, 0, z), (math.pi / 2, 0, 0))
    P.add(box('cut', (r * 1.5, 0.0012, r * 0.24), M['black'], 0), (x, -0.0036, z), (0, turn, 0))


def panel():
    M = mats()
    P = Prop('panel')
    P.add(plate('sheet', rrect(W, H, 0.05, 14), 0.026, M['teal'], 0.007, seg=5))
    # a brass line runs round it
    P.add(tube('line', [(x, -0.0006, z) for x, z in rrect(W - 0.034, H - 0.034, 0.036, 10)], 0.0021, M['brass'], 8, closed=True))
    for i, (sx, sz) in enumerate(((-1, 1), (1, 1), (-1, -1), (1, -1))):
        screw(P, M, sx * (W / 2 - 0.036), sz * (H / 2 - 0.036), 0.0082, (0.5, -0.9, 1.3, 0.2)[i])
    # the gauge: a deep chrome ring, the face set back in it
    ring = [(R - 0.004, -0.001), (R - 0.002, 0.013), (R + 0.003, 0.0165), (R + 0.0085, 0.015), (R + 0.013, 0.008), (R + 0.0165, 0.004), (R + 0.0175, 0.0)]
    P.add(lathe('ring', ring, M['chrome'], 128, 60), (DIAL[0], 0, DIAL[1]), (math.pi / 2, 0, 0))
    disc(P, DIAL, R, M['dial'], -0.0009)
    # the counter's window lies in its lower half
    wx, wz, ww, wh = DIAL[0], DIAL[1] - 0.0635, 0.100, 0.037
    P.add(plate('dark', rrect(ww, wh, 0.004, 4), 0.001, M['black']), (wx, -0.0012, wz))
    frame = [(x, -0.0022, z) for x, z in rrect(ww + 0.003, wh + 0.003, 0.005, 5)]
    P.add(tube('frame', frame, 0.0021, M['chrome'], 8, closed=True), (wx, 0, wz))
    # the slot of the lever, in a chrome shield
    sx, sz = SLOT
    P.add(plate('shield', rrect(0.064, 0.200, 0.032, 14), 0.004, M['steel'], 0.0012, holes=(rrect(0.022, 0.158, 0.011, 8),), seg=3), (sx, -0.004, sz))
    P.add(plate('deep', rrect(0.026, 0.162, 0.012, 8), 0.001, M['black']), (sx, -0.0006, sz))
    for s in (-1, 1):
        screw(P, M, sx, sz + s * 0.0895, 0.0046, 0.7 * s)
    # three arrows of amber glass on either side, each in a chrome rim
    for s in (-1, 1):
        for i in range(3):
            x, z = sx + s * 0.088, sz + 0.040 - i * 0.040
            P.add(plate('glass', chevron(0.046, 0.017, 0.013), 0.004, M['amber'], 0.0012), (x, -0.003, z))
            P.add(tube('rim', [(px, -0.0014, pz) for px, pz in chevron(0.050, 0.0185, 0.0165)], 0.0015, M['chrome'], 6, closed=True), (x, 0, z + 0.0015))
    # and a brass plate for the words
    P.add(plate('sign', rrect(0.286, 0.032, 0.007, 5), 0.003, M['ink'], 0.001), (0, -0.003, -0.241))
    P.add(tube('edge', [(x, -0.0034, z) for x, z in rrect(0.280, 0.026, 0.005, 5)], 0.0008, M['brass'], 6, closed=True), (0, 0, -0.241))


def stripes(w, h, px=900):
    """Yellow and black, every stripe an arrow down."""
    k = 3
    im = Image.new('RGB', (px, round(px * h / w)), '#f2b81c')
    d = ImageDraw.Draw(im)
    W_, H_ = im.size
    step, drop = H_ * 0.56, H_ * 0.46
    for i in range(-2, 5):
        y = i * step - H_ * 0.10
        d.polygon([(0, y), (W_ / 2, y + drop), (W_, y), (W_, y + step / 2), (W_ / 2, y + drop + step / 2), (0, y + step / 2)], fill='#15110f')
    path = os.path.join(WORK, 'stripes.png')
    im.save(path)
    return path


def handle():
    """The grip: a fat bar with stripes that all point down, and the shadow it throws on the panel."""
    from kit import loft
    M = mats()
    P = Prop('handle')
    w, h = 0.112, 0.054
    paintwork = paint('b-stripes', '#ffffff', rough=0.3, picture=stripes(w, h), wear=0.6, bare='#8d8579', dust=0, grime=0.4, vary=0.04, coat=0.6)
    grip = loft('grip', [(-0.010, w - 0.010, h - 0.010, 0.013), (-0.014, w - 0.002, h - 0.002, 0.017), (-0.018, w, h, 0.018), (-0.030, w, h, 0.018), (-0.036, w - 0.003, h - 0.003, 0.017), (-0.040, w - 0.010, h - 0.010, 0.014), (-0.0415, w - 0.022, h - 0.022, 0.010)], paintwork, 10, smooth=50)
    lay = grip.data.uv_layers.get('UVMap') or grip.data.uv_layers.new(name='UVMap')
    for loop in grip.data.loops:
        co = grip.data.vertices[loop.vertex_index].co
        lay.data[loop.index].uv = (co.x / w + 0.5, co.z / h + 0.5)
    P.add(grip)
    P.add(loft('neck', [(-0.012, 0.018, 0.018, 0.006), (0.0, 0.018, 0.018, 0.006)], M['steel'], 4))
    bpy.ops.mesh.primitive_plane_add(size=2, location=(0, 0.0, 0), rotation=(math.pi / 2, 0, 0))
    bpy.context.object.is_shadow_catcher = True


def soften(name):
    """Lets the shadow run out before the picture does."""
    path = os.path.join(WORK, name + '.png')
    a = np.asarray(Image.open(path).convert('RGBA')).astype(np.float32)
    y, x = np.mgrid[0:a.shape[0], 0:a.shape[1]]
    near = np.minimum(np.minimum(x, a.shape[1] - 1 - x) / a.shape[1], np.minimum(y, a.shape[0] - 1 - y) / a.shape[0])
    a[..., 3] *= np.clip(near / 0.16, 0, 1) ** 1.5
    Image.fromarray(a.round().astype(np.uint8)).save(path)


def main(args):
    quick = 'look' in args
    want = [a for a in args if a != 'look'] or ['panel', 'handle']
    for name in want:
        t = time.time()
        stage(24 if quick else 160)
        if name == 'panel':
            panel()
            w, h = W + EDGE * 2, H + EDGE * 2
            camera((0, -1, 0), (0, 0, 0), w, h, 440 if quick else 880, 2.6)
        else:
            handle()
            camera((0, -1, 0), (0, 0, 0), *GRIP, 190 if quick else 380, 2.6)
        shoot(f'breaker-{name}')
        if name == 'handle':
            soften(f'breaker-{name}')
        print(f'TABLE {name} seen in {time.time() - t:.0f} s', flush=True)
        if not quick:
            save(f'breaker-{name}', f'art/breaker-{name}.webp', 84, 1.1)


if __name__ == '__main__':
    main(sys.argv[1:])
