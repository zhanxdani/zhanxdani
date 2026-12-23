"""
Turns what bake.py left in .work/ into the files the site loads, in public/hall/:

    hall.glb                       the meshes, quantized and packed with meshopt
    props.ktx2, props-orm.ktx2     the furniture's colour; occlusion, roughness and metal
    floor.ktx2, floor-orm.ktx2     the same for the floor, four tiles by four
    lamps-props.ktx2, lamps-room.webp    light from the ceiling lamps, in colour
    own-*.webp, sky-*.webp         light from the corner's own lamps, and from the sky, in grey
    probe-lamps.webp, probe-sky.webp     what polished things mirror
    poster.webp                    the print over the bench, with its title

and scene/hall/baked.json, which says how to read them. Run it with the same Python as the bake:

    pip install pyoidn pillow;  KTX=/path/to/ktx GLTF="npx @gltf-transform/cli" python pack.py [glb|light|color|probe|poster ...]
"""
import json
import os
import shlex
import subprocess
import sys
import time
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
WORK = os.path.join(HERE, '.work')
OUT = os.path.join(HERE, '..', '..', 'public', 'hall')
NOTES = os.path.join(HERE, '..', '..', 'src', 'scene', 'hall', 'baked.json')
KTX = os.environ.get('KTX', 'ktx')
GLTF = shlex.split(os.environ.get('GLTF', 'npx @gltf-transform/cli'))
GREY = np.array([0.35, 0.5, 0.15], np.float32)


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


def srgb(x):
    x = np.clip(x, 0, 1)
    return np.where(x <= 0.0031308, x * 12.92, 1.055 * np.power(np.maximum(x, 1e-8), 1 / 2.4) - 0.055)


def byte(x, dither=0.0):
    """To eight bits; a grain finer than one step keeps slow gradients from showing as contour lines."""
    if dither:
        x = x + (np.random.default_rng(1).random(x.shape[:2])[..., None] - 0.5) * dither / 255
    return (np.clip(x, 0, 1) * 255 + 0.5).astype(np.uint8)


def ktx(img, name, colour, q=110):
    """ETC1S: small to send, and it stays packed on the graphics card."""
    png = os.path.join(WORK, f'{name}.png')
    Image.fromarray(img).save(png, compress_level=1)
    out = os.path.join(OUT, f'{name}.ktx2')
    env = {**os.environ, 'LD_LIBRARY_PATH': os.path.join(os.path.dirname(KTX), '..', 'lib')}
    subprocess.run([KTX, 'create', '--format', 'R8G8B8_SRGB' if colour else 'R8G8B8_UNORM', '--assign-tf', 'srgb' if colour else 'linear', '--assign-primaries', 'bt709',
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


def light(notes):
    for group in ('room', 'props'):
        for kind in ('lamps', 'own', 'sky'):
            t = time.time()
            a = load(f'{kind}-{"shell" if group == "room" else group}')
            on = a[..., 3] > 0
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
                if group == 'props':
                    ktx(byte(img), 'lamps-props', True, 128)
                else:
                    webp(byte(img, 1.0), 'lamps-room', 92)
            else:
                g = np.sqrt(np.clip(lum / top, 0, 1))[..., None]
                if g.shape[0] > 1024:
                    g = half(g)
                webp(byte(g, 1.0)[..., 0], f'{kind}-{group}', 90)
            print(f'PACK   {kind} {group}: up to {top:.2f}, {time.time() - t:.1f}s')
    # the hue of the corner's own lamps, for the grey picture of them
    a = load('own-shell')
    b = load('own-props')
    hue = a[a[..., 3] > 0][:, :3].sum(0) + b[b[..., 3] > 0][:, :3].sum(0)
    notes['own-hue'] = [round(float(x), 4) for x in hue / (hue @ GREY)]


def color(notes):
    for group in ('props', 'floor'):
        a = load(f'color-{group}')
        on = a[..., 3] > 0
        ktx(byte(srgb(fill(*grow(a[..., :3], on)))), group, True)
        a = load(f'orm-{group}')
        on = a[..., 3] > 0
        # occlusion was found by chance too: its grain would show in every reflection, and weigh as much as all the rest
        a[..., 0] = calm(np.repeat(a[..., :1], 3, 2), on)[..., 0]
        ktx(byte(fill(*grow(a[..., :3], on))), f'{group}-orm', False)


def probe(notes):
    import pyoidn
    for kind in ('lamps', 'sky'):
        a = np.ascontiguousarray(np.load(os.path.join(WORK, f'probe-{kind}.npy')).astype(np.float32)[::-1])
        a = pyoidn.denoise(a, hdr=True)
        # Blender's picture has the back wall in its middle, three.js looks for it a quarter to the left
        a = np.roll(a, -a.shape[1] // 4, 1)
        top = 6.0 if kind == 'lamps' else 1.6
        notes[f'probe-{kind}'] = top
        # what falls on a wall from this picture, on average: reflections are dimmed where less light than that arrives
        w = np.cos((np.arange(a.shape[0]) + 0.5) / a.shape[0] * np.pi - np.pi / 2)[:, None]
        notes[f'probe-{kind}-mean'] = round(float(((a @ GREY) * w).sum() / (w.sum() * a.shape[1])), 4)
        webp(byte(srgb(a / top)), f'probe-{kind}', 90)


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
    webp(np.asarray(img), 'poster', 88)


def glb(notes):
    a, b, out = os.path.join(WORK, 'hall.glb'), os.path.join(WORK, 'hall-welded.glb'), os.path.join(OUT, 'hall.glb')
    subprocess.run([*GLTF, 'weld', a, b], check=True, stdout=subprocess.DEVNULL)
    # the room's walls set the scale for everything in it: 14 bits over eight metres is half a millimetre
    subprocess.run([*GLTF, 'meshopt', b, out, '--level', 'medium', '--quantize-position', '14', '--quantize-texcoord', '14', '--quantize-normal', '10', '--quantize-generic', '10'], check=True, stdout=subprocess.DEVNULL)
    print(f'PACK {os.path.getsize(a) / 1024:.0f} KB of meshes became:')
    say(out)


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    os.makedirs(os.path.dirname(NOTES), exist_ok=True)
    notes = json.load(open(NOTES)) if os.path.exists(NOTES) else {}
    for step in sys.argv[1:] or ('glb', 'color', 'light', 'probe', 'poster'):
        globals()[step](notes)
    json.dump(notes, open(NOTES, 'w'), indent=2, sort_keys=True)
    open(NOTES, 'a').write('\n')
