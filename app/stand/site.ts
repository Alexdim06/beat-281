// The night compound, the robots, the drone and the player's weapon. The pictures are our own 3D models, built in code
// and rendered with Blender (tools/art). No characters, maps, weapons or logos from any real game.
import { FIELD_H, FIELD_W } from '../game/phases';
import { reduced } from './arena';
import sceneUrl from '../art/scene.webp';
import botsUrl from '../art/bots.webp';
import droneUrl from '../art/drone.webp';
import gunUrl from '../art/gun.webp';
import heroUrl from '../art/hero.webp';
import headsUrl from '../art/heads.webp';
type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
export const HOSTILE = '#ff7a2f', TEAM = '#2ef2ff', LOCKED = '#39ff88';
export const WIN_W = 206, WIN_TOP = 100, SILL = 84; // window opening around its centre, in field units
const FLOOR = 722; // where the wall meets the street

const load = (src: string) => (typeof Image === 'undefined' ? null : Object.assign(new Image(), { src }));
const scene = load(sceneUrl), bots = load(botsUrl), drones = load(droneUrl), guns = load(gunUrl), heroPic = load(heroUrl), heads = load(headsUrl);
const ready = (i: HTMLImageElement | null): i is HTMLImageElement => !!i && i.complete && i.naturalWidth > 0;

/** Soft round light. Additive, so it brightens the picture the way a lamp does. */
function glow(c: Ctx, x: number, y: number, r: number, col: string, a: number): void {
  if (a <= 0) return;
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, col); g.addColorStop(.35, col + '55'); g.addColorStop(1, col + '00');
  c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha *= Math.min(1, a); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); c.restore();
}

let pad: HTMLCanvasElement | null = null;
/** Frame `n` of a sheet with six columns. A fraction is a true blend of the two nearest frames, so slow turns never tick.
 *  `step` = how far the object moves between frames, in cell pixels; both frames slide towards each other by it. */
function turned(c: Ctx, sheet: HTMLImageElement, cw: number, ch: number, n: number, x: number, y: number, w: number, h: number, step = 0): void {
  const i = Math.min(34, Math.floor(n)), f = n - i, one = (j: number) => c.drawImage(sheet, j % 6 * cw, Math.floor(j / 6) * ch, cw, ch, x, y, w, h);
  if (f < .02) return one(i);
  if (f > .98) return one(i + 1);
  pad ??= Object.assign(document.createElement('canvas'), { width: 800, height: 560 });
  const p = pad.getContext('2d')!; p.clearRect(0, 0, 800, 560); p.globalCompositeOperation = 'lighter';
  for (const [j, a, dx] of [[i, 1 - f, step * f], [i + 1, f, -step * (1 - f)]]) { p.globalAlpha = a; p.drawImage(sheet, j % 6 * cw, Math.floor(j / 6) * ch, cw, ch, 20 + dx, 0, cw, ch); }
  c.drawImage(pad, 0, 0, cw + 40, ch, x - 20 * w / cw, y, w * (cw + 40) / cw, h);
}

// ---------- the place ----------
const X0 = -480, Y0 = -270, W = 2560, H = 1440; // the picture in field units
const LAMPS = [320, 1280, -120, 1720];

function weather(c: Ctx, t: number, x0: number, y0: number, w: number, h: number): void {
  for (const [i, x] of LAMPS.entries()) { // one lamp is dying
    const f = i === 1 && !reduced() ? .55 + .3 * Math.sin(t / 47) * Math.sin(t / 311) : .75;
    glow(c, x, 246, 120, '#ffb060', f * .55);
  }
  if (reduced()) return;
  c.save();
  for (let i = 0; i < 3; i++) { // low fog drifting along the street
    const x = ((i * 1100 + t * (.012 + i * .006)) % 3400) - 900, g = c.createRadialGradient(x, 0, 0, x, 0, 620);
    g.addColorStop(0, '#9fc4e02e'); g.addColorStop(1, '#9fc4e000');
    c.save(); c.translate(0, 760 + i * 45); c.scale(1, .22); c.fillStyle = g; c.fillRect(x - 620, -620, 1240, 1240); c.restore();
  }
  c.strokeStyle = '#bfe0ff'; c.lineCap = 'round';
  for (let layer = 0; layer < 2; layer++) { // rain, far and near
    const n = layer ? 34 : 70, len = layer ? 64 : 34, v = layer ? 2.1 : 1.35;
    c.globalAlpha = layer ? .13 : .1; c.lineWidth = layer ? 2.2 : 1.3; c.beginPath();
    for (let i = 0; i < n; i++) {
      const y = y0 + ((i * 397 + t * v) % (h + len)) - len, x = x0 + ((i * 613 + layer * 97 + Math.floor((i * 397 + t * v) / (h + len)) * 271) % w);
      c.moveTo(x, y); c.lineTo(x - len * .09, y + len);
    }
    c.stroke();
  }
  c.lineWidth = 1.5; // drops landing in the puddles
  for (let i = 0; i < 16; i++) {
    const q = ((t + i * 173) % 620) / 620, k = Math.floor((t + i * 173) / 620);
    c.globalAlpha = .3 * (1 - q); c.beginPath(); c.ellipse(x0 + (i * 733 + k * 419) % w, FLOOR + 70 + (i * 61 + k * 37) % 190, 3 + 17 * q, 1 + 4.5 * q, 0, 0, TAU); c.stroke();
  }
  c.restore();
}

/** The compound filling a whole screen. */
export function site(c: Ctx, w: number, h: number, t = 0, dx = 0): void {
  if (!w || !h || !ready(scene)) return;
  const k = Math.max(w / 1920, h / 1080), sw = w / k, sh = h / k, x = FIELD_W / 2 - sw / 2 + dx, y = FIELD_H / 2 - 10 - sh / 2;
  c.save(); c.scale(k, k); c.translate(-x, -y); c.drawImage(scene, X0, Y0, W, H); weather(c, t, x, y, sw, sh); c.restore();
}

/** The compound in field coordinates, so the windows sit exactly where the targets appear. */
export const siteField = (c: Ctx): void => { if (ready(scene)) c.drawImage(scene, X0, Y0, W, H); };
export const weatherField = (c: Ctx, t: number): void => weather(c, t, -340, -170, 2280, 1180);

// ---------- robots ----------
const BOT = 640, UNIT = 160; // sprite cell, and its pixels per hit radius; the hit centre is at 320, 256
const POSE = { aim: 0, lean: 1, hit: 2, mate: 3 };
function sprite(c: Ctx, x: number, y: number, r: number, pose: number, flip = false): void {
  if (!ready(bots)) return;
  const k = r / UNIT * 1.1;
  c.save(); c.translate(x, y); c.scale(flip ? -k : k, k); c.drawImage(bots, pose * BOT, 0, BOT, BOT, -320, -256, BOT, BOT); c.restore();
}
/** Which way this robot leans: fixed for its window and size, so it never changes while it is up. */
const stance = (x: number, y: number, r: number) => Math.floor(x + y + r * 10) % 3;
export const flipped = (x: number, y: number, r: number) => stance(x, y, r) === 2;

/** Hostile: orange, angular, armed. Teammate: white and cyan, round head, open hands, a cross. Shape and colour both differ. */
export function figure(c: Ctx, x: number, y: number, r: number, team: boolean, now: number): void {
  const s = stance(x, y, r), col = team ? TEAM : HOSTILE;
  // the room behind goes dark, so the robot stands out against a lit wall too
  const d = c.createRadialGradient(x, y, r * .5, x, y, r * 2.4); d.addColorStop(0, '#03060bd0'); d.addColorStop(1, '#03060b50'); c.fillStyle = d; c.fillRect(x - r * 2.4, y - r * 2.4, r * 4.8, r * 4.8);
  glow(c, x, y - r * .2, r * 1.9, col, .38);
  sprite(c, x, y, r, team ? POSE.mate : s ? POSE.lean : POSE.aim, !team && s === 2);
  // the ring is the exact area that counts as a hit
  c.save(); c.strokeStyle = col; c.globalAlpha *= .7; c.lineWidth = 2.5; c.setLineDash(team ? [5, 11] : []);
  c.beginPath(); c.arc(x, y, Math.max(0, r + (team ? 0 : Math.sin(now / 90))), 0, TAU); c.stroke(); c.restore();
}

/** A robot that was just shot: knocked back, then it drops behind the sill. `age` in ms; it is gone after FALL_MS. */
export const FALL_MS = 420;
export function falling(c: Ctx, x: number, y: number, r: number, team: boolean, age: number): void {
  if (age < 0 || age > FALL_MS) return;
  const q = age / FALL_MS, drop = reduced() ? 0 : r * 3 * q * q, tilt = reduced() ? 0 : .35 * q;
  c.save(); c.beginPath(); c.rect(x - WIN_W / 2, y - WIN_TOP, WIN_W, WIN_TOP + SILL); c.clip();
  c.globalAlpha = reduced() ? 1 - q : 1; c.translate(x, y + drop); c.rotate(tilt); sprite(c, 0, 0, r, team ? POSE.mate : POSE.hit, flipped(x, y, r)); c.restore();
  glow(c, x, y, r * 2, '#fff0c8', .9 * (1 - q * 3));
}

/** The title-screen robot, full length. `turn` 0..1 turns the head from screen left to right through 36 pictures.
 *  `size` = its width; it is 1.95 times as tall. The body picture is 1000 px wide and the head window starts at 300, 95 in it. */
export function heroShot(c: Ctx, x: number, y: number, size: number, turn = .5): void {
  if (!ready(heroPic) || !ready(heads)) return;
  const left = x - size / 2, k = size / 1000, n = Math.max(0, Math.min(35, turn * 35));
  glow(c, x, y + size * .44, size * .62, HOSTILE, .32); c.drawImage(heroPic, left, y, size, size * 1.95);
  turned(c, heads, 400, 420, n, left + 300 * k, y + 95 * k, 400 * k, 420 * k);
}

// ---------- drone ----------
const DW = 384;
let lastX = 0, lastT = 0, bank = 0;
/** `hot` = the player's fire is on it. It banks into its own turns. */
export function drone(c: Ctx, x: number, y: number, r: number, now: number, hot: boolean): void {
  const dt = now - lastT;
  if (dt > 0 && dt < 200) bank += ((x - lastX) / dt * 5 - bank) * Math.min(1, dt / 90); else if (dt) bank = 0;
  lastX = x; lastT = now;
  const f = Math.round(Math.max(-4, Math.min(4, bank))) + 4, phase = reduced() ? 0 : Math.floor(now / 28) % 2, size = r * 3.7;
  const jx = hot && !reduced() ? Math.sin(now * 1.7) * 2.5 : 0, bob = reduced() ? 0 : Math.sin(now / 190) * 3;
  const col = hot ? LOCKED : HOSTILE, lx = x + jx, ly = y + bob;
  glow(c, x, y, r * 2.4, col, .28);
  if (ready(drones)) { // nine tilts are drawn, the rest between them is a small turn of the picture
    c.save(); c.translate(lx, ly); c.rotate((Math.max(-4, Math.min(4, bank)) + 4 - f) * .122); c.drawImage(drones, f * DW, phase * DW, DW, DW, -size / 2, -size * .56, size, size); c.restore();
  }
  glow(c, lx, ly + size * .045, r * .6, col, .7); glow(c, lx, ly + size * .045, r * .14, '#ffffff', .9);
  c.save(); c.strokeStyle = col; c.globalAlpha *= .75; c.lineWidth = 2.5; c.setLineDash(hot ? [] : [14, 10]); c.lineDashOffset = -now / 40;
  c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); c.restore();
}

/** The drone goes down at the end of its round. */
export const BOOM_MS = 900;
export function boom(c: Ctx, x: number, y: number, age: number): void {
  if (age < 0 || age > BOOM_MS) return;
  const q = age / BOOM_MS, k = 1 - q;
  glow(c, x, y, 420, '#ff8a3a', .55 * k * k); glow(c, x, y, 190 * (.6 + q), '#fff1cf', k * k * k);
  if (reduced()) return;
  c.save();
  for (let i = 0; i < 9; i++) { // smoke
    const a = i * 2.4, d = 150 * (1 - k * k) * (.5 + (i * 37 % 10) / 14), sx = x + Math.cos(a) * d, sy = y + Math.sin(a) * d * .7 - 90 * q, sr = 40 + 85 * q, g = c.createRadialGradient(sx, sy, 0, sx, sy, sr);
    g.addColorStop(0, i % 3 ? '#1a2027' : '#5a3220'); g.addColorStop(1, '#1a202700'); c.globalAlpha = .6 * k; c.fillStyle = g; c.fillRect(sx - sr, sy - sr, sr * 2, sr * 2);
  }
  c.globalAlpha = k; c.strokeStyle = '#ffcf8a'; c.lineWidth = 4;
  for (let i = 0; i < 26; i++) { // debris
    const a = i * 2.39996, d = (110 + i * 53 % 230) * (1 - k * k * k), px = x + Math.cos(a) * d, py = y + Math.sin(a) * d + 300 * q * q;
    c.beginPath(); c.moveTo(px, py); c.lineTo(px - Math.cos(a) * 24 * k, py - Math.sin(a) * 24 * k); c.stroke();
  }
  c.restore();
}

// ---------- the player's weapon ----------
const GW = 760, GH = 545, GUN_W = 680, GUN_H = GUN_W * GH / GW, LAST = 35;
/** Muzzle position in each of the 36 frames, as a share of the frame (printed by tools/art/props.py -- tips). */
const TIP_X = [0.109, 0.124, 0.139, 0.154, 0.169, 0.183, 0.198, 0.212, 0.226, 0.24, 0.254, 0.268, 0.282, 0.295, 0.309, 0.322, 0.336, 0.349, 0.362, 0.375, 0.388, 0.401, 0.414, 0.427, 0.44, 0.453, 0.466, 0.478, 0.491, 0.504, 0.516, 0.529, 0.542, 0.554, 0.567, 0.58];
const TIP_Y = [0.248, 0.246, 0.244, 0.243, 0.241, 0.24, 0.239, 0.237, 0.236, 0.235, 0.234, 0.233, 0.231, 0.23, 0.229, 0.229, 0.228, 0.227, 0.226, 0.225, 0.225, 0.224, 0.223, 0.223, 0.222, 0.222, 0.221, 0.221, 0.221, 0.22, 0.22, 0.22, 0.219, 0.219, 0.219, 0.219];
interface Hole { x: number; y: number; at: number }
/** Recoil, casings, smoke and bullet holes. A look only: nothing here touches the score. */
export class Weapon {
  private shotAt = -1e9; private n = 0; private holes: Hole[] = []; private x = 0; private y = 0; private k = LAST / 2; private seen = 0; private ax = 0; private restAt = 0;
  /** `wall` = the round hit concrete, so it leaves a mark. */
  fire(now: number, x: number, y: number, wall: boolean): void {
    this.shotAt = now; this.n++;
    if (wall && y < FLOOR) { this.holes.push({ x, y, at: now }); if (this.holes.length > 24) this.holes.shift(); }
  }
  clear(): void { this.holes.length = 0; this.shotAt = -1e9; }

  marks(c: Ctx, now: number): void {
    for (const h of this.holes) {
      const g = c.createRadialGradient(h.x, h.y, 1, h.x, h.y, 13);
      g.addColorStop(0, '#020304'); g.addColorStop(.35, '#0a0d10'); g.addColorStop(.45, '#8c969e88'); g.addColorStop(1, '#8c969e00'); c.fillStyle = g; c.fillRect(h.x - 13, h.y - 13, 26, 26);
      const q = (now - h.at) / 380;
      if (q < 1 && !reduced()) { c.save(); c.globalAlpha = .4 * (1 - q); c.fillStyle = '#aab4bc'; c.beginPath(); c.arc(h.x, h.y - 20 * q, 10 + 34 * q, 0, TAU); c.fill(); c.restore(); }
    }
  }

  /** `floor` = the bottom of the screen in field units. */
  draw(c: Ctx, aimX: number, aimY: number, now: number, floor: number): void {
    const still = reduced(), age = now - this.shotAt, kick = still ? 0 : Math.max(0, 1 - age / 130) ** 2;
    // the arms lag a little behind the eye
    const ease = 1 - Math.exp(-Math.min(100, Math.max(0, now - this.seen)) / 48); this.seen = now;
    this.x += (aimX - this.x) * ease; this.y += (aimY - this.y) * ease;
    const cx = 1010 + (this.x - 800) * .16, want = Math.max(0, Math.min(1, .5 + (this.x - 800) / 1500)) * LAST;
    if (aimX !== this.ax) { this.ax = aimX; this.restAt = now + 140; }
    this.k += ((now > this.restAt ? Math.round(want) : want) - this.k) * (still ? 1 : ease); // at rest it settles on a sharp frame
    const i = Math.min(LAST - 1, Math.floor(this.k)), part = this.k - i, step = TIP_X[i + 1] - TIP_X[i];
    const bob = still ? 0 : Math.sin(now / 900) * 4;
    const left = cx - GUN_W * .18, top = floor - GUN_H + 76 + (this.y - 350) * .06 + bob + kick * 26, mx = left + (TIP_X[i] + step * part) * GUN_W, my = top + TIP_Y[i] * GUN_H;
    if (ready(guns)) {
      c.save(); c.translate(cx, floor); c.rotate(-kick * .02); c.scale(1 + kick * .035, 1 + kick * .035); c.translate(-cx, -floor);
      turned(c, guns, GW, GH, this.k, left, top, GUN_W, GUN_H, step * GW * .6); c.restore();
    }
    if (age < 75) { // muzzle flash, its light on the street, and the tracer
      const q = 1 - age / 75;
      glow(c, mx, my, 330, '#ffb45a', .5 * q); glow(c, mx, my, 74, '#fff3d6', q);
      c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = q; c.translate(mx, my); c.rotate(this.n * 1.7); c.fillStyle = '#ffd79a'; c.beginPath();
      for (let i = 0; i < 10; i++) { const s = i % 2 ? 9 : 34 + (i * 7 + this.n * 13) % 24; c.lineTo(s * Math.sin(i * TAU / 10), s * Math.cos(i * TAU / 10)); }
      c.fill(); c.restore();
      if (!still) {
        const g = c.createLinearGradient(mx, my, aimX, aimY); g.addColorStop(0, '#ffe7b800'); g.addColorStop(1, '#ffe7b8');
        c.save(); c.globalAlpha = .8 * q; c.strokeStyle = g; c.lineWidth = 3; c.beginPath(); c.moveTo(mx, my); c.lineTo(aimX, aimY); c.stroke(); c.restore();
      }
    }
    if (still) return;
    if (age < 620) { // smoke from the barrel and one spent casing
      const q = age / 620;
      c.save(); c.globalAlpha = .16 * (1 - q); c.fillStyle = '#c9d6e0';
      for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(mx + Math.sin(age / 160 + i * 2) * 9 + i * 4, my - 70 * q - i * 14, 9 + 26 * q, 0, TAU); c.fill(); }
      c.globalAlpha = 1 - q * q; c.translate(cx + 60 + 230 * q, floor - 190 - 210 * q + 520 * q * q); c.rotate(q * 14 + this.n); c.fillStyle = '#d9a441'; c.fillRect(-10, -3.5, 20, 7); c.fillStyle = '#fff0b8'; c.fillRect(-10, -3.5, 20, 2); c.restore();
    }
  }
}

/** Four short ticks around the aim point: the shot counted. */
export function hitMarker(c: Ctx, x: number, y: number, age: number, best: boolean): void {
  if (age < 0 || age > 220) return;
  const k = 1 - age / 220, a = 15 + (reduced() ? 0 : 7 * (1 - k)), b = a + 17;
  c.save(); c.globalAlpha = k; c.strokeStyle = best ? '#ffd23f' : '#ffffff'; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath();
  for (const [i, j] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { c.moveTo(x + i * a, y + j * a); c.lineTo(x + i * b, y + j * b); }
  c.stroke(); c.restore();
}

/** HIT BACK: the moment the player is shot. Muzzle flash, tracer, red edges and a wedge that points at the shooter. `age` = ms since the shot. */
export function hurt(c: Ctx, x: number, y: number, r: number, age: number): void {
  if (age < 0 || age > 420) return;
  const k = 1 - age / 420, still = reduced(), fx = x + (flipped(x, y, r) ? -.5 : .5) * r, fy = y + .12 * r;
  c.save();
  c.globalAlpha = .45 * k; // one soft pulse, at least 0.5 s apart: safe for photosensitive visitors
  const v = c.createRadialGradient(800, 400, 460, 800, 400, 1080);
  v.addColorStop(0, '#ff2a1a00'); v.addColorStop(1, '#ff2a1a'); c.fillStyle = v; c.fillRect(X0, Y0, W, H);
  if (Math.hypot(x - 800, y - 350) > 60) {
    c.globalAlpha = k; c.translate(800, 350); c.rotate(Math.atan2(y - 350, x - 800)); c.fillStyle = '#ff4a35';
    c.beginPath(); c.moveTo(188, 0); c.lineTo(150, -44); c.lineTo(162, 0); c.lineTo(150, 44); c.fill();
  }
  c.restore();
  if (age < 100) {
    const q = 1 - age / 100;
    glow(c, fx, fy, 190, '#ffb45a', .8 * q); glow(c, fx, fy, 46, '#fff6e0', q);
    if (!still) { const g = c.createLinearGradient(fx, fy, 800, 1000); g.addColorStop(0, '#ffe2a6'); g.addColorStop(1, '#ff7a2f00'); c.save(); c.globalAlpha = q; c.strokeStyle = g; c.lineWidth = 7; c.beginPath(); c.moveTo(fx, fy); c.lineTo(800, 1000); c.stroke(); c.restore(); }
  }
}
