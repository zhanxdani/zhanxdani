"""
The poster of a product, photographed in its own little world: a low camera, a sun of its own and a sky of rays, then drawn
round with ink and gone over with a brush, so that it hangs beside the painted ones.

    PYTHON -W ignore poster.py <name> [width] [samples]     writes public/art/<name>.webp
    PYTHON -W ignore poster.py <name> 480 8 look            a quick one, .work/poster-<name>.png

Afterwards the small copies: scripts/hall/pack.py small.
"""
import importlib
import math
import os
import sys
import time
import bpy
import numpy as np
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
WORK, ART = os.path.join(HERE, '.work'), os.path.join(HERE, '..', '..', 'public', 'art')
sys.path[:0] = [HERE, os.path.join(HERE, '..')]
import little  # noqa: E402
from brush import LUM, clouds, soft, step, strokes  # noqa: E402

# Where one stands and looks, how wide (degrees, upright), where the sun comes from and how it colours; `pose` moves what can
# move, `less` leaves out what has one of these names, moves with one of them or stands on one of these spots, `haze` is what
# lies in the air: a colour, from how far on, and how thick. The function paints the sky behind it all: `x` and `y` go
# out from the middle, 1 is the height of the picture.
SHOTS = {}


def shot(name, **more):
    def keep(sky):
        SHOTS[name] = {'less': (), 'pose': lambda w: {}, 'fill': ((0.60, 0.74, 1.0), 0.7), 'sun': ((-0.8, -0.42, 0.62), (1.0, 0.76, 0.5), 4.6), 'haze': None, 'beams': None, 'warm': 1.0, **more, 'sky': sky}
        return sky
    return keep


def hexa(h):
    """A colour as it stands on the screen."""
    return np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])


def rays(x, y, at, n, a, b, edge=0.10, turn=0.0):
    """Two colours in turns, in beams from the point `at`."""
    v = np.cos((np.arctan2(y - at[1], x - at[0]) + turn) * n)
    return a + (b - a) * step(-edge, edge, v)[..., None]


def over(out, hue, much):
    return out + (hue - out) * np.asarray(much)[..., None]


def lifting(w):
    """The crane holds a storey over the house."""
    from kyrgyzreos import ALATOO, BASE, BUILT, FLOOR, H, MAST, OUT, TOP
    z = FLOOR + BASE + H * BUILT + 0.082
    trolley = (MAST[0] - OUT, MAST[1])
    return {'jib': ((*MAST, TOP), 0), 'rope': ((*trolley, TOP - 0.006), 0), 'hook': ((*trolley, z + H + 0.083), 0), 'floor0': ((*ALATOO, z), 0.0)}


@shot('kyrgyzreos', eye=(-0.23, -1.02, 0.155), aim=(0.075, 0.12, 0.415), wide=45, less=('title', 'label', 'name', 'said', (-0.470, -0.330)), pose=lifting)
def halves(x, y):
    """The sun over the town, and the plan that it is built after."""
    sun = (-0.56, 0.12)
    day = rays(x, y, sun, 9, hexa('#f5bd45'), hexa('#fbe2a0'))
    day = over(day, hexa('#fff2cc'), step(0.165, 0.155, np.hypot(x - sun[0], y - sun[1])))
    plan = np.broadcast_to(hexa('#1b4a94'), day.shape)

    def line(d, wide=0.0016):
        return step(wide * 1.7, wide * 0.6, np.abs(d))
    grid = np.maximum(line((x + 0.02) % 0.0833 - 0.0417, 0.0009), line(y % 0.0833 - 0.0417, 0.0009)) * 0.28
    far, turn = np.hypot(x - 0.47, y - 0.30), np.arctan2(y - 0.30, x - 0.47)
    drawn = np.maximum.reduce([grid, line(far - 0.135) * 0.75, line(far - 0.152, 0.0011) * 0.5, line(far - 0.035) * 0.6,
                               line((x - 0.47), 0.0011) * (far < 0.19) * 0.6, line((y - 0.30), 0.0011) * (far < 0.19) * 0.6,
                               line(((turn * 180 / np.pi) % 15) - 7.5, 0.5) * (np.abs(far - 0.1435) < 0.0085) * 0.6])
    plan = over(plan, hexa('#dcebff'), drawn)
    # the paper of the day is torn, and shows white where it is
    torn = x + 0.16 * y - 0.10 + 0.016 * np.sin(y * 19) + 0.010 * np.sin(y * 47 + 1) + 0.005 * np.sin(y * 131)
    return over(over(day, hexa('#fffaf0'), step(-0.012, -0.010, torn)), plan, step(0.0, 0.002, torn))


@shot('the-path', eye=(0.16, -1.45, 0.33), aim=(0.022, 0.20, 0.372), wide=35.5, less=('sun', 'moon', 'wire', 'hour', 'crescent0', 'crescent4', (-0.021, -0.490)), sun=((-0.62, -0.55, 0.50), (1.0, 0.72, 0.46), 4.4),
      fill=((0.72, 0.72, 1.0), 0.72), haze=('#ffd9a0', 1.55, 0.55), pose=lambda w: {'cub': ((-0.195, -0.420, 0.118), 0.42)})
def dawn(x, y):
    """The sun comes up behind the arch."""
    sun = (0.06, 0.13)
    out = rays(x, y, sun, 11, hexa('#f29a5b'), hexa('#fbd18a'))
    far = np.hypot(x - sun[0], y - sun[1])
    return over(over(out, hexa('#ffe9b8'), 0.85 * step(0.62, 0.16, far)), hexa('#fff6dc'), step(0.215, 0.205, far))


@shot('pult', eye=(0.03, -1.12, 0.36), aim=(0.075, 0.24, 0.40), wide=42.5, pose=lambda w: {f'blade{i}': ((-0.225, -0.340, 0.226), 0) for i in (0, 1)}, sun=((-0.55, -0.70, 0.75), (1.0, 0.86, 0.68), 3.6), fill=((0.36, 0.78, 0.92), 0.85),
      haze=('#1f7f8c', 1.15, 0.55), beams=((-0.30, 0.95), 0.34), warm=0.6)
def deep(x, y):
    """Light from far above."""
    return over(np.broadcast_to(hexa('#0d4a5c'), (*x.shape, 3)), hexa('#2f9fa6'), step(-0.35, 0.62, y - 0.25 * np.abs(x + 0.3)))


def photograph(name, width, samples):
    """What the camera sees: light and colour, which way things face, and how far they are; each with what is there at all."""
    c = SHOTS[name]
    w = importlib.import_module(name.replace('-', '_')).build()
    stand = {**w.stand, **c['pose'](w)}
    for o in w.parts:
        if o['move'] in stand:
            (to, turn), home = stand[o['move']], w.pivots[o['move']]
            o.data.transform(Matrix.Translation(to) @ Matrix.Rotation(turn - home[3], 4, 'Z') @ Matrix.Translation(-Vector(home[:3])))
        spots = [v for v in c['less'] if not isinstance(v, str)]
        if {o.name.split('.')[0], o['move']} & {v for v in c['less'] if isinstance(v, str)} or any(math.dist(o['foot'][:2], v) < 0.01 for v in spots):
            o.hide_render = True
    little.sky(False, w.lamps, w.moon)
    little.dark(False)
    s = bpy.context.scene
    (hue, much), (to, light, power) = c['fill'], c['sun']
    bg = s.world.node_tree.nodes['Background']
    bg.inputs[0].default_value, bg.inputs[1].default_value = (*hue, 1), much
    # (a world may have a sun of its own in it, a thing on a wire)
    sun = next(o for o in s.collection.objects if o.type == 'LIGHT' and o.data.type == 'SUN')
    sun.data.color, sun.data.energy, sun.rotation_euler = light, power, Vector(to).to_track_quat('Z', 'Y').to_euler()
    s.render.engine = 'CYCLES'
    s.cycles.device, s.cycles.samples, s.cycles.use_denoising = 'CPU', samples, True
    s.cycles.max_bounces = s.cycles.diffuse_bounces = 4
    s.render.film_transparent = True
    s.render.resolution_x, s.render.resolution_y = width, width * 3 // 4
    s.view_settings.view_transform, s.view_settings.look = 'AgX', 'AgX - Medium High Contrast'
    s.render.image_settings.file_format, s.render.image_settings.color_mode, s.render.image_settings.color_depth = 'PNG', 'RGBA', '16'
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    cam.data.sensor_fit, cam.data.angle, cam.data.clip_start = 'VERTICAL', math.radians(c['wide']), 0.01
    cam.location = c['eye']
    cam.rotation_euler = (Vector(c['eye']) - Vector(c['aim'])).to_track_quat('Z', 'Y').to_euler()
    s.collection.objects.link(cam)
    s.camera = cam
    out = {'light': render(s, name + '-light')}
    # the same again as bare numbers, without light
    s.view_settings.view_transform, s.view_settings.look = 'Raw', 'None'
    s.cycles.samples, s.cycles.use_denoising = 4, False
    s.render.image_settings.file_format, s.render.image_settings.color_depth = 'OPEN_EXR', '32'
    for kind in ('facing', 'far'):
        m = bpy.data.materials.new(kind)
        m.use_nodes = True
        t = m.node_tree
        t.nodes.clear()
        end, e = t.nodes.new('ShaderNodeOutputMaterial'), t.nodes.new('ShaderNodeEmission')
        t.links.new(e.outputs[0], end.inputs[0])
        if kind == 'facing':
            f = t.nodes.new('ShaderNodeVectorMath')
            f.operation = 'MULTIPLY_ADD'
            f.inputs[1].default_value = f.inputs[2].default_value = (0.5, 0.5, 0.5)
            t.links.new(t.nodes.new('ShaderNodeNewGeometry').outputs['Normal'], f.inputs[0])
            t.links.new(f.outputs[0], e.inputs[0])
        else:
            t.links.new(t.nodes.new('ShaderNodeCameraData').outputs['View Distance'], e.inputs[0])
        s.view_layers[0].material_override = m
        out[kind] = render(s, f'{name}-{kind}')
    return out


def render(s, name):
    """One picture, as an array with its top row first."""
    path = os.path.join(WORK, 'poster-' + name + ('.png' if s.render.image_settings.file_format == 'PNG' else '.exr'))
    s.render.filepath = path
    bpy.ops.render.render(write_still=True)
    img = bpy.data.images.load(path, check_existing=False)
    img.colorspace_settings.name = 'Non-Color'
    wide, high = img.size
    px = np.empty(wide * high * 4, np.float32)
    img.pixels.foreach_get(px)
    bpy.data.images.remove(img)
    os.remove(path)
    return px.reshape(high, wide, 4)[::-1].astype(np.float64)


def ink(facing, far, k):
    """Lines where a thing ends before another, and thinner ones where it has an edge."""
    def jump(a):
        return np.abs(np.roll(a, 1, 0) - np.roll(a, -1, 0)) + np.abs(np.roll(a, 1, 1) - np.roll(a, -1, 1))
    there = far[..., 3]
    d = np.where(there > 0.5, far[..., 0] / np.maximum(there, 1e-3), 9)
    outline = step(0.05, 0.16, jump(d) / np.minimum(d, 4))
    edge = step(0.35, 0.9, np.stack([jump(facing[..., i]) for i in range(3)], -1).max(-1)) * 0.55
    line = np.maximum(outline, edge)
    line[[0, -1]] = 0
    line[:, [0, -1]] = 0
    return np.clip(soft(line, 0.8 * k) * 1.5, 0, 1) if k > 1 else line * 0.6


def paint(name, seen):
    c = SHOTS[name]
    a = seen['light'][..., 3:]
    h, w = a.shape[:2]
    k = w / 1024
    y, x = np.mgrid[0:h, 0:w]
    x, y = (x - w / 2) / h, (h / 2 - y) / h
    rng = np.random.default_rng(3)
    sky = c['sky'](x, y)
    line = ink(seen['facing'], seen['far'], k)[..., None]
    rgb = seen['light'][..., :3]
    if c['haze']:
        hue, start, thick = c['haze']
        d = seen['far'][..., 0] / np.maximum(seen['far'][..., 3], 1e-3)
        thin = np.exp(-np.maximum(d - start, 0) * thick)
        rgb, line = over(rgb, hexa(hue), 1 - thin), line * (0.35 + 0.65 * thin[..., None])
    # (the picture comes with its colours as they are on the screen, not multiplied by what is there)
    out = sky * (1 - a) + rgb * a
    if c['beams']:
        at, much = c['beams']
        v = np.arctan2(x - at[0], at[1] - y)
        beam = np.clip(0.5 * np.sin(v * 21 + 0.6) + 0.35 * np.sin(v * 47 + 2) + 0.25, 0, 1) * step(-0.55, 0.45, y) * step(1.1, 0.2, np.abs(v))
        out = 1 - (1 - out) * (1 - hexa('#bff3ea') * (much * beam)[..., None])
    out = 0.75 * strokes(out, max(2, round(3 * k))) + 0.25 * out
    lum = out @ LUM
    out = out * np.clip(1 + 0.8 * (lum - soft(lum, 14 * k)), 0.7, 1.3)[..., None]
    grey = (out @ LUM)[..., None]
    out = np.clip(grey + (out - grey) * 1.18, 0, 1)
    # the paper is warm, and the colour lies on it unevenly
    out = out * (np.array([1, 1, 1]) * (1 - c['warm']) + np.array([1.03, 0.97, 0.86]) * c['warm'])
    out = out * (1 + 0.05 * clouds(rng, (h, w), 14 * k) + 0.05 * clouds(rng, (h, w), 2.2 * k) + 0.025 * rng.normal(0, 1, (h, w)))[..., None]
    out = out * (1 - 0.62 * line * (1 - np.array([0.20, 0.10, 0.10])))
    return np.clip(out, 0, 1)


def main():
    from PIL import Image, ImageFilter
    a = sys.argv[1:]
    name, look = a[0], 'look' in a
    size = [int(v) for v in a[1:] if v.isdigit()]
    width, samples = size[0] if size else 1536, size[1] if len(size) > 1 else 96
    os.makedirs(WORK, exist_ok=True)
    t = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    out = paint(name, photograph(name, width, samples))
    img = Image.fromarray((out * 255 + 0.5).astype(np.uint8))
    path = os.path.join(WORK, f'poster-{name}.png')
    if not look:
        img, path = img.resize((1024, 768), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.1, 60, 2)), os.path.join(ART, f'{name}.webp')
    img.save(path, **({} if look else {'quality': 84, 'method': 6}))
    print(f'POSTER {path} after {time.time() - t:.0f} s', flush=True)


if __name__ == '__main__':
    main()
