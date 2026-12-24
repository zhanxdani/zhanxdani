"""
Turns what bake.py left in .work/ into the files the site loads, in public/hall/:

    hall.glb                       the meshes, quantized and packed with meshopt
    props.ktx2, kitchen.ktx2       the colour of the two sets of furniture
    props-orm.ktx2, kitchen-orm.ktx2     their occlusion, roughness and metal
    floor.ktx2, floor-orm.ktx2     the same for the floor, four tiles by four
    lamps-*.ktx2, lamps-room.webp  light from the ceiling lamps, in colour
    own-*.webp, core-*.webp, sky-*.webp    light from the lab's own lamps, from the oven's core and from the sky, in grey
    probe-*-lamps.webp, probe-*-sky.webp   what polished things mirror, near the lab and in the kitchen
    poster.webp                    the print over the bench, with its title

and scene/hall/baked.json, which says how to read them. Run it with the same Python as the bake:

    pip install pyoidn pillow;  KTX=/path/to/ktx GLTF="npx @gltf-transform/cli" python pack.py [glb|light|color|probe|poster|front ...]

`light:kitchen`, `color:floor`, `probe:lab` or `front:mask` do only that part. `front` is the outside of the diner, and
`small` the products' pictures in the size the menu stand shows them in, public/art/small/: both are not done unless asked
for. `small` wants to be run again whenever one of those pictures in public/art/ is replaced.
"""
import json
import os
import re
import shlex
import subprocess
import sys
import time
import numpy as np
from PIL import Image, ImageOps

HERE = os.path.dirname(os.path.abspath(__file__))
WORK = os.path.join(HERE, '.work')
OUT = os.path.join(HERE, '..', '..', 'public', 'hall')
NOTES = os.path.join(HERE, '..', '..', 'src', 'scene', 'hall', 'baked.json')
KTX = os.environ.get('KTX', 'ktx')
GLTF = shlex.split(os.environ.get('GLTF', 'npx @gltf-transform/cli'))
GREY = np.array([0.35, 0.5, 0.15], np.float32)
# how many of the corners may stay at the least, and how far the rest may move, as a share of the size of its mesh
KEEP, SLIP = 0.4, 0.0004
# in how many bits a corner is written down: 13 over the eight metres of the hall are a millimetre, and what is
# read off a picture is at most a quarter of a pixel out
BITS = {'hall': (13, 13), 'front': (13, 12)}
# which pictures of light there are of what
LIGHTS = {'room': ('lamps', 'own', 'sky'), 'props': ('lamps', 'own', 'sky'), 'kitchen': ('lamps', 'core', 'sky')}


def load(name):
    """Top row first, as pictures are kept."""
    a = np.load(os.path.join(WORK, f'{name}.npy')).astype(np.float32)[::-1]
    return a.copy()


def half(a):
    h, w = a.shape[:2]
    return a.reshape(h // 2, 2, w // 2, 2, -1).mean((1, 3))


def fill(rgb, on):
    """Spreads the colours at the edges of the islands into the gaps between them, near ones first."""
    if on.all():
        return rgb
    w = on.astype(np.float32)[..., None]
    if min(rgb.shape[:2]) <= 1:
        return rgb
    small_w = half(w)
    small = half(rgb * w) / np.maximum(small_w, 1e-6)
    small = fill(small, small_w[..., 0] > 0)
    up = small.repeat(2, 0).repeat(2, 1)
    # soften the steps of the enlargement
    up = (up + np.roll(up, 1, 0) + np.roll(up, 1, 1) + np.roll(up, (1, 1), (0, 1))) / 4
    return np.where(on[..., None], rgb, up)


def grow(rgb, on, n=3):
    """The first few pixels beyond an island take their nearest neighbours' colour exactly."""
    rgb, on = rgb.copy(), on.copy()
    for _ in range(n):
        acc, cnt = np.zeros_like(rgb), np.zeros(on.shape, np.float32)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (1, -1), (-1, 1), (-1, -1)):
            k = 1.0 if dy == 0 or dx == 0 else 0.5
            s = np.roll(on, (dy, dx), (0, 1))
            acc += np.roll(rgb, (dy, dx), (0, 1)) * (s * k)[..., None]
            cnt += s * k
        new = ~on & (cnt > 0)
        rgb[new] = acc[new] / cnt[new][:, None]
        on |= new
    return rgb, on


def shut(openness, lights):
    """
    Where one thing covers another: the wall behind a flange, the plank under a pot. No light gets there (but for the
    grain of the bake) and nobody can look there, but packed pictures are made of squares of four by four, and if one
    lies half under an edge, its black comes out on the other side. Such places are left out, and get what their
    neighbours have. Lines a pixel wide stay: they are what makes a corner look like one.
    """
    dark = openness < 0.03
    for a in lights:
        a = a[..., :3].max(-1)
        dark &= (a if a.shape == dark.shape else a.repeat(2, 0).repeat(2, 1)) < 0.04
    whole = dark & np.roll(dark, -1, 0) & np.roll(dark, -1, 1) & np.roll(dark, (-1, -1), (0, 1))
    off = whole | np.roll(whole, 1, 0) | np.roll(whole, 1, 1) | np.roll(whole, (1, 1), (0, 1))
    # the edge itself lies half under, too: whoever comes to fill the place would take the darkness from there
    for _ in range(2):
        off |= (np.roll(off, 1, 0) | np.roll(off, -1, 0) | np.roll(off, 1, 1) | np.roll(off, -1, 1)) & (openness < 0.6)
    return off


def seen(a, group):
    """Where a picture of the hall has something to show: on the islands, and not where they are covered. Only what stands in the room is known that well."""
    on = a[..., 3] > 0
    if group in ('props', 'kitchen'):
        off = shut(load(f'orm-{group}')[..., 0], [load(f'{kind}-{group}') for kind in LIGHTS[group]])
        on &= ~(smaller(off) if off.shape[0] > on.shape[0] else off)
    return on


def smaller(mask):
    return half(mask[..., None].astype(np.float32))[..., 0] > 0.9


def srgb(x):
    x = np.clip(x, 0, 1)
    return np.where(x <= 0.0031308, x * 12.92, 1.055 * np.power(np.maximum(x, 1e-8), 1 / 2.4) - 0.055)


def byte(x, dither=0.0):
    """To eight bits; a grain finer than one step keeps slow gradients from showing as contour lines."""
    if dither:
        x = x + (np.random.default_rng(1).random(x.shape[:2])[..., None] - 0.5) * dither / 255
    return (np.clip(x, 0, 1) * 255 + 0.5).astype(np.uint8)


def ktx(img, name, colour, q):
    """ETC1S: small to send, and it stays packed on the graphics card. A fourth channel is packed by itself: it may hold something else."""
    png = os.path.join(WORK, f'{name}.png')
    Image.fromarray(img).save(png, compress_level=1)
    out = os.path.join(OUT, f'{name}.ktx2')
    env = {**os.environ, 'LD_LIBRARY_PATH': os.path.join(os.path.dirname(KTX), '..', 'lib')}
    kind = 'R8G8B8A8' if img.shape[2] == 4 else 'R8G8B8'
    subprocess.run([KTX, 'create', '--format', f'{kind}_SRGB' if colour else f'{kind}_UNORM', '--assign-tf', 'srgb' if colour else 'linear', '--assign-primaries', 'bt709',
                    '--generate-mipmap', '--encode', 'basis-lz', '--clevel', '3', '--qlevel', str(q), png, out], check=True, env=env)
    os.remove(png)
    say(out)


def webp(img, name, q):
    out = os.path.join(OUT, f'{name}.webp')
    Image.fromarray(img).save(out, quality=q, method=6)
    say(out)


def say(path):
    print(f'PACK {os.path.basename(path)} {os.path.getsize(path) / 1024:.0f} KB')


def calm(rgb, on):
    """Takes the grain out of baked light."""
    import pyoidn
    base = fill(rgb, on)
    out = pyoidn.denoise(np.ascontiguousarray(base), filter_type='RTLightmap')
    return np.maximum(out, 0)


def light(notes, groups=None):
    for group in groups or LIGHTS:
        for kind in LIGHTS[group]:
            t = time.time()
            a = load(f'{kind}-{"shell" if group == "room" else group}')
            on = seen(a, group)
            c = np.minimum(a[..., :3], 40)
            c = calm(c, on)
            c = fill(*grow(c, on))
            lum = (c @ GREY)
            top = float(np.percentile(lum[on], 99.7 if group == 'room' else 99.4)) * 1.15
            # the inside of a lamp's shade is dozens of times brighter than all the rest, and may burn out
            top = min(top, 1.5)
            notes[f'{kind}-{group}'] = round(top, 4)
            notes[f'{kind}-{group}-mean'] = round(float(lum[on].mean()), 4)
            if kind == 'lamps':
                img = srgb(c / top)
                if group == 'room':
                    webp(byte(img, 1.0), 'lamps-room', 85)
                else:
                    ktx(byte(img), f'lamps-{group}', True, 90)
            else:
                g = np.sqrt(np.clip(lum / top, 0, 1))[..., None]
                if g.shape[0] > 1024:
                    g = half(g)
                webp(byte(g, 1.0)[..., 0], f'{kind}-{group}', 80)
            print(f'PACK   {kind} {group}: up to {top:.2f}, {time.time() - t:.1f}s')
    # the hue of the lamps that have a grey picture
    for kind, names in (('own', ('shell', 'props')), ('core', ('kitchen',))):
        hue = 0
        for name in names:
            a = load(f'{kind}-{name}')
            hue = hue + a[a[..., 3] > 0][:, :3].sum(0)
        notes[f'{kind}-hue'] = [round(float(x), 4) for x in hue / (hue @ GREY)]


def color(notes, groups=None):
    for group in groups or ('props', 'kitchen', 'floor'):
        a = load(f'color-{group}')
        on = seen(a, group)
        # the kitchen is looked at from closer by, and has bricks and a name in it: at 55 their edges fall into steps
        ktx(byte(srgb(fill(*grow(a[..., :3], on)))), group, True, 140 if group == 'kitchen' else 55)
        a = load(f'orm-{group}')
        on = seen(a, group)
        # occlusion was found by chance too: its grain would show in every reflection, and weigh as much as all the rest
        a[..., 0] = calm(np.repeat(a[..., :1], 3, 2), on)[..., 0]
        a = fill(*grow(a[..., :3], on))
        # how polished a thing is changes less from place to place than its colour
        ktx(byte(half(a) if a.shape[0] > 1024 else a), f'{group}-orm', False, 40)


def probe(notes, places=None):
    import pyoidn
    for where in places or ('lab', 'kitchen'):
        for kind in ('lamps', 'sky'):
            a = np.ascontiguousarray(np.load(os.path.join(WORK, f'probe-{where}-{kind}.npy')).astype(np.float32)[::-1])
            a = pyoidn.denoise(a, hdr=True)
            # Blender's picture has the back wall in its middle, three.js looks for it a quarter to the left
            a = np.roll(a, -a.shape[1] // 4, 1)
            top = 6.0 if kind == 'lamps' else 1.6
            notes[f'probe-{kind}'] = top
            # what falls on a wall from this picture, on average: reflections are dimmed where less light than that arrives
            w = np.cos((np.arange(a.shape[0]) + 0.5) / a.shape[0] * np.pi - np.pi / 2)[:, None]
            notes[f'probe-{where}-{kind}-mean'] = round(float(((a @ GREY) * w).sum() / (w.sum() * a.shape[1])), 4)
            webp(byte(srgb(a / top)), f'probe-{where}-{kind}', 78)


def poster(notes):
    """The framed print: the painted rain, with its title set in the empty band above."""
    from PIL import ImageDraw, ImageFont
    public = os.path.join(HERE, '..', '..', 'public')
    img = Image.open(os.path.join(public, 'art', 'rain.webp')).convert('RGB')
    d = ImageDraw.Draw(img)
    metre = img.height / 0.955
    for words, font, size, up, ink in (('SHOW ME RAIN', 'Righteous', 0.082, 0.40, '#d9453a'), ('ETL that survives bad weather APIs', 'VT323', 0.044, 0.325, '#4a3a2a')):
        f = ImageFont.truetype(os.path.join(public, 'fonts', f'{font}.ttf'), round(size * metre))
        d.text((img.width / 2, img.height / 2 - up * metre), words, fill=ink, font=f, anchor='mm')
    webp(np.asarray(img), 'poster', 78)


def glb(notes, name='hall'):
    a, b, out = os.path.join(WORK, f'{name}.glb'), os.path.join(WORK, f'{name}-welded.glb'), os.path.join(OUT, f'{name}.glb')
    subprocess.run([*GLTF, 'weld', a, b], check=True, stdout=subprocess.DEVNULL)
    # corners that nobody would miss go: none of the rest may move by more than SLIP of its mesh's size, some 2 mm
    subprocess.run([*GLTF, 'simplify', b, b, '--ratio', str(KEEP), '--error', str(SLIP)], check=True, stdout=subprocess.DEVNULL)
    place, picture = map(str, BITS[name])
    subprocess.run([*GLTF, 'meshopt', b, out, '--level', 'high', '--quantize-position', place, '--quantize-texcoord', picture, '--quantize-normal', '8', '--quantize-generic', '10'], check=True, stdout=subprocess.DEVNULL)
    print(f'PACK {os.path.getsize(a) / 1024:.0f} KB of meshes became:')
    say(out)


def front(notes, only=None):
    """
    The outside, from what outside.py left: it goes to a folder of its own, public/front/, with notes of its own.

        front.glb     the meshes, with the places where the site hangs its lettering
        light.ktx2    the light of the lamps in colour, and in the fourth channel how much of the sky is seen
        mask.ktx2     how open each corner is, in grey, and in the fourth channel how near an edge
        ground.webp   the lamps' light on the lot, from above
    """
    global OUT
    hall, OUT = OUT, os.path.join(HERE, '..', '..', 'public', 'front')
    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(HERE, '..', '..', 'src', 'scene', 'front', 'baked.json')
    mine = json.load(open(path)) if os.path.exists(path) else {}
    mine.update(json.load(open(os.path.join(WORK, 'front.json'))))
    todo = only or ('glb', 'light', 'mask', 'ground')
    if 'glb' in todo:
        glb(notes, 'front')
    if 'light' in todo:
        lamps, sky = load('front-lamps'), load('front-sky')
        on = (lamps[..., 3] > 0) & ~smaller(shut(load('front-mask')[..., 0], (lamps, sky)))
        c = fill(*grow(calm(np.minimum(lamps[..., :3], 30), on), on))
        v = fill(*grow(calm(sky[..., :3], on), on)) @ GREY
        top = float(np.percentile((c @ GREY)[on], 99.0)) * 1.1
        mine['lamps'], mine['sky'] = round(top, 4), 1.0
        ktx(byte(np.dstack([srgb(c / top), np.sqrt(np.clip(v, 0, 1))])), 'light', True, 80)
        print(f'PACK   lamps up to {top:.2f}, sky {v[on].mean():.2f} on average')
    if 'mask' in todo:
        a = load('front-mask')
        on = (a[..., 3] > 0) & ~shut(a[..., 0], (load('front-lamps'), load('front-sky')))
        a = fill(*grow(calm(a[..., :3], on), on))
        # it was painted twice as fine as it is sent: nobody can tell the two apart, and it is a quarter of the size
        a = a.reshape(a.shape[0] // 2, 2, a.shape[1] // 2, 2, -1).mean((1, 3))
        ktx(byte(np.dstack([a[..., :1]] * 3 + [a[..., 1:2]])), 'mask', False, 60)
    if 'ground' in todo:
        a = load('front-ground')
        c = calm(a[..., :3], a[..., 3] > 0)
        # at night the eye opens: a few steps from the lamps the lot looks lighter than it is
        c = c * (2.6 * np.maximum(c @ GREY, 1e-4) ** -0.16)[..., None]
        top = float((c @ GREY).max())
        mine['ground'] = round(top, 4)
        webp(byte(srgb(c / top), 1.0), 'ground', 90)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w') as f:
        json.dump(mine, f, indent=1)
        f.write('\n')
    OUT = hall


def small(notes):
    art = os.path.join(HERE, '..', '..', 'public', 'art')
    os.makedirs(os.path.join(art, 'small'), exist_ok=True)
    with open(os.path.join(HERE, '..', '..', 'src', 'content.ts')) as f:
        # (with the one for a product that has none of its own)
        posters = re.findall(r"\b(?:art:|DEFAULT_ART =) '/art/([\w-]+)\.webp'", f.read())
    # as large as they are drawn in src/scene/front/kiosk.ts
    for name, size in [(n, (448, 336)) for n in posters] + [(n[:-5], (256, 256)) for n in sorted(os.listdir(art)) if n.startswith('pizza-')]:
        out = os.path.join(art, 'small', f'{name}.webp')
        ImageOps.fit(Image.open(os.path.join(art, f'{name}.webp')).convert('RGB'), size, Image.LANCZOS).save(out, quality=82, method=6)
        say(out)


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    os.makedirs(os.path.dirname(NOTES), exist_ok=True)
    notes = json.load(open(NOTES)) if os.path.exists(NOTES) else {}
    for step in sys.argv[1:] or ('glb', 'color', 'light', 'probe', 'poster'):
        step, *only = step.split(':')
        globals()[step](notes, *([only] if only else []))
    # what an earlier model left behind says nothing about this one
    notes = {k: v for k, v in notes.items() if k not in ('probe-lamps-mean', 'probe-sky-mean')}
    json.dump(notes, open(NOTES, 'w'), indent=2, sort_keys=True)
    open(NOTES, 'a').write('\n')
