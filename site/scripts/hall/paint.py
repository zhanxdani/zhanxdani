"""
What things are made of. Every material keeps four faces and `show()` picks one for the whole scene:

  full   the finished look, for previews
  clay   the same colours with no gloss, for baking light: nothing sparkles, so it is quick and clean
  color  the painted colour alone, to be baked into the atlas
  orm    occlusion, roughness and metalness, one to a channel, for the same atlas
"""
import math
import os
import bpy

ART = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'art')
WORK = os.path.join(os.path.dirname(os.path.abspath(__file__)), '.work')
ALL = {}
IMAGES = {}


def lin(hex_or_rgb):
    if not isinstance(hex_or_rgb, str):
        return tuple(hex_or_rgb)
    h = hex_or_rgb.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


def image(path):
    if path not in IMAGES:
        IMAGES[path] = bpy.data.images.load(os.path.join(ART, path))
    return IMAGES[path]


class Nodes:
    """Shorthand for wiring a node tree."""

    def __init__(self, tree):
        self.t = tree

    def new(self, kind, **props):
        n = self.t.nodes.new(kind)
        for k, v in props.items():
            setattr(n, k, v)
        return n

    def link(self, a, b):
        self.t.links.new(a, b)

    def put(self, socket, value):
        if hasattr(value, 'is_output'):
            self.link(value, socket)
        else:
            socket.default_value = value

    def math(self, op, a, b=0.0, clamp=False):
        n = self.new('ShaderNodeMath', operation=op, use_clamp=clamp)
        self.put(n.inputs[0], a)
        self.put(n.inputs[1], b)
        return n.outputs[0]

    def mix(self, k, a, b, how='MIX'):
        n = self.new('ShaderNodeMix', data_type='RGBA', blend_type=how)
        self.put(n.inputs[0], k)
        for i, v in ((6, a), (7, b)):
            self.put(n.inputs[i], v if hasattr(v, 'is_output') else (*v[:3], 1))
        return n.outputs[2]

    def ramp(self, value, lo, hi):
        """0 below `lo`, 1 above `hi`, smooth between."""
        n = self.new('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP')
        self.put(n.inputs[0], value)
        n.inputs[1].default_value, n.inputs[2].default_value = lo, hi
        return n.outputs[0]


def paint(name, color, rough=0.5, metal=0.0, art=None, tile=0.6, spin=(0, 0, 0), wear=0.0, bare='#8d8579', grime=0.55, vary=0.07, dust=0.12, coat=0.0, glow=0.0, clay=None, brushed=False, grain=7, relief=None, picture=None, dirt=None, bricks=None, powder=None):
    """
    `color` tints `art` where there is some. `wear` rubs the paint off the edges down to `bare`;
    `grime` darkens the corners dirt collects in; `dust` greys what faces up; `vary` mottles it all,
    in patches as fine as `grain`. `relief` is a tiling height picture laid out by the surface's own UVs.
    `picture` is painted once across the thing by its own UVs; `dirt` is what gathers in the corners, if it is not soot.
    `bricks` is how many go across the thing's own UVs, and up them; `powder` is the colour of its dust.
    """
    if name in ALL:
        return ALL[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    N = Nodes(t)
    geo = N.new('ShaderNodeNewGeometry')
    base, dirt_co = lin(color), dirt
    m['base'], m['rough'], m['metal'], m['glow'] = base, rough, metal, glow
    m['laid'] = bool(picture or bricks)        # painted by the thing's own layout, and not by where it stands
    if art:
        mp = N.new('ShaderNodeMapping')
        N.link(geo.outputs['Position'], mp.inputs['Vector'])
        mp.inputs['Rotation'].default_value = spin
        mp.inputs['Scale'].default_value = (1 / tile,) * 3
        tex = N.new('ShaderNodeTexImage', projection='BOX', projection_blend=0.15, image=image(art))
        N.link(mp.outputs[0], tex.inputs['Vector'])
        flat = N.mix(1.0, tex.outputs['Color'], base, 'MULTIPLY')
    elif picture:
        uv = N.new('ShaderNodeUVMap', uv_map='UVMap')
        tex = N.new('ShaderNodeTexImage', image=image(picture), extension='EXTEND')
        N.link(uv.outputs[0], tex.inputs['Vector'])
        flat = N.mix(1.0, tex.outputs['Color'], base, 'MULTIPLY')
    elif bricks:
        uv = N.new('ShaderNodeUVMap', uv_map='UVMap')
        tex = N.new('ShaderNodeTexBrick', offset=0.5)
        size = N.new('ShaderNodeMapping')
        N.link(uv.outputs[0], size.inputs['Vector'])
        size.inputs['Scale'].default_value = (bricks[0], bricks[1], 1)
        N.link(size.outputs[0], tex.inputs['Vector'])
        for i, v in {'Scale': 1, 'Brick Width': 1, 'Row Height': 1, 'Mortar Size': 0.045, 'Mortar Smooth': 0.3, 'Bias': 0}.items():
            tex.inputs[i].default_value = v
        tex.inputs['Color1'].default_value = (*(x * 0.72 for x in base), 1)
        tex.inputs['Color2'].default_value = (*(x * 1.2 for x in base), 1)
        tex.inputs['Mortar'].default_value = (*(x * 0.22 for x in base), 1)
        flat = tex.outputs['Color']
    else:
        flat = base

    # the painted colour: mottled, dirty in the corners, rubbed at the edges
    noise = N.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value = grain
    noise.inputs['Detail'].default_value = 5
    N.link(geo.outputs['Position'], noise.inputs['Vector'])
    if brushed:
        st = N.new('ShaderNodeMapping')
        N.link(geo.outputs['Position'], st.inputs['Vector'])
        st.inputs['Scale'].default_value = brushed if isinstance(brushed, tuple) else (4, 4, 90)
        N.link(st.outputs[0], noise.inputs['Vector'])
    spread = N.math('SUBTRACT', noise.outputs[0], 0.5)
    shade = N.math('ADD', 1.0, N.math('MULTIPLY', spread, vary * 4))
    c = N.mix(1.0, flat, N_combine(N, shade), 'MULTIPLY')
    r = N.math('ADD', rough, N.math('MULTIPLY', spread, 0.3 if rough > 0.12 else 0.1), clamp=True)
    mt = metal
    ao = N.new('ShaderNodeAmbientOcclusion', samples=8)
    ao.inputs['Distance'].default_value = 0.07
    if grime:
        dirt = N.math('MULTIPLY', N.math('SUBTRACT', 1.0, N.ramp(ao.outputs['AO'], 0.25, 0.95)), grime)
        c = N.mix(dirt, c, lin(dirt_co) if dirt_co else tuple(x * 0.16 + y for x, y in zip(base, (0.010, 0.007, 0.004))))
        r = N.math('ADD', r, N.math('MULTIPLY', dirt, 0.3), clamp=True)
    if dust:
        up = N.new('ShaderNodeSeparateXYZ')
        N.link(geo.outputs['Normal'], up.inputs[0])
        d = N.math('MULTIPLY', N.math('MULTIPLY', N.ramp(up.outputs[2], 0.75, 1.0), N.ramp(noise.outputs[0], 0.35, 0.75)), dust)
        c = N.mix(d, c, lin(powder) if powder else (0.42, 0.35, 0.27))
        r = N.math('ADD', r, N.math('MULTIPLY', d, 0.5), clamp=True)
    if wear:
        bv = N.new('ShaderNodeBevel', samples=6)
        bv.inputs['Radius'].default_value = 0.006
        dot = N.new('ShaderNodeVectorMath', operation='DOT_PRODUCT')
        N.link(bv.outputs[0], dot.inputs[0])
        N.link(geo.outputs['True Normal'], dot.inputs[1])
        scuff = N.new('ShaderNodeTexNoise')
        scuff.inputs['Scale'].default_value = 38
        scuff.inputs['Detail'].default_value = 6
        N.link(geo.outputs['Position'], scuff.inputs['Vector'])
        edge = N.ramp(N.math('ADD', N.math('SUBTRACT', 1.0, dot.outputs['Value']), N.math('MULTIPLY', N.math('SUBTRACT', scuff.outputs[0], 0.62), 0.55)), 0.03, 0.10)
        edge = N.math('MULTIPLY', edge, wear)
        c = N.mix(edge, c, lin(bare))
        r = N.math('ADD', N.math('MULTIPLY', r, N.math('SUBTRACT', 1.0, edge)), N.math('MULTIPLY', edge, 0.4), clamp=True)
        if not metal:
            mt = N.math('MULTIPLY', edge, 0.6)

    full = N.new('ShaderNodeBsdfPrincipled', name='full')
    N.put(full.inputs['Base Color'], c)
    N.put(full.inputs['Roughness'], r)
    N.put(full.inputs['Metallic'], mt)
    full.inputs['Coat Weight'].default_value = coat
    if relief:
        uv = N.new('ShaderNodeUVMap')
        ht = N.new('ShaderNodeTexImage', image=image(relief[0]))
        ht.image.colorspace_settings.name = 'Non-Color'
        N.link(uv.outputs[0], ht.inputs['Vector'])
        bp = N.new('ShaderNodeBump')
        bp.inputs['Distance'].default_value = relief[1]
        N.link(ht.outputs[0], bp.inputs['Height'])
        N.link(bp.outputs[0], full.inputs['Normal'])
    full.inputs['Coat Roughness'].default_value = 0.12
    if glow:
        full.inputs['Emission Color'].default_value = (*base, 1)
        full.inputs['Emission Strength'].default_value = glow
        cl = N.new('ShaderNodeEmission', name='clay')
        cl.inputs[0].default_value = (*base, 1)
        cl.inputs[1].default_value = glow
    else:
        cl = N.new('ShaderNodeBsdfDiffuse', name='clay')
        N.put(cl.inputs[0], flat if art or picture else (*(lin(clay) if clay else (0.55, 0.52, 0.48) if metal > 0.5 else base), 1))
    col = N.new('ShaderNodeEmission', name='color')
    N.put(col.inputs[0], c)
    wide = N.new('ShaderNodeAmbientOcclusion', samples=16)
    wide.inputs['Distance'].default_value = 0.35
    orm = N.new('ShaderNodeEmission', name='orm')
    pack = N.new('ShaderNodeCombineColor')
    for i, v in enumerate((wide.outputs['AO'], r, mt)):
        N.put(pack.inputs[i], v)
    N.link(pack.outputs[0], orm.inputs[0])
    if glow > 10:
        # a bare bulb has a lamp inside it: its glass must let that lamp's light out
        clear = N.new('ShaderNodeBsdfTransparent')
        ray = N.new('ShaderNodeLightPath')
        for face in (full, cl):
            mix = N.new('ShaderNodeMixShader', name=f'{face.name}-out')
            N.link(ray.outputs['Is Shadow Ray'], mix.inputs[0])
            N.link(face.outputs[0], mix.inputs[1])
            N.link(clear.outputs[0], mix.inputs[2])
    N.new('ShaderNodeOutputMaterial', name='out')
    ALL[name] = m
    use(m, 'full')
    return m


def N_combine(N, v):
    n = N.new('ShaderNodeCombineColor')
    for s in n.inputs:
        N.put(s, v)
    return n.outputs[0]


def use(m, face):
    t = m.node_tree
    t.links.new((t.nodes.get(f'{face}-out') or t.nodes[face]).outputs[0], t.nodes['out'].inputs['Surface'])


def show(face):
    for m in ALL.values():
        use(m, face)


def deg(*a):
    return tuple(math.radians(x) for x in a)
