"""
Models the pizzas of the menu stand, looks at each from straight above, and writes down what is to be seen there: the colour
in the soft shade of an even sky, which way every point faces, how rough it is and how high. pack.py makes the site's files
out of that.

    PYTHON -W ignore bake.py [look] [900] [tourricon house ...]

`look` is quick and coarse, and only leaves a picture of each in .work/, 512 dots wide unless it is told otherwise. Needs Blender as a module and pyoidn, like
scripts/hall.
"""
import math
import os
import sys
import time
import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
WORK = os.path.join(HERE, '.work')
sys.path.insert(0, HERE)
from recipes import ALL  # noqa: E402

# how far the picture goes out from the middle, in pizzas: a little past the rim
REACH = 1.04


def mesh(sheets):
    """All the sheets as one mesh, with their colours and roughness at its corners."""
    pos, col, rough, quads, first = [], [], [], [], 0
    for s in sheets:
        h, w = s.r.shape
        i = np.arange(h * w).reshape(h, w) + first
        q = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4)
        pos.append(s.p.reshape(-1, 3))
        col.append(s.c.reshape(-1, 3))
        rough.append(s.r.reshape(-1))
        quads.append(q)
        first += h * w
    pos, col, rough, quads = np.concatenate(pos), np.concatenate(col), np.concatenate(rough), np.concatenate(quads)
    me = bpy.data.meshes.new('pizza')
    me.vertices.add(len(pos))
    me.vertices.foreach_set('co', pos.astype(np.float32).ravel())
    me.loops.add(quads.size)
    me.loops.foreach_set('vertex_index', quads.astype(np.int32).ravel())
    me.polygons.add(len(quads))
    me.polygons.foreach_set('loop_start', np.arange(0, quads.size, 4, dtype=np.int32))
    me.polygons.foreach_set('use_smooth', np.ones(len(quads), bool))
    me.attributes.new('color', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', np.c_[np.clip(col, 0, 1), np.ones(len(col))].astype(np.float32).ravel())
    me.attributes.new('rough', 'FLOAT', 'POINT').data.foreach_set('value', rough.astype(np.float32))
    me.update(calc_edges=True)
    me.validate()
    return me, len(quads)


def stage(size):
    """An empty scene with a camera that looks straight down."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.device = 'CPU'
    s.cycles.use_adaptive_sampling = False
    s.cycles.use_denoising = False
    s.cycles.max_bounces = s.cycles.diffuse_bounces = 4
    s.cycles.pixel_filter_type = 'BOX'
    s.cycles.filter_width = 1.0
    s.render.resolution_x = s.render.resolution_y = size
    s.render.film_transparent = True
    s.view_settings.view_transform = 'Raw'
    s.render.image_settings.file_format = 'OPEN_EXR'
    s.render.image_settings.color_depth = '32'
    s.render.image_settings.color_mode = 'RGBA'
    w = s.world = bpy.data.worlds.new('sky')
    w.use_nodes = True
    cam = bpy.data.cameras.new('above')
    cam.type = 'ORTHO'
    cam.ortho_scale = 2 * REACH
    o = bpy.data.objects.new('above', cam)
    o.location = (0, 0, 4)
    s.collection.objects.link(o)
    s.camera = o
    return s


def material(kind):
    """What the picture is of: `color` in the light of the sky, `facing`, or `rest`, which is height, roughness and nothing."""
    m = bpy.data.materials.new(kind)
    m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    out = t.nodes.new('ShaderNodeOutputMaterial')
    if kind == 'color':
        d, a = t.nodes.new('ShaderNodeBsdfDiffuse'), t.nodes.new('ShaderNodeAttribute')
        a.attribute_name = 'color'
        t.links.new(a.outputs['Color'], d.inputs['Color'])
        t.links.new(d.outputs[0], out.inputs[0])
        return m
    e = t.nodes.new('ShaderNodeEmission')
    t.links.new(e.outputs[0], out.inputs[0])
    g = t.nodes.new('ShaderNodeNewGeometry')
    if kind == 'facing':
        f = t.nodes.new('ShaderNodeVectorMath')
        f.operation = 'MULTIPLY_ADD'
        f.inputs[1].default_value = f.inputs[2].default_value = (0.5, 0.5, 0.5)
        t.links.new(g.outputs['Normal'], f.inputs[0])
        t.links.new(f.outputs[0], e.inputs[0])
        return m
    split, join, a = t.nodes.new('ShaderNodeSeparateXYZ'), t.nodes.new('ShaderNodeCombineXYZ'), t.nodes.new('ShaderNodeAttribute')
    a.attribute_name = 'rough'
    t.links.new(g.outputs['Position'], split.inputs[0])
    t.links.new(split.outputs[2], join.inputs[0])
    t.links.new(a.outputs['Fac'], join.inputs[1])
    t.links.new(join.outputs[0], e.inputs[0])
    return m


def shoot(s, o, kind, samples):
    """One picture, as an array with its top row first."""
    o.data.materials.clear()
    o.data.materials.append(material(kind))
    sky = s.world.node_tree.nodes['Background']
    sky.inputs[0].default_value = (1, 1, 1, 1)
    sky.inputs[1].default_value = (0.6 if 'sun' in bpy.data.objects else 1) if kind == 'color' else 0
    s.cycles.samples = samples
    s.render.filepath = os.path.join(WORK, f'{kind}.exr')
    bpy.ops.render.render(write_still=True)
    img = bpy.data.images.load(s.render.filepath, check_existing=False)
    img.colorspace_settings.name = 'Non-Color'
    n = img.size[0]
    px = np.empty(n * n * 4, np.float32)
    img.pixels.foreach_get(px)
    bpy.data.images.remove(img)
    os.remove(s.render.filepath)
    return px.reshape(n, n, 4)[::-1].copy()


def save_png(rgb, path):
    from PIL import Image
    c = np.clip(rgb, 0, 1)
    c = np.where(c <= 0.0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - 0.055)
    Image.fromarray((c * 255 + 0.5).astype(np.uint8)).save(path)


def main():
    args = sys.argv[1:]
    look = 'look' in args
    wide = next((int(a) for a in args if a.isdigit()), 512)
    names = [a for a in args if a != 'look' and not a.isdigit()] or list(ALL)
    os.makedirs(WORK, exist_ok=True)
    for name in names:
        t = time.time()
        sheets = ALL[name]()
        s = stage(wide if look else 2048)
        me, n = mesh(sheets)
        o = bpy.data.objects.new('pizza', me)
        s.collection.objects.link(o)
        modelled = time.time()
        if look:
            # with a low sun, to see the shape of things: in the site the sun and the lamps are its own
            sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
            sun.data.energy, sun.data.angle, sun.rotation_euler = 1.9, 0.3, (math.radians(35), math.radians(-38), 0)
            s.collection.objects.link(sun)
        color = shoot(s, o, 'color', 24 if look else 48)
        if look:
            save_png(color[..., :3] + (1 - color[..., 3:]) * 0.05, os.path.join(WORK, f'look-{name}.png'))
        else:
            facing, rest = shoot(s, o, 'facing', 8), shoot(s, o, 'rest', 8)
            np.savez(os.path.join(WORK, f'{name}.npz'), color=color.astype(np.float16), facing=facing[..., :3].astype(np.float16), rest=rest[..., :2].astype(np.float32))
        print(f'BAKE {name}: {n} faces, modelled in {modelled - t:.0f} s, seen in {time.time() - modelled:.0f} s', flush=True)


main()
