"""blender -b -P tools/art/props.py -- <drone|gun|tips> <out dir> [frame]. `tips` prints the muzzle position in every gun frame."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from kit import *
what, out = sys.argv[sys.argv.index('--') + 1:][:2]; only = sys.argv[sys.argv.index('--') + 3:]
frames = [int(x) for x in only]

def drone():
    """Hostile scout: 9 bank angles x 2 rotor phases. The lens light is drawn by the game, so it can turn green under fire."""
    reset(512, 512, 128); world((.10, .16, .24), .5)
    rig = empty(); shell = mat('shell', (.05, .058, .066), .38, .35, bump=.08, scale=30, wear=.6, coat=.3); trim = mat('trim', (.42, .115, .02), .42, .1, bump=.08, scale=30, wear=.6, coat=.2)
    dark = mat('dark', (.012, .013, .015), .5, .3, bump=.15, scale=60); steel = mat('steel', (.3, .31, .32), .25, 1); glow = mat('led', ORANGE, emit=ORANGE, power=9)
    ball((0, 0, 0), (.42, .56, .22), shell, rig); box((0, -.28, -.02), (.62, .3, .2), shell, rig, r=.08, taper=(.7, .8)); box((0, .02, .13), (.4, .72, .16), shell, rig, r=.07, taper=(.62, .7))
    plate([(-.27, -.08), (.27, -.08), (.35, .03), (.2, .12), (-.2, .12), (-.35, .03)], .22, trim, rig, (0, -.46, .05), r=.03)
    box((0, -.1, .225), (.12, .42, .03), dark, rig, r=.012)
    for i in range(5): box((0, .02 + i * .055, .242), (.17, .022, .02), dark, rig, r=.006)
    for s in (-1, 1):
        box((s * .25, -.5, .075), (.12, .05, .018), glow, rig, (0, -s * .35, 0), r=.006)
        cyl((s * .14, .3, .2), (s * .2, .46, .5), .009, steel, rig, seg=12, edge=0); ball((s * .2, .46, .5), .017, glow, rig)
    ball((0, -.5, -.1), .2, dark, rig); ring((0, -.6, -.1), .145, .026, steel, rig, (math.pi / 2, 0, 0)); ring((0, -.66, -.1), .105, .018, trim, rig, (math.pi / 2, 0, 0))
    ball((0, -.62, -.1), (.108, .08, .108), mat('glass', (.01, .012, .016), .04, coat=1), rig)
    for s in (-1, 1): # twin barrels under the nose
        cyl((s * .15, -.3, -.24), (s * .15, -.72, -.24), .034, dark, rig); cyl((s * .15, -.7, -.24), (s * .15, -.84, -.24), .021, steel, rig)
    box((0, -.3, -.24), (.38, .24, .09), shell, rig, r=.03)
    blades = []
    for sx in (-1, 1):
        for sy in (-1, 1):
            c = Vector((sx * .73, sy * .5, .1)); limb((sx * .3, sy * .26, .04), c + Vector((0, 0, -.05)), .055, shell, rig, .042); box((sx * .5, sy * .36, .08), (.18, .07, .04), trim, rig, (0, 0, math.atan2(sy * .24, sx * .43)), r=.015)
            ring(c, .37, .035, shell, rig); ring(c + Vector((0, 0, .032)), .37, .013, trim, rig); ring(c - Vector((0, 0, .03)), .365, .012, glow, rig)
            cyl(c - Vector((0, 0, .1)), c + Vector((0, 0, .07)), .06, dark, rig); ball(c + Vector((0, 0, .075)), (.05, .05, .03), steel, rig)
            for k in range(3): cyl(c, c + Vector((.35 * math.cos(k * 2.094 + .5), .35 * math.sin(k * 2.094 + .5), -.03)), .011, dark, rig, seg=12, edge=0)
            cyl(c + Vector((0, 0, .02)), c + Vector((0, 0, .023)), .345, mat('blur', (.55, .62, .7), .4, alpha=.13), rig, edge=0)
            e = empty(c + Vector((0, 0, .03)), rig); blades.append((e, sx * sy))
            for k in range(3): box((.18 * math.cos(k * 2.094), .18 * math.sin(k * 2.094), 0), (.32, .055, .008), mat('blade', (.25, .28, .3), .4, alpha=.45), e, (.25, 0, k * 2.094), r=0)
    area((-2.6, -3, 3.4), (0, 0, 0), 1.6, 330, (.72, .86, 1)); area((3, -1.6, .2), (0, 0, 0), 1.2, 150, AMBER); area((0, 3, 2.2), (0, 0, 0), 2.5, 420, (.45, .75, 1)); area((0, -2.5, -2.4), (0, 0, 0), 2, 40, ORANGE)
    camera((0, -6.2, .35), (0, 0, .02), .42)
    for i in frames or range(18):
        bank, phase = i // 2 - 4, i % 2
        rig.rotation_euler = (math.radians(20), math.radians(bank * 7), math.radians(-bank * 4))
        for e, d in blades: e.rotation_euler = (0, 0, d * (phase * 1.0 + .3))
        shoot(f'{out}/drone{i:02d}.png')

def gun(tips=False):
    """First-person weapon: 9 yaw angles, left to right."""
    reset(1100, 720, 128); world((.10, .16, .24), .45)
    rig = empty((.0, 0, 0)); g = empty((0, .35, 0), rig); rifle(g, CYAN, 7)
    sleeve = mat('sleeve', (.045, .055, .065), .85, bump=.8, scale=26); pad = mat('pad', (.09, .11, .12), .5, .1, bump=.1, scale=40, wear=.5); led = mat('band', CYAN, emit=CYAN, power=2.5)
    glove(g, (0, -.005, -.07), (.15, 0, 0), 1, 1); limb((.09, -.1, -.13), (.34, -.72, -.5), .075, sleeve, g, .11); box((.2, -.38, -.22), (.12, .26, .035), pad, g, (-.5, .4, -.38), r=.015)
    glove(g, (0, .66, .1), (0, 0, 0), .4, -1); limb((-.09, .58, .05), (-.52, -.3, -.5), .07, sleeve, g, .11); box((-.27, .25, -.1), (.12, .28, .035), pad, g, (-.5, -.4, .42), r=.015)
    for a, b in (((.13, -.19, -.18), (.137, -.206, -.19)), ((-.2, .36, -.1), (-.207, .346, -.11))): cyl(a, b, .083, led, g, edge=.002)
    area((-1.6, .2, 1.8), (0, .8, 0), .8, 34, (.62, .82, 1)); area((1.8, .9, .8), (0, .8, 0), .7, 26, AMBER); area((0, 2.6, 1.2), (0, .8, .1), 1.2, 30, (.5, .8, 1)); area((0, -.6, 1.2), (0, .6, 0), 1, 6)
    camera((-.13, -.62, .68), (-.13, 1.5, .1), 1.0)
    for i in frames or range(9):
        k = (i - 4) / 4; rig.rotation_euler = (math.radians(7), 0, math.radians(-k * 27)); rig.location = (.06 + .1 * k, 0, -.05)
        if tips:
            from bpy_extras.object_utils import world_to_camera_view as view
            bpy.context.view_layer.update(); q = view(bpy.context.scene, bpy.context.scene.camera, g.matrix_world @ Vector((0, 1.4, .14))); print('TIP', [round(q.x, 3), round(1 - q.y, 3)])
        else: shoot(f'{out}/gun{i}.png')

{'drone': drone, 'gun': gun, 'tips': lambda: gun(True)}[what]()
