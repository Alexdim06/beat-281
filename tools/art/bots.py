"""blender -b -P tools/art/bots.py -- <out dir> [name]: the training robots. Invented design, machines only, no people."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from kit import *
args = sys.argv[sys.argv.index('--') + 1:]; out, only = args[0], args[1:]

def bot(team, pose, legs=False):
    """Waist-up robot. The origin is the centre of the hit circle (radius 1). Faces -y. pose: aim, lean, hit, hands"""
    col = CYAN if team else ORANGE
    paint = mat('paint', (.30, .40, .46) if team else (.36, .085, .016), .38, .15, bump=.06, scale=14, wear=.7, coat=.35)
    under = mat('under', (.022, .025, .03), .6, .2, bump=.2, scale=30); metal = mat('metal', (.09, .1, .115), .34, .8, bump=.1, scale=20, wear=.5); steel = mat('steel', (.32, .33, .35), .25, 1)
    lit = mat('lit', col, emit=col, power=5); soft = mat('soft', col, emit=col, power=2.2)
    root = empty(); torso = empty((0, 0, -.55), root); head = empty((0, 0, -.1), root); head.scale = (1.16,) * 3
    # torso
    box((0, .02, -.32), (1.12, .62, .95), under, torso, r=.16, taper=(1.12, 1)); limb((0, .05, .3), (0, .02, .62), .16, under, torso)
    for i in range(3): ring((0, .04, .34 + i * .07), .165, .022, metal, torso)
    plate([(-.46, .26), (.46, .26), (.56, .05), (.4, -.42), (.14, -.56), (-.14, -.56), (-.4, -.42), (-.56, .05)], .2, paint, torso, (0, -.32, 0), (-.1, 0, 0), .05)
    plate([(-.2, .14), (.2, .14), (.12, -.3), (-.12, -.3)], .08, metal, torso, (0, -.45, .02), (-.1, 0, 0), .025)
    if team: box((0, -.51, -.05), (.08, .03, .26), lit, torso, r=.01); box((0, -.51, -.05), (.26, .03, .08), lit, torso, r=.01)
    else: plate([(-.1, .08), (0, .0), (.1, .08), (.1, 0), (0, -.09), (-.1, 0)], .03, lit, torso, (0, -.5, -.03), r=.004)
    for s in (-1, 1):
        box((s * .33, -.42, .12), (.12, .06, .035), steel, torso, r=.01); box((s * .3, -.44, -.2), (.1, .05, .012), soft, torso, r=.003)
        cyl((s * .2, .12, .28), (s * .5, .1, .2), .1, metal, torso)
    for i in range(3): box((-.3 + i * .3, -.34, -.86), (.24, .2, .36), metal, torso, r=.04)
    box((0, 0, -1.25), (1.0, .55, .7), under, torso, r=.12); box((0, -.28, -.62), (1.06, .1, .1), under, torso, r=.03)
    # head
    if team:
        ball((0, 0, .36), (.36, .4, .4), paint, head); cyl((0, .02, -.12), (0, .02, .1), .2, metal, head, .24, edge=.03)
        box((0, -.31, .36), (.54, .2, .26), mat('visor', (.004, .006, .009), .06, coat=1), head, r=.09); box((0, -.415, .37), (.36, .02, .055), lit, head, r=.01)
        ring((0, .02, .36), .385, .02, steel, head, (0, math.pi / 2, 0))
    else:
        box((0, .04, .42), (.62, .72, .5), paint, head, r=.12, taper=(.72, .78)); box((0, -.06, .665), (.12, .52, .07), metal, head, r=.03)
        plate([(-.3, .13), (.3, .13), (.33, .0), (.2, -.16), (-.2, -.16), (-.33, .0)], .16, mat('visor', (.004, .006, .009), .06, coat=1), head, (0, -.32, .37), r=.04)
        for s in (-1, 1): plate([(0, -.045), (s * .23, .07), (s * .25, .0), (0, -.115)], .03, lit, head, (0, -.41, .4), r=.004)
        plate([(-.21, .1), (.21, .1), (.13, -.16), (-.13, -.16)], .2, metal, head, (0, -.27, .12), (.1, 0, 0), .03)
        for i in range(3): box((-.07 + i * .07, -.385, .09), (.025, .02, .12), under, head, r=.004)
        cyl((.33, .06, .5), (.37, .1, 1.02), .014, steel, head, seg=12, edge=0); ball((.37, .1, 1.03), .028, lit, head)
    for s in (-1, 1): cyl((s * .29, .02, .32), (s * .39, .02, .32), .13, metal, head); cyl((s * .385, .02, .32), (s * .4, .02, .32), .07, soft, head)
    # arms
    def arm(s, elbow, hand):
        a = Vector((s * .72, .04, .1)); e, h = Vector(elbow), Vector(hand)
        ball(a, .2, metal, torso); o = ball(a + Vector((s * .06, -.02, .06)), (.245, .27, .2), paint, torso); box(a + Vector((s * .1, -.24, .02)), (.2, .06, .03), soft, torso, r=.008)
        limb(a, e, .105, under, torso); cyl(a.lerp(e, .35), a.lerp(e, .85), .14, metal, torso, .125, edge=.03); ball(e, .135, steel, torso)
        limb(e, h, .09, under, torso); cyl(e.lerp(h, .15), e.lerp(h, .8), .15, paint, torso, .115, edge=.035)
        return h
    if team: # open hands, clearly unarmed
        for s in (-1, 1):
            h = arm(s, (s * .98, -.2, -.42), (s * 1.0, -.42, .35)); box(h + Vector((0, 0, .13)), (.2, .08, .22), metal, torso, r=.03)
            for i in range(4): limb(h + Vector((-.075 + i * .05, 0, .24)), h + Vector((-.1 + i * .067, -.02, .44)), .024, steel, torso)
            limb(h + Vector((-s * .1, 0, .1)), h + Vector((-s * .2, -.02, .24)), .026, steel, torso); cyl(h + Vector((0, -.045, .13)), h + Vector((0, -.055, .13)), .06, lit, torso, edge=.003)
    else:
        g = empty((-.12, -.62, .02), torso); g.scale = (1.12,) * 3; g.rotation_euler = (math.radians(3), math.radians(8), math.radians(180 + 24)); rifle(g, ORANGE, 8)
        arm(-1, (-.92, -.3, -.42), (-.16, -.6, -.1)); arm(1, (.86, -.62, -.36), (.18, -1.3, .1))
        for p in ((-.16, -.62, -.06), (.2, -1.34, .14)): box(p, (.17, .17, .2), metal, torso, (0, 0, .4), r=.05)
    if pose == 'lean': root.rotation_euler = (0, math.radians(-11), math.radians(-14)); head.rotation_euler = (0, math.radians(8), math.radians(8))
    if pose == 'hit': root.rotation_euler = (math.radians(-24), math.radians(13), math.radians(18)); head.rotation_euler = (math.radians(-20), math.radians(14), 0)
    if legs: # the title screen shows the whole machine
        box((0, .0, -2.12), (.92, .58, .34), paint, root, r=.1, taper=(1.1, 1)); box((0, -.27, -1.98), (1.0, .1, .12), metal, root, r=.03); box((0, -.33, -1.98), (.2, .06, .15), lit, root, r=.02)
        for s in (-1, 1):
            hip, knee, foot = Vector((s * .33, 0, -2.25)), Vector((s * .47, -.12, -3.25)), Vector((s * .56, .06, -4.3))
            ball(hip, .2, metal, root); limb(hip, knee, .15, under, root); cyl(hip.lerp(knee, .22), hip.lerp(knee, .82), .25, paint, root, .2, edge=.05); box(hip.lerp(knee, .5) + Vector((s * .22, -.02, 0)), (.1, .26, .36), metal, root, r=.03)
            ball(knee, .19, steel, root); box(knee + Vector((0, -.16, .02)), (.27, .14, .3), paint, root, (.15, 0, 0), r=.05); box(knee + Vector((0, -.24, .04)), (.12, .02, .035), soft, root, r=.005)
            limb(knee, foot, .12, under, root); cyl(knee.lerp(foot, .2), knee.lerp(foot, .85), .21, paint, root, .16, edge=.05); box(knee.lerp(foot, .55) + Vector((0, -.19, 0)), (.16, .06, .5), metal, root, r=.02)
            box(foot + Vector((s * .02, -.16, -.12)), (.36, .74, .24), metal, root, r=.08, taper=(.8, .62)); box(foot + Vector((s * .02, -.17, -.25)), (.4, .8, .08), under, root, r=.03)
    bot.head = head
    return col

def light(col):
    area((-2.4, -3.2, 2.6), (0, 0, 0), 1.3, 300, (.75, .87, 1)); area((2.8, -1.8, .6), (0, 0, 0), 1.2, 130, AMBER); area((1.6, 2.6, 2.2), (0, 0, .2), 1.6, 420, col); area((-2.4, 2.2, 1.2), (0, 0, .2), 1.6, 260, (.5, .75, 1))

# 640 px = 4.0 units; the hit circle's centre is at 40 % of the height
for name, team, pose in (('aim', 0, 'aim'), ('lean', 0, 'lean'), ('hit', 0, 'hit'), ('mate', 1, 'hands')):
    if only and name not in only: continue
    reset(640, 640, 128); world((.10, .16, .24), .45); light(bot(team, pose))
    camera((0, -13, -.4), (0, 0, -.4), 2 * math.atan(2 / 13)); shoot(f'{out}/bot_{name}.png')
if not only or 'hero' in only: # title screen: one full-length body, and 36 pictures of just the head so it can follow the cursor smoothly
    H = 1950; reset(1000, H, 160); world((.08, .13, .2), .35); light(bot(0, 'aim', True)); area((-3, 1.5, .5), (0, 0, .2), .8, 260, CYAN); area((-2.2, -3.4, -2.4), (0, 0, -3.2), 1.4, 170, (.7, .85, 1)); area((2.4, 1.6, -3), (0, 0, -3.2), 1.2, 200, ORANGE)
    c = camera((-.9, -5.2, .15), (.02, -.1, -.12), .62); c.data.sensor_fit = 'HORIZONTAL'; c.data.angle = .62; c.data.shift_y = -(H - 1000) / 2000
    parts = [o for o in bpy.data.objects if o.parent == bot.head]
    for o in parts: o.visible_camera = False # it still throws its shadow on the shoulders
    shoot(f'{out}/body.png')
    for o in parts: o.visible_camera = True
    rd = bpy.context.scene.render; rd.use_border = rd.use_crop_to_border = True # the head's window: x 300-700, y 95-515
    rd.border_min_x, rd.border_max_x, rd.border_min_y, rd.border_max_y = .3, .7, 1 - 515 / H, 1 - 95 / H
    for i in [int(x) for x in only[1:]] or range(36): bot.head.rotation_euler = (0, 0, (i / 35 - .5) * 1.08); shoot(f'{out}/head{i:02d}.png')
