"""blender -b -P tools/art/scene.py -- <out dir> [width]: the night compound behind the game.
1 unit = 100 field pixels and the wall stands at y = 0, so painted windows land exactly on WINDOWS in app/game/phases.ts."""
import os, sys, random
sys.path.insert(0, os.path.dirname(__file__))
from kit import *
args = sys.argv[sys.argv.index('--') + 1:]; out = args[0]; W = int(args[1]) if len(args) > 1 else 3840
random.seed(281); R = random.uniform
reset(W, W * 9 // 16, 220, clear=False); world((.05, .09, .16), .5); bpy.context.scene.view_settings.exposure = .35
ROWS, COLS, TOP, SILL, HW = (125, 350, 575), (160, 480, 800, 1120, 1440), 1.0, .84, 1.03
X = lambda x: (x - 800) / 100
Z = lambda y: (450 - y) / 100

def concrete(name, col, streak=.5):
    m = mat(name, col, .8, 0); t = m.node_tree; N, L = t.nodes, t.links; p = N['Principled BSDF']
    co = N.new('ShaderNodeTexCoord'); big = N.new('ShaderNodeTexNoise'); big.inputs['Scale'].default_value = .55; big.inputs['Detail'].default_value = 12; big.inputs['Roughness'].default_value = .7
    mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (5, 5, .35); run = N.new('ShaderNodeTexNoise'); run.inputs['Scale'].default_value = 1; run.inputs['Detail'].default_value = 8
    fine = N.new('ShaderNodeTexNoise'); fine.inputs['Scale'].default_value = 22; fine.inputs['Detail'].default_value = 12
    L.new(co.outputs['Object'], big.inputs['Vector']); L.new(co.outputs['Object'], mp.inputs['Vector']); L.new(mp.outputs['Vector'], run.inputs['Vector']); L.new(co.outputs['Object'], fine.inputs['Vector'])
    a = N.new('ShaderNodeMix'); a.data_type = 'RGBA'; a.inputs['A'].default_value = (*[c * .42 for c in col], 1); a.inputs['B'].default_value = (*[c * 1.45 for c in col], 1)
    r1 = N.new('ShaderNodeMapRange'); r1.inputs['From Min'].default_value = .3; r1.inputs['From Max'].default_value = .7; L.new(big.outputs['Fac'], r1.inputs['Value']); L.new(r1.outputs['Result'], a.inputs['Factor'])
    b = N.new('ShaderNodeMix'); b.data_type = 'RGBA'; b.blend_type = 'MULTIPLY'; b.inputs['Factor'].default_value = streak
    ramp = N.new('ShaderNodeMapRange'); ramp.inputs['From Min'].default_value = .35; ramp.inputs['From Max'].default_value = .6; L.new(run.outputs['Fac'], ramp.inputs['Value'])
    L.new(a.outputs['Result'], b.inputs['A']); L.new(ramp.outputs['Result'], b.inputs['B']); L.new(b.outputs['Result'], p.inputs['Base Color'])
    bu = N.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = .5; bu.inputs['Distance'].default_value = .02; L.new(fine.outputs['Fac'], bu.inputs['Height']); L.new(bu.outputs['Normal'], p.inputs['Normal'])
    return m

wall = concrete('wall', (.16, .185, .215)); trim = concrete('trimc', (.24, .27, .3), .35); rust = mat('rust', (.13, .055, .03), .8, .4, bump=.5, scale=12, wear=.4)
frame = mat('frame', (.03, .036, .042), .45, .6, bump=.1, scale=20, wear=.4); dark = mat('dark', (.012, .014, .017), .7); pipe = mat('pipe', (.1, .12, .14), .4, .8, bump=.15, scale=14, wear=.5)
teal = mat('teal', (.02, .16, .19), .55, .1, bump=.25, scale=10, wear=.9); glass = mat('pane', (.02, .03, .04), .05, alpha=.10, coat=1)

# wall with real openings: strips between windows
xs = [-14.5] + [v for c in COLS for v in (X(c) - HW, X(c) + HW)] + [14.5]
zs = [Z(-330)] + [v for r in ROWS for v in (Z(r) + TOP, Z(r) - SILL)] + [Z(722)]
for i in range(0, len(xs), 2): box(((xs[i] + xs[i + 1]) / 2, .2, (zs[0] + zs[-1]) / 2), (xs[i + 1] - xs[i], .4, zs[0] - zs[-1]), wall, r=.012)
for i in range(0, len(zs), 2):
    for c in COLS: box((X(c), .2, (zs[i] + zs[i + 1]) / 2), (2 * HW, .4, zs[i] - zs[i + 1]), wall, r=0)
for z in (Z(236), Z(461), Z(12) + .07): box((0, -.03, z + .02), (29, .1, .055), trim, r=.015)   # string courses
for x in (-12.2, 12.2): box((x, -.02, 1), (.5, .12, 8), trim, r=.02)
box((0, -.012, Z(695)), (29, .06, .5), teal, r=.01)
# fifteen different rooms. Every maker gets the room's centre x and its floor z; the back wall is at y = 3.05 and the room is 2.4 wide, 1.85 high.
P = lambda name, col, rough=.6, metal=.1, **k: mat(name, col, rough, metal, **k)
def led(name, col, power=9): return mat('led' + name, col, emit=col, power=power)
WOOD, METAL, WHITE, BLACK = (.2, .1, .045), (.12, .14, .16), (.5, .5, .47), (.012, .013, .016)
def shelf(x, z, w, y=2.8, m=None): box((x, y, z), (w, .42, .035), m or P('shelfm', METAL, .4, .7), r=.006)
def screen(x, z, w, h, col, y=2.7, power=.55):
    """A monitor with a little range drawn on it: ground, two targets, a sight."""
    box((x, y, z), (w + .05, .05, h + .05), P('bezel', BLACK), r=.01); box((x, y - .03, z), (w, .01, h), led(str(col), col, power), r=0); hi = led('hi' + str(col), tuple(min(1, c + .35) for c in col), 3.2)
    box((x, y - .037, z - h * .36), (w, .004, h * .28), led('lo' + str(col), tuple(c * .4 for c in col), .5), r=0)
    for dx, dz in ((-.28, -.08), (.26, .02)): box((x + dx * w, y - .04, z + dz * h), (w * .09, .004, h * .26), hi, r=0)
    ring((x, y - .042, z + h * .1), h * .15, h * .02, hi, rot=(math.pi / 2, 0, 0))
def legs(x, f, w, h, y=2.65): 
    for s in (-1, 1): box((x + s * w / 2, y, f + h / 2), (.05, .4, h), P('leg', BLACK), r=.008)

def servers(x, f):
    for i in range(3):
        cx = x - .72 + i * .72; box((cx, 2.75, f + .75), (.62, .5, 1.5), P('rack', (.02, .023, .028), .4, .6), r=.02)
        for j in range(9):
            box((cx, 2.49, f + .16 + j * .15), (.54, .02, .11), P('blade', (.05, .06, .07), .35, .7), r=.005)
            for k in range(3): box((cx - .2 + k * .06, 2.475, f + .16 + j * .15), (.028, .01, .028), led('gn' if (i + j + k) % 4 else 'rd', (.05, 1, .35) if (i + j + k) % 4 else (1, .12, .05), 14), r=0)
def gaming(x, f):
    box((x, 2.6, f + .55), (1.9, .6, .06), P('desk', (.03, .03, .035)), r=.01); legs(x, f, 1.7, .55)
    screen(x - .42, f + .92, .72, .42, (.15, .45, 1)); screen(x + .42, f + .92, .72, .42, (.8, .12, .9))
    box((x - .3, 2.4, f + .6), (.5, .16, .03), led('kb', (.9, .2, .7), 1.6), r=.005); box((x + .82, 2.6, f + .28), (.22, .5, .5), P('pc', BLACK, .2), r=.01); ring((x + .82, 2.34, f + .3), .07, .012, led('fan', (.1, .9, 1), 10), rot=(math.pi / 2, 0, 0))
    box((x - .95, 3.02, f + 1.45), (.06, .04, .6), led('strip', (.9, .15, .8), 9), r=0); box((x + .95, 3.02, f + 1.45), (.06, .04, .6), led('strip2', (.1, .8, 1), 9), r=0)
def workshop(x, f):
    box((x, 2.6, f + .6), (2, .6, .1), P('bench', WOOD, .7, 0, bump=.4), r=.01); legs(x, f, 1.7, .55); box((x, 3.02, f + 1.25), (1.7, .04, .8), P('peg', (.24, .17, .09), .9, 0), r=.005)
    t, h = P('tool', (.35, .37, .4), .25, 1), P('hand', (.55, .05, .02), .5, 0)
    for i in range(6): cyl((x - .7 + i * .28, 2.95, f + 1.05), (x - .7 + i * .28, 2.95, f + 1.22), .035, h, edge=.005); cyl((x - .7 + i * .28, 2.95, f + 1.22), (x - .7 + i * .28, 2.95, f + 1.42), .016, t, edge=0); box((x - .7 + i * .28, 2.95, f + 1.45), (.13 if i % 2 else .05, .03, .06), t, r=.008)
    box((x + .6, 2.55, f + .78), (.42, .3, .25), h, r=.03); cyl((x - .6, 2.5, f + .65), (x - .6, 2.5, f + .85), .1, t)
def kitchen(x, f):
    w = P('white', WHITE, .35, 0); box((x - .8, 2.7, f + .75), (.6, .6, 1.5), w, r=.04); box((x - .8, 2.39, f + 1.0), (.58, .02, .015), P('gap', BLACK), r=0); box((x - .58, 2.37, f + 1.18), (.03, .03, .26), P('st', (.4, .4, .42), .2, 1), r=.008)
    box((x + .35, 2.7, f + .35), (1.5, .6, .7), P('cab', (.05, .15, .15), .5, 0), r=.01); box((x + .35, 2.68, f + .72), (1.55, .64, .05), w, r=.008)
    for i in range(3): box((x - .13 + i * .48, 2.39, f + .35), (.45, .02, .6), P('door', (.07, .2, .2), .5, 0), r=.008)
    box((x + .4, 2.88, f + 1.42), (1.3, .3, .5), P('cab', (.05, .15, .15)), r=.01); cyl((x + .1, 2.6, f + .75), (x + .1, 2.6, f + .95), .11, P('pot', (.5, .05, .03), .3, .2)); cyl((x + .7, 2.6, f + .75), (x + .7, 2.6, f + .98), .07, P('st', (.4, .4, .42), .2, 1))
def library(x, f):
    for s in (-.6, .6): box((x + s, 2.95, f + .85), (1.14, .06, 1.7), P('case', WOOD, .7, 0, bump=.3), r=.005)
    for j in range(4):
        box((x, 2.8, f + .06 + j * .42), (2.3, .36, .04), P('case', WOOD, .7, 0), r=.005); bx = x - 1.1
        while bx < x + 1.05:
            w, h = R(.035, .08), R(.22, .33); c = random.choice(((.35, .05, .03), (.04, .13, .25), (.3, .2, .05), (.05, .2, .1), (.35, .32, .26)))
            if random.random() > .12: box((bx + w / 2, 2.76, f + .08 + j * .42 + h / 2), (w * .92, .22, h), P(f'book{c}', c, .7, 0), r=.004)
            bx += w
def lounge(x, f):
    c = P('sofa', (.28, .06, .04), .95, 0, bump=.6, scale=20); box((x - .1, 2.6, f + .24), (1.5, .6, .3), c, r=.07); box((x - .1, 2.85, f + .5), (1.5, .2, .6), c, r=.08)
    for s in (-1, 1): box((x - .1 + s * .78, 2.6, f + .32), (.2, .62, .46), c, r=.07)
    cyl((x + .95, 2.7, f), (x + .95, 2.7, f + 1.1), .015, P('leg', BLACK), edge=0); cyl((x + .95, 2.7, f + 1.0), (x + .95, 2.7, f + 1.28), .17, led('shade', (1, .6, .25), 2.2), r2=.1, edge=0)
    clouds(x - .1, f + 1.28, .95, .56)
def clouds(x, z, w, h):
    """A framed picture of the sky: original art, not a logo."""
    box((x, 3.02, z), (w + .1, .05, h + .1), P('pframe', (.5, .33, .1), .35, .7), r=.012)
    for i in range(6): box((x, 2.99, z - h / 2 + (i + .5) * h / 6), (w, .01, h / 6 + .001), led(f'sky{i}', ((1, .42, .2), (.9, .4, .4), (.5, .36, .6), (.2, .36, .72), (.08, .26, .62), (.04, .17, .46))[i], .55), r=0)
    m = led('cloud', (1, .93, .88), 1.0)
    for cx, cz, k in ((-.17, -.04, 1), (.25, .09, .62), (.2, -.17, .8)):
        for dx, dz, r in ((-.13, 0, .06), (-.05, .035, .085), (.05, .02, .07), (.13, -.005, .05)): ball((x + (cx + dx * k) * w, 2.983, z + (cz + dz * k) * h * 1.5), (r * k * w, .004, r * k * w), m)
def arcade(x, f):
    for i, (c, s) in enumerate((((.5, .04, .1), (1, .35, .1)), ((.05, .1, .45), (.1, .9, 1)), ((.35, .3, .03), (.4, 1, .2)))):
        cx = x - .74 + i * .74; m = P(f'cabi{i}', c, .4, .1, coat=.5); box((cx, 2.75, f + .75), (.6, .5, 1.5), m, r=.03); box((cx, 2.47, f + 1.38), (.54, .06, .18), led(f'mq{i}', s, 1.6), r=.01)
        screen(cx, f + 1.03, .42, .34, s, 2.48); box((cx, 2.4, f + .7), (.56, .24, .06), P('bezel', BLACK), r=.01, rot=(.25, 0, 0)); ball((cx - .12, 2.32, f + .78), .032, led('red', (1, .05, .03), 3)); cyl((cx - .12, 2.32, f + .7), (cx - .12, 2.32, f + .77), .008, P('st', (.4, .4, .42), .2, 1), edge=0)
def storage(x, f):
    for j in range(3): shelf(x, f + .1 + j * .58, 2.2)
    for s in (-1.08, 0, 1.08): box((x + s, 2.8, f + .85), (.04, .42, 1.7), P('shelfm', METAL, .4, .7), r=.004)
    for j in range(3):
        for i in range(4):
            w, h = R(.32, .48), R(.24, .42); box((x - .82 + i * .54, 2.75, f + .12 + j * .58 + h / 2), (w, .36, h), P(f'bx{(i + j) % 3}', ((.3, .19, .09), (.22, .13, .06), (.05, .12, .16))[(i + j) % 3], .85, 0), r=.012); box((x - .82 + i * .54, 2.565, f + .12 + j * .58 + h / 2), (.07, .005, h), P('tape', (.5, .42, .28), .5, 0), r=0)
def radio(x, f):
    box((x, 2.65, f + .3), (2, .6, .6), P('cons', (.06, .075, .07), .5, .4), r=.02); box((x, 2.55, f + .75), (2, .3, .35), P('cons', (.06, .075, .07)), r=.02, rot=(-.3, 0, 0))
    for i in range(7): cyl((x - .8 + i * .27, 2.42, f + .73), (x - .8 + i * .27, 2.36, f + .72), .055, P('dial', (.4, .38, .3), .4, .2), edge=.005); ball((x - .8 + i * .27, 2.44, f + .88), .022, led('am' if i % 3 else 'gn', (1, .5, .1) if i % 3 else (.05, 1, .35), 12))
    box((x + .1, 3.02, f + 1.4), (1.4, .03, .72), P('map', (.13, .2, .16), .9, 0), r=.004)
    for _ in range(9): ball((x + R(-.5, .7), 2.99, f + R(1.13, 1.68)), .024, led('pin', (1, .15, .05), 8))
    for k in range(4): ring((x - .2, 2.99, f + 1.38), .08 + k * .08, .005, led('pin2', (.2, 1, .7), 3), rot=(math.pi / 2, 0, 0))
def bunks(x, f):
    m = P('bedf', METAL, .4, .8)
    for s in (-1, 1): cyl((x + s * 1.02, 2.4, f), (x + s * 1.02, 2.4, f + 1.55), .03, m)
    for z in (.3, 1.05): box((x, 2.7, f + z), (2.05, .66, .06), m, r=.01); box((x, 2.7, f + z + .1), (1.95, .62, .15), P('matt', (.45, .43, .38), .95, 0, bump=.3), r=.05); box((x + .25, 2.66, f + z + .15), (1.4, .68, .12), P('blan', (.05, .14, .22), .95, 0, bump=.7), r=.05); box((x - .78, 2.66, f + z + .22), (.34, .42, .12), P('pill', WHITE, .9, 0), r=.05)
    for i in range(4): cyl((x + .72, 2.36, f + .28 + i * .22), (x + 1.02, 2.36, f + .28 + i * .22), .016, m, edge=0)
def garden(x, f):
    gl = led('grow', (.95, .25, .85), 5)
    for j in range(2):
        shelf(x, f + .28 + j * .8, 2.2); box((x, 2.75, f + .95 + j * .78), (1.9, .06, .03), gl, r=0)
        for i in range(5):
            cx = x - .86 + i * .43; cyl((cx, 2.7, f + .3 + j * .8), (cx, 2.7, f + .44 + j * .8), .08, P('clay', (.35, .12, .05), .85, 0), r2=.11, edge=.01)
            for k in range(9): a, q = k * 2.4, R(.1, .22); ball((cx + math.cos(a) * q * .6, 2.7 + math.sin(a) * q * .5, f + .5 + j * .8 + R(0, .22)), (.075, .03, .04), P(f'leaf{k % 2}', ((.04, .25, .06), (.08, .36, .1))[k % 2], .6, 0), rot=(R(-.6, .6), R(-.8, .8), a))
def lab(x, f):
    for i in range(3):
        cx, c = x - .7 + i * .7, ((.1, 1, .5), (.1, .7, 1), (.5, .3, 1))[i]; cyl((cx, 2.75, f), (cx, 2.75, f + .2), .27, P('base', METAL, .35, .8)); cyl((cx, 2.75, f + 1.35), (cx, 2.75, f + 1.55), .27, P('base', METAL, .35, .8))
        cyl((cx, 2.75, f + .2), (cx, 2.75, f + 1.35), .21, led(f'tank{i}', c, .4), edge=0); cyl((cx, 2.75, f + .2), (cx, 2.75, f + 1.35), .235, mat('glassy', (.5, .7, .75), .03, alpha=.18, coat=1), edge=0)
        for _ in range(8): ball((cx + R(-.13, .13), 2.53, f + R(.3, 1.25)), R(.012, .03), led(f'bub{i}', c, 7))
def lockers(x, f):
    for i in range(5):
        cx = x - .92 + i * .46; box((cx, 2.8, f + .82), (.44, .4, 1.64), P(f'lock{i % 2}', ((.04, .14, .26), (.05, .18, .32))[i % 2], .45, .3, bump=.1), r=.015)
        for k in range(4): box((cx, 2.595, f + 1.4 - k * .05), (.24, .01, .014), P('gap', BLACK), r=0)
        box((cx + .15, 2.58, f + .85), (.03, .03, .12), P('st', (.4, .4, .42), .2, 1), r=.006); box((cx, 2.595, f + 1.15), (.12, .008, .06), P('white', WHITE), r=0)
    box((x, 2.3, f + .22), (1.7, .28, .06), P('bench', WOOD, .7, 0, bump=.4), r=.01); legs(x, f, 1.4, .2, 2.3)
def laundry(x, f):
    for i in range(3):
        cx = x - .74 + i * .74; box((cx, 2.72, f + .42), (.68, .56, .82), P('white', WHITE, .35, 0), r=.03); ring((cx, 2.42, f + .38), .21, .03, P('st', (.4, .4, .42), .2, 1), rot=(math.pi / 2, 0, 0)); cyl((cx, 2.44, f + .38), (cx, 2.41, f + .38), .2, mat('drum', (.02, .06, .1), .05, coat=1), edge=0); box((cx + .2, 2.43, f + .74), (.12, .01, .05), led('pan', (.1, .9, 1), 7), r=0)
    shelf(x, f + 1.3, 2.1)
    for i in range(6): box((x - .8 + i * .32, 2.72, f + 1.39), (.24, .28, R(.1, .22)), P(f'tow{i % 3}', ((.5, .1, .05), (.06, .25, .3), (.5, .4, .15))[i % 3], .95, 0, bump=.5), r=.03)
def office(x, f):
    box((x - .2, 3.02, f + 1.25), (1.5, .04, .8), P('white', WHITE, .35, 0), r=.01); k = P('ink', (.02, .05, .3), .6, 0); r_ = P('ink2', (.5, .03, .02), .6, 0)
    for i in range(4): box((x - .75 + i * .32, 2.99, f + 1.05 + i * .06), (.2, .01, .12 + i * .1), k if i % 2 else r_, r=0)
    for i in range(3): box((x + .33, 2.99, f + 1.5 - i * .1), (.3 - i * .06, .01, .02), k, r=0)
    box((x + .1, 2.55, f + .52), (1.8, .55, .05), P('desk2', WOOD, .5, 0), r=.01); legs(x + .1, f, 1.6, .5, 2.55); box((x + .55, 2.5, f + .62), (.34, .24, .14), P('paper', (.55, .53, .48), .9, 0), r=.004); screen(x - .1, f + .78, .5, .32, (.6, .85, 1), 2.6)
    box((x + .95, 2.75, f + .6), (.4, .45, 1.2), P('file', (.16, .2, .18), .45, .5), r=.015)
    for i in range(4): box((x + .95, 2.51, f + .16 + i * .29), (.34, .015, .25), P('file2', (.2, .25, .22), .45, .5), r=.008)
furnish = [library, storage, servers, kitchen, garden, lounge, lockers, gaming, office, lab, workshop, arcade, radio, bunks, laundry]
WARM = (1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 0) # lamp colour that suits each room

# rooms, frames and sills
for ri, r in enumerate(ROWS):
    for ci, c in enumerate(COLS):
        x, z = X(c), Z(r); warm = bool(WARM[ri * 5 + ci]); k = R(.55, 1.15); tint = (1, .6, .3) if warm else (.18, .62, .85)
        room = mat(f'room{warm}', (.34, .25, .18) if warm else (.13, .2, .24), .9, bump=.2, scale=6)
        face = x; x *= 1.045 # rooms sit further from the camera than the wall does, so they shift outwards to look centred
        for at, size in (((x, 3.1, z), (3, .1, 2.4)), ((x - 1.45, 1.75, z), (.1, 2.7, 2.4)), ((x + 1.45, 1.75, z), (.1, 2.7, 2.4)), ((x, 1.75, z - SILL - .08), (3, 2.7, .1)), ((x, 1.75, z + TOP + .08), (3, 2.7, .1))): box(at, size, room, r=0)
        lx = x + R(-.5, .5); cyl((lx, 1.7, z + .98), (lx, 1.7, z + .72), .008, dark, edge=0); cyl((lx, 1.7, z + .74), (lx, 1.7, z + .6), .06, dark, r2=.2, edge=0)
        ball((lx, 1.7, z + .6), .055, mat(f'bulb{warm}', tint, emit=tint, power=22)); point((lx, 1.7, z + .5), 44 * k, tint, .08)
        furnish[ri * 5 + ci](face * 1.095, z - SILL); x = face
        for s in (-1, 1): box((x + s * (HW - .02), .06, z + .08), (.075, .2, 1.86), frame, r=.012)
        box((x, .06, z + TOP - .02), (2.1, .2, .075), frame, r=.012)
        box((x, -.12, z - SILL - .03), (2.42, .42, .09), trim, r=.02); box((x, -.02, z + TOP + .09), (2.3, .16, .14), trim, r=.02)
        if random.random() > .45: # raised blind
            n = random.randint(3, 6)
            for j in range(n): box((x, .16, z + TOP - .09 - j * .038), (1.96, .06, .012), mat('blind', (.3, .3, .28), .6), rot=(R(.2, .7), 0, 0), r=0)
        if random.random() > .55: box((x + random.choice((-1, 1)) * .86, .24, z + .1), (.28, .05, 1.8), mat(f'curtain{warm}', (.22, .07, .04) if warm else (.05, .11, .14), .95, bump=.9, scale=3), r=.02)
# lamps under the string courses, throwing light down the wall
for x in (X(320), X(1280), X(-120), X(1720)):
    z = Z(236); cyl((x, 0, z), (x, -.42, z + .06), .022, pipe); cyl((x, -.42, z + .07), (x, -.42, z - .1), .07, frame, r2=.2, edge=0)
    ball((x, -.42, z - .09), .07, mat('lamp', (1, .7, .35), emit=(1, .62, .26), power=40)); point((x, -.55, z - .2), 95, (1, .62, .28), .1)
# pipes, cables, air conditioners, vents
for x in (-8.0, 8.05): 
    cyl((x, -.13, 8), (x, -.13, Z(715)), .085, pipe)
    for z in range(-2, 8): cyl((x, -.13, z + .3), (x, -.13, z + .42), .115, pipe)
for x, z in ((X(-60), Z(320)), (X(1655), Z(330)), (X(-55), Z(560)), (X(1650), Z(560))):
    box((x, -.26, z), (.95, .5, .66), mat('ac', (.3, .32, .32), .55, .2, bump=.15, scale=12, wear=.5), r=.03); ring((x - .14, -.52, z), .23, .014, frame, rot=(math.pi / 2, 0, 0))
    for j in range(7): box((x - .14, -.52, z - .2 + j * .066), (.42, .012, .012), frame, r=0)
    cyl((x + .3, -.1, z - .3), (x + .3, -.1, z - 1.6), .02, frame, edge=0)
def cable(a, b, sag, r=.018):
    a, b = Vector(a), Vector(b); pts = [a.lerp(b, i / 14) - Vector((0, 0, sag * 4 * (i / 14) * (1 - i / 14))) for i in range(15)]
    for p, q in zip(pts, pts[1:]): cyl(p, q, r, dark, seg=8, edge=0)
cable((-14, -.5, 4.6), (-2, -.1, 4.35), .3); cable((-2, -.1, 4.35), (14, -.6, 4.7), .35); cable((-14, -.3, Z(238)), (-8, -.05, Z(238)), .12); cable((8, -.05, Z(238)), (14, -.3, Z(238)), .12)
# stencilled block numbers
for x in (X(-115), X(1716)):
    bpy.ops.object.text_add(location=(x, -.006, Z(125)), rotation=(math.pi / 2, 0, 0)); o = bpy.context.object; o.data.body = '281'; o.data.size = 1.25; o.data.align_x = 'CENTER'; o.data.align_y = 'CENTER'; o.data.extrude = .002
    o.data.materials.append(mat('stencil', (.5, .56, .6), .8, bump=.5, wear=.2, alpha=.42))

# wet street
g = mat('street', (.022, .025, .03), .4); t = g.node_tree; N, L = t.nodes, t.links; p = N['Principled BSDF']; co = N.new('ShaderNodeTexCoord')
pud = N.new('ShaderNodeTexNoise'); pud.inputs['Scale'].default_value = .5; pud.inputs['Detail'].default_value = 5; L.new(co.outputs['Object'], pud.inputs['Vector'])
mr = N.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = .44; mr.inputs['From Max'].default_value = .56; mr.inputs['To Min'].default_value = .03; mr.inputs['To Max'].default_value = .42; L.new(pud.outputs['Fac'], mr.inputs['Value']); L.new(mr.outputs['Result'], p.inputs['Roughness'])
gr = N.new('ShaderNodeTexNoise'); gr.inputs['Scale'].default_value = 40; gr.inputs['Detail'].default_value = 8; L.new(co.outputs['Object'], gr.inputs['Vector'])
bs = N.new('ShaderNodeMath'); bs.operation = 'MULTIPLY'; L.new(mr.outputs['Result'], bs.inputs[0]); bs.inputs[1].default_value = 1.6; bu = N.new('ShaderNodeBump'); bu.inputs['Distance'].default_value = .02; L.new(bs.outputs[0], bu.inputs['Strength']); L.new(gr.outputs['Fac'], bu.inputs['Height']); L.new(bu.outputs['Normal'], p.inputs['Normal'])
F = Z(722); box((0, -12, F - .1), (44, 26, .2), g, r=0); box((0, -.75, F + .05), (32, 1.4, .16), trim, r=.03)
for i in range(16): box((-12 + i * 1.6, -.75, F + .131), (.02, 1.4, .006), dark, r=0)
# cover: crates, sandbags, barrels, a barrier
wood = mat('wood', (.13, .08, .042), .75, bump=.5, scale=9, wear=.4); steelc = mat('steelc', (.06, .085, .095), .45, .5, bump=.12, scale=9, wear=.7); hazard = mat('haz', (.42, .17, .02), .5, .1, bump=.2, scale=9, wear=.6)
def crate(x, y, s, m, rot=0):
    e = empty((x, y, F + s / 2)); e.rotation_euler = (0, 0, rot); box((0, 0, 0), (s * .94,) * 3, m, e, r=.01)
    for a in (-1, 1):
        for b in (-1, 1):
            box((a * s * .46, b * s * .46, 0), (s * .1, s * .1, s), m, e, r=.012); box((a * s * .46, 0, b * s * .46), (s * .1, s, s * .1), m, e, r=.012); box((0, a * s * .46, b * s * .46), (s, s * .1, s * .1), m, e, r=.012)
    box((0, -s * .47, 0), (s * 1.2, s * .05, s * .09), m, e, (0, .785, 0), r=.008); return e
crate(-9.3, -2.2, 1.5, steelc, .12); crate(-7.9, -2.9, 1.05, wood, -.2); crate(-9.1, -2.1, 1.0, wood, .3).location.z = F + 2.0; crate(-10.9, -2.8, 1.3, wood, -.1)
crate(8.7, -2.3, 1.6, steelc, -.14); crate(7.3, -3.0, 1.0, wood, .25); crate(10.4, -2.7, 1.25, wood, .1); crate(8.9, -2.2, .95, steelc, .2).location.z = F + 2.08
for x, y, m in ((-6.6, -2.1, hazard), (-6.05, -2.5, steelc), (6.2, -2.0, steelc), (-11.9, -2.2, hazard), (11.9, -2.1, steelc)):
    cyl((x, y, F), (x, y, F + .98), .3, m, edge=.02)
    for h in (.02, .34, .66, .96): ring((x, y, F + h), .305, .018, m)
bag = mat('bag', (.17, .145, .1), .95, bump=.9, scale=16)
for row in range(3):
    for i in range(9 - row): ball((-3.9 + i * .66 + row * .33 + R(-.03, .03), -3.1 + R(-.04, .04), F + .13 + row * .2), (.37, .22, .135), bag, rot=(0, R(-.05, .05), R(-.08, .08)))
e = empty((3.2, -3.0, F)); e.rotation_euler = (0, 0, -.1)
plate([(-1.1, 0), (1.1, 0), (1.05, .2), (.96, .72), (-.96, .72), (-1.05, .2)], .42, trim, e, r=.03)
for i in range(5): plate([(-.1, 0), (.08, 0), (.2, .2), (.02, .2)], .01, hazard, e, (-.8 + i * .4, -.216, .34), r=0)

area((-9, -13, 9), (0, 0, 0), 7, 1050, (.42, .62, 1)); area((12, -10, 7), (2, 0, -1), 5, 420, (.5, .7, 1)); area((0, -9, -1.8), (0, 0, -1), 3, 30, (.9, .6, .4))
D = 26; c = camera((0, -D, 0), (0, 0, 0), 2 * math.atan(12.8 / D)); shoot(f'{out}/scene.png')
