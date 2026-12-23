"""Shared Blender helpers for the Beat 281 art. Everything is modelled here in code: no downloaded models or textures."""
import math, sys, bpy
from mathutils import Vector, Matrix, Euler

ORANGE, CYAN, GREEN, AMBER = (1.0, .22, .03), (.02, .72, 1.0), (.05, 1.0, .25), (1.0, .55, .2)
MATS = {}

def reset(w, h, samples=96, clear=True):
    bpy.ops.wm.read_factory_settings(use_empty=True); MATS.clear()
    s = bpy.context.scene; r = s.render
    r.engine = 'CYCLES'; r.resolution_x, r.resolution_y, r.resolution_percentage = w, h, 100
    r.film_transparent = clear; r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA' if clear else 'RGB'
    c = s.cycles; c.samples = samples; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.max_bounces = 8; c.sample_clamp_indirect = 4
    try:
        p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'METAL'; p.get_devices()
        for d in p.devices: d.use = True
        c.device = 'GPU'
    except Exception as e: print('CPU render:', e)
    s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast'
    s.world = bpy.data.worlds.new('w'); s.world.use_nodes = True
    return s

def world(col, k):
    n = bpy.context.scene.world.node_tree.nodes['Background']; n.inputs[0].default_value = (*col, 1); n.inputs[1].default_value = k

def mat(name, col=(.1, .1, .1), rough=.5, metal=0., emit=None, power=0., bump=.0, scale=8., wear=0., alpha=1., coat=0.):
    """Painted metal, plastic, cloth or light. `wear` scuffs the paint, `bump` adds fine relief."""
    if name in MATS: return MATS[name]
    m = bpy.data.materials.new(name); m.use_nodes = True; MATS[name] = m
    t = m.node_tree; N, L = t.nodes, t.links; p = N['Principled BSDF']
    p.inputs['Base Color'].default_value = (*col, 1); p.inputs['Roughness'].default_value = rough; p.inputs['Metallic'].default_value = metal
    p.inputs['Alpha'].default_value = alpha; p.inputs['Coat Weight'].default_value = coat
    if emit: p.inputs['Emission Color'].default_value = (*emit, 1); p.inputs['Emission Strength'].default_value = power
    if bump or wear:
        co = N.new('ShaderNodeTexCoord'); no = N.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = scale; no.inputs['Detail'].default_value = 10
        no.inputs['Roughness'].default_value = .65; L.new(co.outputs['Object'], no.inputs['Vector'])
        if bump:
            b = N.new('ShaderNodeBump'); b.inputs['Strength'].default_value = bump; b.inputs['Distance'].default_value = .02
            L.new(no.outputs['Fac'], b.inputs['Height']); L.new(b.outputs['Normal'], p.inputs['Normal'])
        rr = N.new('ShaderNodeMapRange'); rr.inputs['From Min'].default_value = .3; rr.inputs['From Max'].default_value = .7
        rr.inputs['To Min'].default_value = max(.05, rough - .16); rr.inputs['To Max'].default_value = min(1, rough + .18)
        L.new(no.outputs['Fac'], rr.inputs['Value']); L.new(rr.outputs['Result'], p.inputs['Roughness'])
        if wear:
            geo = N.new('ShaderNodeNewGeometry'); e = N.new('ShaderNodeMapRange')
            e.inputs['From Min'].default_value = .52; e.inputs['From Max'].default_value = .6 ; L.new(geo.outputs['Pointiness'], e.inputs['Value'])
            mu = N.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; L.new(e.outputs['Result'], mu.inputs[0]); L.new(no.outputs['Fac'], mu.inputs[1])
            mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.inputs['A'].default_value = (*col, 1)
            mx.inputs['B'].default_value = (*[min(1, c * 2.2 + wear * .3) for c in col], 1)
            L.new(mu.outputs[0], mx.inputs['Factor']); L.new(mx.outputs['Result'], p.inputs['Base Color'])
    return m

def _done(o, m, par, smooth=True):
    o.data.materials.append(m)
    if smooth:
        for f in o.data.polygons: f.use_smooth = True
    if par: o.parent = par
    return o

def bevel(o, w, seg=3):
    b = o.modifiers.new('b', 'BEVEL'); b.width = w; b.segments = seg; b.limit_method = 'ANGLE'; b.angle_limit = .6; b.harden_normals = True
    return o

def box(at, size, m, par=None, rot=(0, 0, 0), r=.02, taper=None):
    """`taper` = (x, y) scale of the top face."""
    bpy.ops.mesh.primitive_cube_add(size=1, location=at, rotation=rot); o = bpy.context.object
    for v in o.data.vertices:
        v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
        if taper and v.co.z > 0: v.co.x *= taper[0]; v.co.y *= taper[1]
    if r: bevel(o, min(r, min(size) * .45))
    return _done(o, m, par)

def cyl(a, b, r, m, par=None, r2=None, seg=40, edge=.01):
    a, b = Vector(a), Vector(b); d = b - a
    bpy.ops.mesh.primitive_cone_add(vertices=seg, radius1=r, radius2=r if r2 is None else r2, depth=d.length, location=(a + b) / 2,
        rotation=d.to_track_quat('Z', 'Y').to_euler())
    o = bpy.context.object
    if edge: bevel(o, edge, 2)
    return _done(o, m, par)

def ball(at, size, m, par=None, rot=(0, 0, 0)):
    size = (size,) * 3 if isinstance(size, (int, float)) else size
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=28, radius=1, location=at, rotation=rot); o = bpy.context.object
    for v in o.data.vertices: v.co = Vector(v.co[i] * size[i] for i in range(3))
    return _done(o, m, par)

def limb(a, b, r, m, par=None, r2=None):
    cyl(a, b, r, m, par, r2, edge=0); ball(a, r, m, par); ball(b, r if r2 is None else r2, m, par)

def ring(at, R, r, m, par=None, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=72, minor_segments=16, location=at, rotation=rot)
    return _done(bpy.context.object, m, par)

def plate(pts, depth, m, par=None, at=(0, 0, 0), rot=(0, 0, 0), r=.015):
    """Extruded outline. Points are (x, z); the thickness runs along y."""
    n = len(pts); v = [(x, -depth / 2, z) for x, z in pts] + [(x, depth / 2, z) for x, z in pts]
    f = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)]
    me = bpy.data.meshes.new('p'); me.from_pydata(v, [], f); me.validate(); me.update()
    o = bpy.data.objects.new('p', me); bpy.context.collection.objects.link(o); o.location = at; o.rotation_euler = rot
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT')
    if r: bevel(o, r)
    return _done(o, m, par)

def empty(at=(0, 0, 0), par=None):
    o = bpy.data.objects.new('e', None); bpy.context.collection.objects.link(o); o.location = at
    if par: o.parent = par
    return o

def area(at, look, size, power, col=(1, 1, 1)):
    d = bpy.data.lights.new('a', 'AREA'); d.size = size; d.energy = power; d.color = col
    o = bpy.data.objects.new('a', d); bpy.context.collection.objects.link(o); o.location = at
    o.rotation_euler = (Vector(look) - Vector(at)).to_track_quat('-Z', 'Y').to_euler(); return o

def point(at, power, col=(1, 1, 1), size=.1):
    d = bpy.data.lights.new('p', 'POINT'); d.energy = power; d.color = col; d.shadow_soft_size = size
    o = bpy.data.objects.new('p', d); bpy.context.collection.objects.link(o); o.location = at; return o

def camera(at, look, fov=None, ortho=None):
    d = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', d); bpy.context.collection.objects.link(o); o.location = at
    o.rotation_euler = (Vector(look) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
    if ortho: d.type = 'ORTHO'; d.ortho_scale = ortho
    else: d.angle = fov
    bpy.context.scene.camera = o; return o

def shoot(path):
    bpy.context.scene.render.filepath = path; bpy.ops.render.render(write_still=True)

def rifle(par, accent=CYAN, glow=6, view=False):
    """An invented carbine. Muzzle points to +y, up is +z, grip at the origin. About 1.5 units long.
    `view` = the player's own copy: hands instead of a foregrip, and the stock folded away so it never hides them."""
    body = mat('gun', (.035, .04, .047), .42, .55, bump=.12, scale=40, wear=.5); poly = mat('poly', (.018, .02, .023), .62, 0, bump=.25, scale=90)
    steel = mat('steel', (.16, .17, .18), .28, 1, bump=.08, scale=60); tan = mat('panel', (.16, .19, .2), .5, .2, bump=.1, scale=50, wear=.5)
    light = mat('accent' + str(accent), accent, .3, emit=accent, power=glow)
    box((0, .12, .13), (.115, .62, .15), body, par, r=.022)                       # receiver
    plate([(-.18, -.075), (.36, -.075), (.43, .0), (.43, .075), (-.18, .075)], .128, tan, par, (0, .1, .13), (0, 0, math.pi / 2), .014)
    box((0, .12, .218), (.05, .74, .03), body, par, r=.006)                       # top rail
    for i in range(18): box((0, -.2 + i * .04, .239), (.058, .02, .017), body, par, r=.003)
    box((0, .72, .14), (.1, .62, .115), poly, par, r=.026)                        # handguard
    for s in (-1, 1):
        for i in range(5): box((s * .049, .5 + i * .105, .15), (.012, .066, .036), mat('slot', (.004, .004, .005), .8), par, r=.005)
        box((s * .054, .74, .108), (.007, .5, .011), light, par, r=.002)
        for y in (-.1, .06, .3): cyl((s * .06, y, .1), (s * .071, y, .1), .013, steel, par, edge=.003, seg=20)
    box((0, .78, .212), (.045, .46, .024), body, par, r=.005)
    for i in range(11): box((0, .58 + i * .042, .229), (.052, .021, .015), body, par, r=.003)
    cyl((0, 1.0, .14), (0, 1.2, .14), .021, steel, par); cyl((0, 1.14, .14), (0, 1.4, .14), .043, body, par, edge=.012)
    for i in range(4): ring((0, 1.19 + i * .05, .14), .043, .0045, steel, par, (math.pi / 2, 0, 0))
    cyl((0, 1.399, .14), (0, 1.402, .14), .02, mat('hole', (0, 0, 0), 1), par, edge=0)
    plate([(-.035, 0), (.05, 0), (.02, -.27), (-.075, -.25)], .075, poly, par, (0, 0, .06), (0, 0, math.pi / 2), .022)       # grip
    plate([(-.05, .02), (.055, .02), (.09, -.2), (.12, -.38), (.01, -.4), (-.02, -.2)], .062, tan, par, (0, .27, .06), (0, 0, math.pi / 2), .014)  # magazine
    ring((0, .12, .045), .055, .009, body, par, (0, math.pi / 2, 0))
    box((0, -.34, .13) if not view else (0, -.2, .12), (.05, .32, .06) if not view else (.085, .05, .11), body, par, r=.016)                       # stock
    if not view: plate([(-.62, -.13), (-.54, -.15), (-.3, .0), (-.3, .1), (-.62, .1)], .075, poly, par, (0, 0, .12), (0, 0, math.pi / 2), .022)
    # holographic sight: a hood around a glass pane, its reticle on the line of the barrel
    box((0, .14, .258), (.075, .2, .03), body, par, r=.008); box((0, .14, .285), (.1, .17, .034), tan, par, r=.01)
    for q in (-1, 1): box((q * .06, .17, .345), (.014, .1, .11), body, par, r=.005); box((q * .072, .13, .285), (.02, .04, .022), steel, par, r=.005)
    box((0, .17, .403), (.134, .1, .014), body, par, r=.005); box((0, .185, .346), (.108, .006, .1), mat('lens', (.05, .3, .36), .05, alpha=.14, coat=1), par, r=0)
    red = mat('dot', (1, .1, .02), emit=(1, .1, .02), power=22); ring((0, .18, .346), .03, .0028, red, par, (math.pi / 2, 0, 0)); ball((0, .18, .346), .0052, red, par)
    for x, z in ((.037, 0), (-.037, 0), (0, .037), (0, -.037)): box((x, .18, .346 + z), (.012 if x else .004, .003, .004 if x else .012), red, par, r=0)
    if not view: cyl((0, .7, .08), (0, .7, -.08), .028, poly, par, .024)                       # foregrip
    return light

def hands(par, accent=CYAN):
    """Both gloved hands on the rifle: the right one around the grip, the left one under the handguard, thumb over the side."""
    g = mat('glovecloth', (.13, .15, .165), .8, 0, bump=.45, scale=60); hard = mat('gloveplate', (.42, .16, .04), .4, .15, bump=.08, scale=40, wear=.6); palm = mat('glovepalm', (.03, .034, .04), .85, 0, bump=.5, scale=80)
    sleeve = mat('sleeve', (.05, .066, .08), .85, 0, bump=.7, scale=24); led = mat('band', accent, emit=accent, power=3)
    def finger(pts, r, plates=True):
        for i, (a, b) in enumerate(zip(pts, pts[1:])):
            limb(a, b, r * (1 - .06 * i), g, par, r * (.94 - .06 * i))
        if plates: a, b = Vector(pts[-2]), Vector(pts[-1]); m = a.lerp(b, .45); box(m + Vector((-.6 * r if m.x < 0 else .6 * r, 0, .25 * r)), (r * 1.1, (b - a).length * .55, r * 1.25), hard, par, r=.008)
    def arm(wrist, elbow, r):
        w, e = Vector(wrist), Vector(elbow); limb(w, e, r, sleeve, par, r * 1.5); cyl(w.lerp(e, .06), w.lerp(e, .14), r * 1.2, palm, par, r * 1.24, edge=.012); cyl(w.lerp(e, .15), w.lerp(e, .165), r * 1.25, led, par, edge=.002)
        for k in (.32, .46): cyl(w.lerp(e, k), w.lerp(e, k + .02), r * (1.12 + k * .55), palm, par, edge=.004)
    # right hand
    box((.062, -.03, -.045), (.066, .16, .185), g, par, (.2, 0, 0), r=.03); box((.098, -.03, -.03), (.02, .12, .12), hard, par, (.2, 0, 0), r=.01)
    ball((.02, -.085, .0), (.055, .05, .075), g, par)
    for i in range(3):
        z = -.018 - i * .056; y = .012 + z * .2; finger([(.066, y + .02, z), (.05, y + .083, z), (-.04, y + .088, z - .004), (-.066, y + .012, z - .01)], .0275)
    finger([(.07, .03, .035), (.072, .11, .045), (.03, .135, .035)], .0235, False)
    finger([(.02, -.085, .045), (-.05, -.055, .06), (-.074, .045, .048)], .0275)
    arm((.06, -.13, -.075), (.36, -1.25, -.62), .068)
    # left hand
    box((-.09, .56, .065), (.07, .22, .16), g, par, (0, .3, 0), r=.034); box((-.127, .56, .085), (.022, .13, .09), hard, par, (0, .3, 0), r=.01)
    for i in range(4):
        y = .485 + i * .054; finger([(-.07, y, .015), (-.02, y + .006, -.002), (.055, y + .008, .03), (.078, y + .006, .11)], .028)
        ball((-.088, y, .012), (.03, .027, .026), hard, par)
    finger([(-.1, .47, .11), (-.092, .56, .17), (-.066, .66, .19)], .031)
    arm((-.11, .43, .02), (-.66, -.62, -.56), .068)
