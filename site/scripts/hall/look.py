"""
Quick pictures of the model from the web scene's own cameras, to judge shapes and light before anything is baked.

    python look.py <folder> <view,view,...> [width] [samples] [day|night]
"""
import math
import sys
import time
import bpy
from mathutils import Vector

sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from kit import web  # noqa: E402

VIEWS = {  # position, target: the same list as the screenshots of the site
    'lab': ((-0.8, 2.3, 2.4), (3.3, 1.3, -1.0)),
    'close': ((1.0, 1.85, 0.75), (3.35, 1.1, -1.25)),
    'door': ((1.5, 1.7, 3.9), (2.9, 1.35, -1.8)),
    'desk': ((1.9, 1.7, -0.2), (3.5, 1.05, -1.3)),
    'juke': ((1.2, 1.5, 0.9), (2.2, 0.95, -2.3)),
    'up': ((0.6, 1.2, 1.6), (2.9, 2.6, -1.6)),
    'hall': ((0.2, 1.9, 6.6), (-0.2, 1.5, -1.0)),
    'chef': ((1.2, 2.3, 4.8), (0.6, 1.3, -0.9)),
    'reactor': ((-1.6, 2.4, 3.9), (-2.3, 1.5, -1.8)),
    'about': ((-3.2, 1.9, 5.5), (-3.2, 1.05, 1.7)),
    'inside': ((1.5, 1.7, 0.5), (-2.2, 1.25, -1.7)),
    'oven': ((-1.5, 1.75, 0.5), (-2.55, 1.35, -1.8)),
    'cook': ((0.9, 1.75, 1.6), (0.35, 1.25, -0.9)),
    'counter': ((0.3, 1.75, 3.0), (-1.3, 0.85, 0.7)),
    'tv': ((-2.5, 1.5, 3.5), (-3.25, 1.05, 1.7)),
    'shelf': ((-0.2, 2.0, -0.3), (-0.6, 1.9, -2.6)),
    # closer than the site ever comes, to check the small parts
    'till': ((0.2, 1.7, 1.9), (0.75, 1.15, 0.7)),
    'places': ((-1.0, 1.75, 1.95), (-1.75, 1.05, 0.8)),
    'stools': ((-0.9, 1.35, 3.3), (-0.75, 0.55, 1.4)),
    'face': ((0.75, 2.0, 0.55), (0.36, 1.85, -0.9)),
    'chest': ((0.95, 1.5, 0.75), (0.3, 1.2, -0.6)),
    'left': ((-0.6, 1.7, 0.2), (-4.0, 1.75, 0.1)),
    'back': ((-0.1, 1.75, -0.35), (-0.75, 1.55, -2.5)),
    'dials': ((-2.0, 2.1, -0.1), (-2.5, 1.9, -1.8)),
    'mouth': ((-2.1, 1.7, 0.2), (-2.5, 1.2, -1.6)),
    'behind': ((1.0, 1.9, -1.7), (-0.8, 0.8, 0.7)),
    'keys': ((1.65, 1.15, -1.25), (1.85, 0.80, -2.45)),
    'type': ((2.75, 1.45, -1.55), (3.75, 1.0, -1.6)),
    'chart': ((2.7, 1.6, 0.35), (3.7, 0.9, -0.2)),
    'rack': ((2.55, 1.5, -1.35), (2.95, 1.1, -2.5)),
}


def camera(pos, target, fov=45):
    cam = bpy.data.cameras.new('cam')
    cam.sensor_fit = 'VERTICAL'
    cam.angle = math.radians(fov)
    cam.clip_start = 0.05
    ob = bpy.data.objects.new('cam', cam)
    ob.location = web(*pos)
    ob.rotation_euler = (web(*target) - web(*pos)).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.collection.objects.link(ob)
    bpy.context.scene.camera = ob
    return ob


def setup(width=640, samples=48, aspect=9 / 16):
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.device = 'CPU'
    s.cycles.samples = samples
    s.cycles.use_adaptive_sampling = True
    s.cycles.adaptive_threshold = 0.04
    s.cycles.use_denoising = True
    s.cycles.max_bounces = 6
    s.cycles.diffuse_bounces = 4
    s.cycles.glossy_bounces = 3
    s.cycles.caustics_reflective = False
    s.cycles.caustics_refractive = False
    s.render.resolution_x = width
    s.render.resolution_y = round(width * aspect)
    s.view_settings.view_transform = 'AgX'
    s.view_settings.look = 'AgX - Medium High Contrast'


def daylight(night=False):
    """The site's golden hour (or its moon): the sun low behind the back wall, a sky, the sunlit lot in front."""
    w = bpy.data.worlds.new('sky')
    bpy.context.scene.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes['Background']
    bg.inputs[0].default_value = (0.10, 0.16, 0.42, 1) if night else (0.95, 0.72, 0.52, 1)
    bg.inputs[1].default_value = 0.25 if night else 1.1
    sun = bpy.data.lights.new('sun', 'SUN')
    sun.energy = 1.2 if night else 9
    sun.angle = math.radians(1.2)
    sun.color = (0.55, 0.68, 1.0) if night else (1.0, 0.55, 0.26)
    ob = bpy.data.objects.new('sun', sun)
    to = Vector((10, 9.5, -17)) if night else Vector((-14, 7.6, -4.5))
    ob.rotation_euler = web(*to).to_track_quat('Z', 'Y').to_euler()
    bpy.context.scene.collection.objects.link(ob)
    bpy.ops.mesh.primitive_plane_add(size=80, location=(0, 0, -0.06))
    g = bpy.context.object
    m = bpy.data.materials.new('lot')
    m.use_nodes = True
    m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.42, 0.20, 0.10, 1)
    m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 1
    g.data.materials.append(m)


def roof():
    """The roof slab and the outer walls, which only matter for the sun."""
    from kit import box
    from paint import paint
    from shell import WIN
    red = paint('roof', '#8e2a22', rough=0.7)
    r = box('roof', (10.4, 6.86, 0.2), red, 0)
    r.location = web(0, 3.46, 0.57)
    r.rotation_euler = (0.16, 0, 0)
    w = box('outer', (0.18, 5.6, 3.2), red, 0)
    w.location = web(4.21, 0, 0)


if __name__ == '__main__':
    out, views = sys.argv[1], sys.argv[2].split(',')
    width = int(sys.argv[3]) if len(sys.argv) > 3 else 640
    samples = int(sys.argv[4]) if len(sys.argv) > 4 else 48
    night = len(sys.argv) > 5 and sys.argv[5] == 'night'
    bpy.ops.wm.read_factory_settings(use_empty=True)
    import hall
    t = time.time()
    hall.build()
    setup(width, samples)
    daylight(night)
    roof()
    for o in bpy.data.objects:
        if o.get('layer') in ('glass', 'live_jar'):
            o.hide_render = True
    tris = {}
    for o in bpy.data.objects:
        if o.type == 'MESH' and o.get('layer') not in (None, 'standin'):
            tris[o['prop']] = tris.get(o['prop'], 0) + sum(len(p.vertices) - 2 for p in o.data.polygons)
    print('LOOK triangles', sum(tris.values()), dict(sorted(tris.items(), key=lambda kv: -kv[1])), f'built in {time.time() - t:.1f}s')
    for v in views:
        t = time.time()
        camera(*VIEWS[v])
        bpy.context.scene.render.filepath = f'{out}/{v}{"-night" if night else ""}.png'
        bpy.ops.render.render(write_still=True)
        print(f'LOOK {v} drawn in {time.time() - t:.1f}s')
