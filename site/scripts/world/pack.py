"""
Turns what bake.py left in .work/ into the files the site loads, in public/world/. Of every world:

    <name>.glb                             its shape: one mesh, with where each corner comes up from, when, and what it moves with
    <name>-day.ktx2, <name>-night.ktx2     what it looks like

and scene/front/worlds.json, with the places in each that the site has to know.

    KTX=/path/to/ktx GLTF="npx @gltf-transform/cli" PYTHON pack.py [glb day night] [tourricon jpass ...]
"""
import importlib.util
import json
import os
import struct
import subprocess
import sys
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
WORK, OUT = os.path.join(HERE, '.work'), os.path.join(HERE, '..', '..', 'public', 'world')
NOTES = os.path.join(HERE, '..', '..', 'src', 'scene', 'front', 'worlds.json')
spec = importlib.util.spec_from_file_location('hall_pack', os.path.join(HERE, '..', 'hall', 'pack.py'))
hall = importlib.util.module_from_spec(spec)
spec.loader.exec_module(hall)
hall.OUT, hall.WORK = OUT, WORK

# as in bake.py and ground.py: how far the land's picture goes out from the middle, and how far the land itself
REACH, EDGE = 0.88, 0.86
# how far a corner of the land may move when it is thinned out, as a share of its size
SLIP = 0.0022
WATER = 15
# how strongly each picture is packed: at night there is less to see
QUALITY = {'day': 190, 'night': 150}
# How bright white is: what lies full in the sun, or close to a lamp after dark. The same for all worlds, whatever lamps
# they have; what is brighter than that comes close to white and keeps a little of its colour.
WHITE = {'day': 1.6, 'night': 0.9}
KNEE = 0.8


# ---------- shapes

def write(path, meshes):
    """`meshes`: a name, its attributes and its faces."""
    blob, views, accessors, out, nodes = b'', [], [], [], []

    def put(data, kind, component, target, **more):
        nonlocal blob
        blob += b'\0' * (-len(blob) % 4)
        views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': data.nbytes, 'target': target})
        blob += data.tobytes()
        accessors.append({'bufferView': len(views) - 1, 'componentType': component, 'count': len(data), 'type': kind, **more})
        return len(accessors) - 1
    for name, attributes, faces in meshes:
        a = {}
        for k, v in attributes.items():
            v = np.ascontiguousarray(v, np.float32)
            more = {'min': v.min(0).tolist(), 'max': v.max(0).tolist()} if k == 'POSITION' else {}
            a[k] = put(v, {1: 'SCALAR', 2: 'VEC2', 3: 'VEC3', 4: 'VEC4'}[v.shape[1] if v.ndim > 1 else 1], 5126, 34962, **more)
        out.append({'name': name, 'primitives': [{'attributes': a, 'indices': put(faces.astype(np.uint32).reshape(-1), 'SCALAR', 5125, 34963)}]})
        nodes.append({'name': name, 'mesh': len(out) - 1})
    blob += b'\0' * (-len(blob) % 4)
    head = json.dumps({'asset': {'version': '2.0'}, 'scene': 0, 'scenes': [{'nodes': list(range(len(nodes)))}], 'nodes': nodes, 'meshes': out, 'accessors': accessors, 'bufferViews': views, 'buffers': [{'byteLength': len(blob)}]}).encode()
    head += b' ' * (-len(head) % 4)
    with open(path, 'wb') as f:
        f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(head) + len(blob)) + struct.pack('<I4s', len(head), b'JSON') + head + struct.pack('<I4s', len(blob), b'BIN\0') + blob)


def read(path):
    """The places and the faces of every mesh of a plain file."""
    with open(path, 'rb') as f:
        d = f.read()
    n = struct.unpack('<I', d[12:16])[0]
    j, blob = json.loads(d[20:20 + n]), d[28 + n:]

    def get(i):
        a = j['accessors'][i]
        v = j['bufferViews'][a['bufferView']]
        t, w = {5126: '<f4', 5125: '<u4', 5123: '<u2'}[a['componentType']], {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
        size = np.dtype(t).itemsize * w
        step, first = v.get('byteStride', size), v.get('byteOffset', 0) + a.get('byteOffset', 0)
        rows = np.frombuffer(blob, np.uint8, step * (a['count'] - 1) + size, first)
        at = np.arange(a['count'])[:, None] * step + np.arange(size)
        return np.frombuffer(rows[at].tobytes(), t).reshape(a['count'], w)
    return {m['name']: (get(m['primitives'][0]['attributes']['POSITION']), get(m['primitives'][0]['indices']).reshape(-1, 3)) for m in j['meshes']}


def few(corners, faces):
    """Leaves out corners that nobody uses."""
    used, back = np.unique(faces, return_inverse=True)
    return corners[used], back.reshape(-1, 3)


def thin(name, land, faces, slip):
    """The land needs few corners where it is even: its picture stays what it was."""
    raw = os.path.join(WORK, f'{name}-land.glb')
    write(raw, [('land', {'POSITION': land}, faces)])
    quiet = dict(check=True, stdout=subprocess.DEVNULL)
    subprocess.run([*hall.GLTF, 'weld', raw, raw], **quiet)
    subprocess.run([*hall.GLTF, 'simplify', raw, raw, '--ratio', '0', '--error', str(slip)], **quiet)
    p, f = read(raw)['land']
    os.remove(raw)
    return p, f


def lie(p):
    """Where a piece of the land is on the picture, and that it rises straight up, from the middle outward."""
    uv = np.c_[(p[:, 0] / REACH * 0.5 + 0.5) * 0.5, p[:, 1] / REACH * 0.5 + 0.5]
    return uv, np.c_[p[:, :2], np.full(len(p), 0.055)], 0.05 + 0.22 * np.hypot(p[:, 0], p[:, 1]) / EDGE


def glb(name, out):
    z = np.load(os.path.join(WORK, f'{name}.npz'))
    parts, n = [], {}
    for kind, slip in (('land', SLIP), ('water', SLIP * 0.5)):
        if f'{kind}_corners' not in z:
            continue
        p, f = thin(name, z[f'{kind}_corners'][:, :3], z[f'{kind}_faces'], slip)
        uv, root, late = lie(p)
        parts.append((p, uv, root, late, np.full(len(p), WATER if kind == 'water' else 0), f))
        n[kind] = len(f)
    for kind in ('things', 'movers', 'veils'):
        if f'{kind}_corners' in z:
            c, f = z[f'{kind}_corners'], z[f'{kind}_faces']
            # faces with no area are of no use to anybody
            e = np.cross(c[f[:, 1], :3] - c[f[:, 0], :3], c[f[:, 2], :3] - c[f[:, 0], :3])
            c, f = few(c, f[np.linalg.norm(e, axis=1) > 1e-10])
            parts.append((c[:, :3], c[:, 3:5], c[:, 5:8], c[:, 8], c[:, 9], f))
            n[kind] = len(f)
    first = np.cumsum([0] + [len(p[0]) for p in parts])
    p, uv, root, late, move = (np.concatenate([q[i] for q in parts]) for i in range(5))
    f = np.concatenate([q[5] + a for q, a in zip(parts, first)])
    turn = lambda v: np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1)
    raw, file = os.path.join(WORK, f'{name}.glb'), os.path.join(OUT, f'{out}.glb')
    # numbers of the site's own are kept between 0 and 1
    write(raw, [('world', {'POSITION': turn(p), 'TEXCOORD_0': np.c_[uv[:, 0], 1 - uv[:, 1]], '_ROOT': np.c_[turn(root) * 0.5 + 0.5, np.clip(late, 0, 1)], '_MOVE': (move + 0.5) / 16}, f)])
    subprocess.run([*hall.GLTF, 'meshopt', raw, file, '--level', 'high', '--quantize-position', '14', '--quantize-texcoord', '14', '--quantize-generic', '8'], check=True, stdout=subprocess.DEVNULL)
    print(f'PACK {name}:', n, 'faces,', len(p), 'corners')
    hall.say(file)


# ---------- pictures

def denoise(rgb):
    import pyoidn
    return np.maximum(pyoidn.denoise(np.ascontiguousarray(rgb.astype(np.float32)), filter_type='RTLightmap'), 0)


def picture(name, kind, out):
    """What the light does is freed of its grain by itself, so that what is painted stays sharp."""
    flat, lit = hall.load(f'{name}-flat'), hall.load(f'{name}-{kind}')
    on = (lit[..., 3] > 0.99) & (flat[..., 3] > 0.99)
    a, c = flat[..., :3], lit[..., :3]
    own = np.maximum(a, 0.02)
    e = np.minimum(c / own, 60)
    n = e.shape[0]
    for x in (0, n):
        # the land and what stands on it are two pictures side by side
        half, there = slice(x, x + n), on[:, x:x + n]
        e[:, half] = denoise(hall.fill(*hall.grow(np.where(there[..., None], e[:, half], 0), there, 6)))
    rgb = e * own
    rgb = rgb / WHITE[kind]
    rgb = np.where(rgb > KNEE, KNEE + (1 - KNEE) * (1 - np.exp(-(rgb - KNEE) / (1 - KNEE))), rgb)
    rgb = np.where(on[..., None], rgb, 0)
    for x in (0, n):
        half, there = slice(x, x + n), on[:, x:x + n]
        rgb[:, half] = hall.fill(*hall.grow(rgb[:, half], there, 8))
    hall.ktx(hall.byte(hall.srgb(rgb), 1.0 if kind == 'night' else 0.0), f'{out}-{kind}', True, QUALITY[kind])


if __name__ == '__main__':
    steps = [a for a in sys.argv[1:] if a in ('glb', 'day', 'night')] or ['glb', 'day', 'night']
    names = [a for a in sys.argv[1:] if a not in ('glb', 'day', 'night')] or sorted(f[:-4] for f in os.listdir(WORK) if f.endswith('.npz'))
    os.makedirs(OUT, exist_ok=True)
    notes = json.load(open(NOTES)) if os.path.exists(NOTES) else {}
    for one in names:
        id_ = one.replace('_', '-')
        if 'glb' in steps:
            glb(one, id_)
        w = json.load(open(os.path.join(WORK, f'{one}.json')))
        turn = lambda v: [round(v[0], 4), round(v[2], 4), round(-v[1], 4)]
        note = notes.setdefault(id_, {})
        note.update(moves=w['moves'], pivots={k: [*turn(v), round(v[3], 4)] for k, v in w['pivots'].items()}, marks={k: turn(v) for k, v in w['marks'].items()}, route=[turn(v) for v in w['route']])
        for kind in ('day', 'night'):
            note.pop(kind, None)
            if kind in steps:
                picture(one, kind, id_)
    with open(NOTES, 'w') as f:
        json.dump(notes, f, separators=(',', ':'))
        f.write('\n')
