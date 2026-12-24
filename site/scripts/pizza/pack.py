"""
Turns what bake.py left in .work/ into the files the site loads, in public/pizza/. Of every pizza:

    <name>.glb         its shape in eight slices, each closed on all sides
    <name>.ktx2        its colour from above, and in one corner what a slice looks like where it was cut
    <name>-face.ktx2   which way every point of it faces, and how rough it is

    KTX=/path/to/ktx GLTF="npx @gltf-transform/cli" PYTHON pack.py [glb color face] [tourricon house ...]
"""
import importlib.util
import json
import os
import struct
import subprocess
import sys
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
WORK, OUT = os.path.join(HERE, '.work'), os.path.join(HERE, '..', '..', 'public', 'pizza')
spec = importlib.util.spec_from_file_location('hall_pack', os.path.join(HERE, '..', 'hall', 'pack.py'))
hall = importlib.util.module_from_spec(spec)
spec.loader.exec_module(hall)
hall.OUT, hall.WORK = OUT, WORK

TAU = 2 * np.pi
# as in bake.py: how far the picture goes out from the middle
REACH = 1.04
SLICES = 8
# the grid a pizza is made of before it is thinned out: rings, and spokes to a slice
RINGS, SPOKES = 60, 22
# where in the picture the cut is painted: a strip in its lower right corner, as shares of the picture from its left and its top
CUT = (0.70, 0.955, 0.99, 0.995)
# how high the dough is under the sauce, and at the most
DEEP, TALL = 0.075, 0.28
# how far a corner may move when the shape is thinned out, as a share of the size of a slice
SLIP = 0.004


def half(a):
    h, w = a.shape[:2]
    return a.reshape(h // 2, 2, w // 2, 2, -1).mean((1, 3))


def load(name):
    z = np.load(os.path.join(WORK, f'{name}.npz'))
    return z['color'].astype(np.float32), z['facing'].astype(np.float32), z['rest']


def at(img, x, y):
    """What is on a picture there, in between its dots. x runs to the right and y up, in pizzas."""
    n = img.shape[0]
    u, v = (x / REACH + 1) / 2 * n - 0.5, (1 - y / REACH) / 2 * n - 0.5
    u, v = np.clip(u, 0, n - 1.001), np.clip(v, 0, n - 1.001)
    i, j = u.astype(int), v.astype(int)
    fu, fv = u - i, v - j
    if img.ndim == 3:
        fu, fv = fu[..., None], fv[..., None]
    return (img[j, i] * (1 - fu) + img[j, i + 1] * fu) * (1 - fv) + (img[j + 1, i] * (1 - fu) + img[j + 1, i + 1] * fu) * fv


def blur(a, times=2):
    for _ in range(times):
        a = (np.roll(a, 1, 0) + 2 * a + np.roll(a, -1, 0)) / 4
        a = (np.roll(a, 1, 1) + 2 * a + np.roll(a, -1, 1)) / 4
    return a


def shape(name):
    """Eight slices. Every corner has a place, a normal, a spot on the picture, and whether it takes its normal from itself or from the picture."""
    color, _, rest = load(name)
    on = half(half(color[..., 3:]))[..., 0]
    high = blur(half(half(rest[..., :1] * color[..., 3:]))[..., 0] / np.maximum(on, 0.2), 1)
    high = np.where(on > 0.2, high, 0.03)
    n = SLICES * SPOKES
    a = np.arange(n + 1) / n * TAU
    # where the crust ends, all the way round
    far = np.linspace(0.93, REACH - 0.005, 90)
    edge = np.array([far[max(0, int((at(on, far * np.cos(v), far * np.sin(v)) > 0.5).sum()) - 1)] for v in a[:-1]])
    edge = np.r_[edge, edge[0]] - 0.004
    # rings lie closer where the crust rises
    t = np.linspace(0, 1, RINGS)
    ring = np.interp(t, [0, 0.62, 1], [0, 0.76, 1])
    r = ring[:, None] * edge[None]
    x, y = r * np.cos(a), r * np.sin(a)
    z = np.maximum(at(high, x, y), 0.02)
    z[-1] = np.minimum(z[-1], 0.075)
    # under the crust it goes back in to where it lies
    under = [(0.997, 0.045), (0.985, 0.018), (0.95, 0.0), (0.0, 0.0)]
    slices = []
    for k in range(SLICES):
        i = slice(k * SPOKES, (k + 1) * SPOKES + 1)
        top = np.stack([x[:, i], y[:, i], z[:, i]], -1)
        low = [np.stack([edge[i] * q * np.cos(a[i]), edge[i] * q * np.sin(a[i]), np.full(SPOKES + 1, h)], -1) for q, h in under]
        body = np.stack([top[-1], *low])
        corners, faces = [], []

        def add(grid, uv, own, flip=False):
            rows, cols = grid.shape[:2]
            first = sum(len(c) for c in corners)
            du, dv = np.gradient(grid, axis=0), np.gradient(grid, axis=1)
            nor = np.cross(du, dv)
            nor /= np.maximum(np.linalg.norm(nor, axis=-1, keepdims=True), 1e-9)
            if flip:
                nor = -nor
            corners.append(np.concatenate([grid, nor, uv, np.full((rows, cols, 1), own)], -1).reshape(-1, 9))
            m = first + np.arange(rows * cols).reshape(rows, cols)
            q = np.stack([m[:-1, :-1], m[1:, :-1], m[1:, 1:], m[:-1, 1:]], -1).reshape(-1, 4)
            tri = np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]])
            faces.append(tri[:, ::-1] if flip else tri)

        def flat(g, shrink=1.0):
            return np.stack([(g[..., 0] * shrink / REACH + 1) / 2, (1 - g[..., 1] * shrink / REACH) / 2], -1)
        add(top, flat(top), 0.0)
        # the underside takes its colour from the crust over it
        outer = np.repeat(top[-1:, :, :], len(body), 0)
        shrink = np.array([1.0, 0.985, 0.965, 0.94, 0.9])[:, None, None]
        uv = np.stack([(outer[..., 0] * shrink[..., 0] / REACH + 1) / 2, (1 - outer[..., 1] * shrink[..., 0] / REACH) / 2], -1)
        add(body, uv, 1.0)
        # the two cuts: dough below, and over it whatever was cut through
        for side, flip in ((0, True), (-1, False)):
            line = top[:, side]
            q = np.linalg.norm(line[:, :2], axis=1) / edge[i][side]
            base = np.minimum(line[:, 2], np.interp(q, [0, 0.8, 0.86, 1], [DEEP, DEEP, TALL, TALL]))
            rows = [np.zeros(len(q)), base * 0.5, base]
            low_out = np.interp(q, [0, 0.95, 0.985, 1], [0, 0, 0.018, 0.05])
            rows[0] = np.minimum(low_out, base)
            wall = np.stack([np.c_[line[:, :2], h] for h in rows])
            uv = np.stack([CUT[0] + (CUT[2] - CUT[0]) * np.broadcast_to(q, wall.shape[:2]), CUT[3] - (CUT[3] - CUT[1]) * np.clip(wall[..., 2] / TALL, 0, 1)], -1)
            add(wall, uv, 1.0, flip)
            over = np.stack([np.c_[line[:, :2], base], line])
            add(over, np.broadcast_to(flat(line), (2, len(line), 2)), 1.0, flip)
        slices.append((np.concatenate(corners).astype(np.float32), np.concatenate(faces).astype(np.uint32)))
    return slices


def weld(corners, faces):
    """Drops faces with no area, and corners nobody uses."""
    p = corners[:, :3]
    area = np.linalg.norm(np.cross(p[faces[:, 1]] - p[faces[:, 0]], p[faces[:, 2]] - p[faces[:, 0]]), axis=1)
    faces = faces[area > 1e-9]
    used, faces = np.unique(faces, return_inverse=True)
    return corners[used], faces.reshape(-1, 3).astype(np.uint32)


def glb(name):
    """Writes the slices as they are, and lets gltf-transform thin and pack them."""
    blob, views, accessors, meshes, nodes = b'', [], [], [], []

    def put(data, kind, component, target, **more):
        nonlocal blob
        blob += b'\0' * (-len(blob) % 4)
        views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': data.nbytes, 'target': target})
        blob += data.tobytes()
        accessors.append({'bufferView': len(views) - 1, 'componentType': component, 'count': len(data), 'type': kind, **more})
        return len(accessors) - 1
    count = 0
    for k, (c, f) in enumerate(shape(name)):
        c, f = weld(c, f)
        count += len(f)
        # Blender's z is up: the site's is out of the ground toward whoever looks
        turn = lambda v: np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1).astype(np.float32)
        p = turn(c[:, :3])
        attributes = {
            'POSITION': put(p, 'VEC3', 5126, 34962, min=p.min(0).tolist(), max=p.max(0).tolist()),
            'NORMAL': put(turn(c[:, 3:6]), 'VEC3', 5126, 34962),
            'TEXCOORD_0': put(c[:, 6:8].astype(np.float32), 'VEC2', 5126, 34962),
            '_OWN': put(c[:, 8:9].astype(np.float32), 'SCALAR', 5126, 34962),
        }
        meshes.append({'name': f'slice{k}', 'primitives': [{'attributes': attributes, 'indices': put(f.reshape(-1), 'SCALAR', 5125, 34963)}]})
        nodes.append({'name': f'slice{k}', 'mesh': k})
    blob += b'\0' * (-len(blob) % 4)
    head = json.dumps({'asset': {'version': '2.0'}, 'scene': 0, 'scenes': [{'nodes': list(range(len(nodes)))}], 'nodes': nodes, 'meshes': meshes, 'accessors': accessors, 'bufferViews': views, 'buffers': [{'byteLength': len(blob)}]}).encode()
    head += b' ' * (-len(head) % 4)
    raw, out = os.path.join(WORK, f'{name}.glb'), os.path.join(OUT, f'{name}.glb')
    with open(raw, 'wb') as f:
        f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(head) + len(blob)) + struct.pack('<I4s', len(head), b'JSON') + head + struct.pack('<I4s', len(blob), b'BIN\0') + blob)
    subprocess.run([*hall.GLTF, 'weld', raw, raw], check=True, stdout=subprocess.DEVNULL)
    # the edges of a slice stay as they are, so that the slices go on fitting together
    subprocess.run([*hall.GLTF, 'simplify', raw, raw, '--ratio', '0.1', '--error', str(SLIP), '--lock-border', 'true'], check=True, stdout=subprocess.DEVNULL)
    subprocess.run([*hall.GLTF, 'meshopt', raw, out, '--level', 'high', '--quantize-position', '12', '--quantize-texcoord', '12', '--quantize-normal', '8', '--quantize-generic', '8'], check=True, stdout=subprocess.DEVNULL)
    with open(raw, 'rb') as f:
        f.seek(12)
        n = struct.unpack('<I', f.read(4))[0]
        f.seek(20)
        j = json.loads(f.read(n))
    left = sum(j['accessors'][p['indices']]['count'] // 3 for m in j['meshes'] for p in m['primitives'])
    print(f'PACK {name}: {count} faces, {left} are left')
    hall.say(out)


def cut(color, facing):
    """Paints the strip that a slice shows where it was cut: a brown foot, airy crumb, and the sauce that has soaked in."""
    from shapes import fbm, lin, mix, step, value
    n = color.shape[0]
    x0, y0, x1, y1 = (int(round(v * n)) for v in CUT)
    v, u = np.meshgrid((np.arange(y0, y1) + 0.5 - y0) / (y1 - y0), (np.arange(x0, x1) + 0.5 - x0) / (x1 - x0), indexing='ij')
    h = (1 - v) * TALL
    x, y = u * 9, h * 9
    crumb = mix(lin('#f3dcae'), lin('#dcb478'), fbm(x * 5, y * 5, 3, 4))
    # the bubbles the yeast has blown: large ones in the crust, drawn out flat under the sauce
    holes = step(0.56, 0.68, fbm(x * mix(2.2, 3.2, step(0.78, 0.86, u)), y * mix(7, 3.6, step(0.78, 0.86, u)), 5, 3))
    crumb = mix(crumb, lin('#a9743c'), holes * 0.75)
    crumb = mix(crumb, lin('#8a4f22'), step(0.014, 0.004, h) * 0.9)
    soaked = step(DEEP - 0.026, DEEP - 0.008, h) * step(0.84, 0.79, u)
    crumb = mix(crumb, color[n // 2 - n // 8:n // 2 + n // 8, n // 2 - n // 8:n // 2 + n // 8, :3].reshape(-1, 3).mean(0) * 0.7, soaked * 0.75)
    color[y0:y1, x0:x1, :3] = crumb * 0.85
    color[y0:y1, x0:x1, 3] = 1
    facing[y0:y1, x0:x1] = (0.5, 0.5, 1.0)
    return (y0, y1, x0, x1)


def pictures(name, todo):
    import pyoidn
    color, facing, rest = load(name)
    color[..., :3] = pyoidn.denoise(np.ascontiguousarray(color[..., :3]), hdr=True)
    n = color.shape[0]
    y0, y1, x0, x1 = cut(color, facing)
    rough = rest[..., 1:2].copy()
    rough[y0:y1, x0:x1] = 0.85
    on = color[..., 3] > 0.99
    rgb = hall.fill(*hall.grow(np.where(on[..., None], color[..., :3], 0), on, 6))
    if 'color' in todo:
        # what lies in a hollow is darker than white by the shade of its neighbours: the eye expects the light to make up for it
        hall.ktx(hall.byte(hall.srgb(half(rgb) * 1.12)), name, True, 170)
    if 'face' in todo:
        f = facing * 2 - 1
        # x is x, and Blender's y is the site's -z; up is what is left
        both = np.dstack([f[..., 0], -f[..., 1], rough[..., 0] * 2 - 1])
        both = hall.fill(*hall.grow(np.where(on[..., None], both, 0), on, 6))
        both = half(half(both)) * 0.5 + 0.5
        png, out = os.path.join(WORK, f'{name}-face.png'), os.path.join(OUT, f'{name}-face.ktx2')
        Image.fromarray(hall.byte(both)).save(png, compress_level=1)
        env = {**os.environ, 'LD_LIBRARY_PATH': os.path.join(os.path.dirname(hall.KTX), '..', 'lib')}
        # three numbers that have nothing to do with one another: the smaller packing would mix them up
        subprocess.run([hall.KTX, 'create', '--format', 'R8G8B8_UNORM', '--assign-tf', 'linear', '--assign-primaries', 'none', '--generate-mipmap', '--encode', 'uastc', '--uastc-quality', '2', '--uastc-rdo', '--uastc-rdo-l', '1.5', '--zstd', '20', png, out], check=True, env=env)
        os.remove(png)
        hall.say(out)


if __name__ == '__main__':
    steps = [a for a in sys.argv[1:] if a in ('glb', 'color', 'face')] or ['glb', 'color', 'face']
    names = [a for a in sys.argv[1:] if a not in ('glb', 'color', 'face')] or sorted(f[:-4] for f in os.listdir(WORK) if f.endswith('.npz'))
    os.makedirs(OUT, exist_ok=True)
    sys.path.insert(0, HERE)
    for one in names:
        if 'glb' in steps:
            glb(one)
        if 'color' in steps or 'face' in steps:
            pictures(one, steps)
