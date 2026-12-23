// The night compound behind every screen, and the figures in it. All art is original and drawn in code: no images,
// and no characters, maps, weapons or logos from any real game.
import { FIELD_H, FIELD_W, WINDOWS } from '../game/phases';
type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
export const HOSTILE = '#ff7a2f', TEAM = '#2ef2ff', LOCKED = '#39ff88';
export const WIN_W = 206, WIN_TOP = 112, SILL = 84; // window opening around its centre, in field units

// The picture covers the field plus a margin on every side, so wide and tall screens never show an edge.
const X0 = -480, Y0 = -270, W = 2560, H = 1440, SCALE = 1.5;
let wall: HTMLCanvasElement | undefined;

function paint(): HTMLCanvasElement {
  const el = document.createElement('canvas');
  el.width = W * SCALE; el.height = H * SCALE;
  const c = el.getContext('2d')!;
  c.scale(SCALE, SCALE); c.translate(-X0, -Y0);
  let seed = 281;
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const box = (x: number, y: number, w: number, h: number, col: string) => { c.fillStyle = col; c.fillRect(x, y, w, h); };

  // concrete wall, poured in panels
  const g = c.createLinearGradient(0, Y0, 0, 790);
  g.addColorStop(0, '#131c28'); g.addColorStop(.45, '#243243'); g.addColorStop(1, '#1a2431');
  c.fillStyle = g; c.fillRect(X0, Y0, W, 1060);
  for (let x = -480; x < 2080; x += 320) for (let y = -225; y < 790; y += 250) {
    box(x, y, 320, 250, `rgba(${rnd() > .5 ? '150,185,215' : '0,0,0'},${.015 + rnd() * .045})`);
    box(x, y, 320, 3, '#0c131c'); box(x, y + 3, 320, 2, '#ffffff10'); box(x, y, 3, 250, '#0c131c');
    for (const [a, b] of [[18, 20], [302, 20], [18, 230], [302, 230]]) { c.fillStyle = '#0d141d'; c.beginPath(); c.arc(x + a, y + b, 4, 0, TAU); c.fill(); }
  }
  for (let i = 0; i < 150; i++) { // rain streaks and chips
    const x = X0 + rnd() * W, y = Y0 + rnd() * 1000;
    box(x, y, 1 + rnd() * 3, 20 + rnd() * 120, `rgba(5,9,14,${.08 + rnd() * .16})`);
  }
  // painted band and stencil
  c.save(); c.globalAlpha = .5; box(X0, 524, W, 10, '#1d7f8c'); box(X0, 540, W, 3, '#1d7f8c'); c.restore();
  c.save(); c.globalAlpha = .1; c.fillStyle = '#d6ecff'; c.font = '900 200px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText('281', -175, 300); c.fillText('281', 1775, 300); c.restore();

  for (const { x, y } of WINDOWS) {
    const l = x - WIN_W / 2, t = y - WIN_TOP, h = WIN_TOP + SILL;
    box(l - 14, t - 14, WIN_W + 28, h + 22, '#0d141d'); box(l - 10, t - 10, WIN_W + 20, h + 14, '#3b4c5e');
    const warm = rnd() > .45, room = c.createRadialGradient(x, t + 20, 10, x, y, 170);
    room.addColorStop(0, warm ? '#6a4526' : '#1f4a5c'); room.addColorStop(.6, warm ? '#2a1c18' : '#10232f'); room.addColorStop(1, '#080c12');
    c.fillStyle = room; c.fillRect(l, t, WIN_W, h);
    c.save(); c.beginPath(); c.rect(l, t, WIN_W, h); c.clip(); c.globalAlpha = .55;
    box(x - 80, t + 60, 46, 140, '#070a0f'); box(x + 44, t + 84, 62, 120, '#070a0f'); // furniture in the dark
    c.globalAlpha = 1;
    const blind = rnd() > .5 ? 14 + rnd() * 16 : 0;
    for (let k = 0; k < blind; k += 7) box(l, t + k, WIN_W, 5, '#4a5a69');
    c.restore();
    box(l - 22, y + SILL, WIN_W + 44, 14, '#50647a'); box(l - 22, y + SILL + 14, WIN_W + 44, 7, '#0b1118');
  }
  // lamps, their pools of light, and a pipe
  for (const x of [320, 1280]) {
    const pool = c.createRadialGradient(x, 285, 5, x, 380, 330);
    pool.addColorStop(0, '#ffc47050'); pool.addColorStop(1, '#ffc47000');
    c.fillStyle = pool; c.fillRect(x - 330, 50, 660, 660);
    box(x - 30, 262, 60, 14, '#0c1219'); box(x - 23, 276, 46, 7, '#ffe0a3');
  }
  for (const x of [8, 1580]) { box(x, Y0, 14, 1060, '#0e151e'); box(x + 3, Y0, 3, 1060, '#5a7087'); for (let y = -200; y < 780; y += 180) box(x - 5, y, 24, 10, '#2b3a49'); }

  // street and cover
  const st = c.createLinearGradient(0, 780, 0, 1170);
  st.addColorStop(0, '#0b1017'); st.addColorStop(.3, '#17202b'); st.addColorStop(1, '#070a0f');
  c.fillStyle = st; c.fillRect(X0, 780, W, 390); box(X0, 778, W, 5, '#04070b');
  const crate = (x: number, y: number, s: number, tint: string) => {
    box(x, y, s, s, '#0a0f15'); box(x + 4, y + 4, s - 8, s - 8, tint);
    c.strokeStyle = '#00000066'; c.lineWidth = 6; c.strokeRect(x + 12, y + 12, s - 24, s - 24);
    c.beginPath(); c.moveTo(x + 14, y + 14); c.lineTo(x + s - 14, y + s - 14); c.stroke(); box(x + 4, y + 4, s - 8, 3, '#ffffff22');
  };
  for (const [x, y, s, t] of [[-330, 700, 190, '#33424f'], [-150, 768, 122, '#4b3f2e'], [40, 780, 110, '#33424f'], [1470, 775, 116, '#4b3f2e'], [1600, 690, 200, '#33424f'], [1810, 770, 120, '#4b3f2e']] as const) crate(x, y, s, t);
  for (let row = 0; row < 2; row++) for (let i = 0; i < 9; i++) { // sandbags
    c.fillStyle = (i + row) % 2 ? '#5b5341' : '#6a614c'; c.strokeStyle = '#1b1811'; c.lineWidth = 3;
    c.beginPath(); c.roundRect(520 + i * 62 + row * 31, 858 - row * 32, 66, 36, 15); c.fill(); c.stroke();
  }
  const v = c.createRadialGradient(800, 420, 420, 800, 450, 1500);
  v.addColorStop(0, '#04070c00'); v.addColorStop(1, '#04070cee');
  c.fillStyle = v; c.fillRect(X0, Y0, W, H);
  return el;
}

function picture(): HTMLCanvasElement | null {
  if (typeof document === 'undefined' || !globalThis.CanvasRenderingContext2D) return null;
  return (wall ??= paint());
}

/** The compound filling a whole screen. */
export function site(c: Ctx, w: number, h: number): void {
  const img = w && h ? picture() : null;
  if (!img) return;
  const k = Math.max(w / 1760, h / 990), sw = w / k, sh = h / k; // cover, centred on the building
  c.drawImage(img, (FIELD_W / 2 - sw / 2 - X0) * SCALE, (FIELD_H / 2 - 15 - sh / 2 - Y0) * SCALE, sw * SCALE, sh * SCALE, 0, 0, w, h);
}

/** The compound in field coordinates, so the painted windows sit exactly where the targets appear. */
export function siteField(c: Ctx): void {
  const img = picture();
  if (img) c.drawImage(img, X0, Y0, W, H);
}

const shape = (c: Ctx, p: number[][]) => { c.beginPath(); p.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); c.closePath(); };

/** Hostile: angular helmet with an antenna, V visor, raised weapon. Teammate: round helmet, flat visor, open hands, white cross. Shape and colour both differ. */
export function figure(c: Ctx, x: number, y: number, r: number, team: boolean, now: number): void {
  const col = team ? TEAM : HOSTILE;
  c.save(); c.translate(x, y); c.scale(r / 100, r / 100);
  c.lineJoin = c.lineCap = 'round'; c.strokeStyle = col; c.lineWidth = 5;
  // body
  c.fillStyle = team ? '#11384a' : '#3a1a10';
  shape(c, [[-30, 12], [-92, 38], [-112, 330], [112, 330], [92, 38], [30, 12]]); c.fill(); c.stroke();
  c.fillStyle = team ? '#1c5a70' : '#5a2a17'; shape(c, [[-54, 48], [54, 48], [46, 150], [-46, 150]]); c.fill();
  // head
  c.fillStyle = team ? '#1c5a70' : '#4a2013';
  if (team) { c.beginPath(); c.ellipse(0, -38, 44, 50, 0, 0, TAU); c.fill(); c.stroke(); }
  else {
    c.beginPath(); c.moveTo(44, -60); c.lineTo(58, -128); c.stroke(); // antenna
    shape(c, [[-28, -92], [28, -92], [50, -58], [44, -4], [18, 24], [-18, 24], [-44, -4], [-50, -58]]); c.fill(); c.stroke();
    c.fillStyle = '#7a3820'; shape(c, [[-12, -92], [12, -92], [8, -56], [-8, -56]]); c.fill();
    c.fillStyle = '#5a2a17'; shape(c, [[-120, 74], [-104, 18], [-58, 14], [-66, 62]]); c.fill(); c.stroke(); // shoulder plate
  }
  c.shadowColor = col; c.shadowBlur = 16; c.fillStyle = team ? '#c9fbff' : '#ffd9a8';
  if (team) { c.beginPath(); c.roundRect(-32, -50, 64, 17, 8); c.fill(); }
  else { shape(c, [[-34, -50], [0, -28], [34, -50], [28, -28], [0, -8], [-28, -28]]); c.fill(); }
  c.shadowBlur = 0;
  if (team) {
    c.fillStyle = '#effcff'; c.fillRect(-9, 62, 18, 58); c.fillRect(-29, 82, 58, 18);
    for (const s of [-1, 1]) { // open hands
      c.strokeStyle = col; c.lineWidth = 22; c.beginPath(); c.moveTo(s * 84, 80); c.lineTo(s * 100, 0); c.stroke();
      c.fillStyle = '#effcff'; c.beginPath(); c.arc(s * 102, -20, 17, 0, TAU); c.fill();
    }
  } else {
    c.fillStyle = '#0b0f14'; c.strokeStyle = '#8a4a2a'; c.lineWidth = 4;
    shape(c, [[-70, 60], [64, 34], [74, 66], [-60, 98]]); c.fill(); c.stroke();
    c.beginPath(); c.arc(-68, 79, 15, 0, TAU); c.fillStyle = '#05070a'; c.fill(); c.strokeStyle = '#ffd9a8'; c.stroke();
  }
  c.restore();
  // the ring is the exact area that counts as a hit
  c.save(); c.strokeStyle = col; c.globalAlpha *= .75; c.lineWidth = 3; c.setLineDash(team ? [5, 11] : []);
  c.beginPath(); c.arc(x, y, Math.max(0, r + (team ? 0 : Math.sin(now / 90))), 0, TAU); c.stroke(); c.restore();
}

/** `hot` = the player's fire is on it. */
export function drone(c: Ctx, x: number, y: number, r: number, now: number, hot: boolean): void {
  const col = hot ? LOCKED : HOSTILE;
  c.save(); c.translate(x, y); c.scale(r / 72, r / 72);
  c.lineCap = 'round'; c.strokeStyle = col; c.lineWidth = 4;
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    c.lineWidth = 9; c.strokeStyle = '#4b5a69'; c.beginPath(); c.moveTo(a * 26, b * 14); c.lineTo(a * 76, b * 42); c.stroke();
    c.fillStyle = '#c5dcf022'; c.beginPath(); c.ellipse(a * 78, b * 44, 36, 10, 0, 0, TAU); c.fill();
    const s = Math.cos(now / 22 + a) * 34; c.strokeStyle = '#d7e8f5aa'; c.lineWidth = 3; c.beginPath(); c.moveTo(a * 78 - s, b * 44); c.lineTo(a * 78 + s, b * 44); c.stroke();
  }
  c.fillStyle = '#171f29'; c.strokeStyle = col; c.lineWidth = 5;
  shape(c, [[-50, -12], [-28, -38], [28, -38], [50, -12], [36, 32], [-36, 32]]); c.fill(); c.stroke();
  c.shadowColor = col; c.shadowBlur = 20; c.fillStyle = col; c.beginPath(); c.arc(0, 0, 17 + Math.sin(now / 90) * 2, 0, TAU); c.fill();
  c.shadowBlur = 0; c.fillStyle = '#fff'; c.beginPath(); c.arc(-5, -5, 5, 0, TAU); c.fill();
  c.restore();
  c.save(); c.strokeStyle = col; c.globalAlpha *= .8; c.lineWidth = 3; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); c.restore();
}

/** The player's weapon at the bottom of the field. It follows the aim; `shot` = ms since the last shot. */
export function weapon(c: Ctx, aimX: number, aimY: number, shot: number, still: boolean): void {
  const bx = 1130, by = 1062, a = Math.atan2(aimX - bx, by - Math.min(aimY, 760)) * .8;
  const kick = still ? 0 : Math.max(0, 1 - shot / 110), len = 235, big = 1.4;
  c.save(); c.translate(bx, by + kick * 16); c.rotate(a); c.scale(big, big);
  c.lineJoin = 'round'; c.strokeStyle = '#05080c'; c.lineWidth = 5;
  c.fillStyle = '#2a3846'; shape(c, [[-46, 40], [-30, -120], [30, -120], [46, 40]]); c.fill(); c.stroke();
  c.fillStyle = '#3b4d5f'; shape(c, [[-22, -110], [-13, -190], [13, -190], [22, -110]]); c.fill(); c.stroke();
  c.fillStyle = '#141c25'; shape(c, [[-8, -188], [-7, -len], [7, -len], [8, -188]]); c.fill(); c.stroke();
  c.fillStyle = '#10171f'; c.fillRect(-13, -150, 26, 44); c.fillStyle = TEAM; c.fillRect(-7, -146, 14, 5); // sight
  c.fillStyle = TEAM; c.globalAlpha = .8; c.fillRect(-36, -50, 6, 70); c.fillRect(30, -50, 6, 70); c.globalAlpha = 1;
  c.fillStyle = '#182129'; c.beginPath(); c.roundRect(-74, -34, 52, 96, 20); c.fill(); c.stroke(); // glove
  if (shot < 70) {
    c.globalAlpha = 1 - shot / 70; c.fillStyle = '#fff2c4'; c.beginPath();
    for (let i = 0; i < 12; i++) { const q = i % 2 ? 12 : 40; c.lineTo(q * Math.sin(i * TAU / 12), -len - 10 - q * Math.cos(i * TAU / 12)); }
    c.fill();
  }
  c.restore();
  if (shot < 60 && !still) {
    const mx = bx + Math.sin(a) * len * big, my = by - Math.cos(a) * len * big;
    c.save(); c.globalAlpha = .7 * (1 - shot / 60); c.strokeStyle = '#fff2c4'; c.lineWidth = 4; c.beginPath(); c.moveTo(mx, my); c.lineTo(aimX, aimY); c.stroke(); c.restore();
  }
}

/** HIT BACK: the moment the player is shot. A tracer, a muzzle flash and a wedge that points at the shooter. `age` = ms since the shot. */
export function hurt(c: Ctx, x: number, y: number, age: number, still: boolean): void {
  if (age < 0 || age > 420) return;
  const k = 1 - age / 420;
  c.save();
  c.globalAlpha = .5 * k; // one soft pulse, at least 0.7 s apart: safe for photosensitive visitors
  const v = c.createRadialGradient(800, 450, 420, 800, 450, 1050);
  v.addColorStop(0, '#ff2a1a00'); v.addColorStop(1, '#ff2a1a'); c.fillStyle = v; c.fillRect(X0, Y0, W, H);
  c.globalAlpha = k; c.translate(800, 450); c.rotate(Math.atan2(y - 450, x - 800));
  if (Math.hypot(x - 800, y - 450) > 60) { c.fillStyle = '#ff4a35'; shape(c, [[190, 0], [150, -46], [164, 0], [150, 46]]); c.fill(); }
  c.restore();
  if (age < 90) {
    c.save(); c.globalAlpha = 1 - age / 90; c.fillStyle = '#ffe2a6'; c.beginPath();
    for (let i = 0; i < 16; i++) { const q = i % 2 ? 14 : 44; c.lineTo(x - 46 + q * Math.sin(i * TAU / 16), y + 54 + q * Math.cos(i * TAU / 16)); }
    c.fill();
    if (!still) { c.strokeStyle = '#ffe2a6'; c.lineWidth = 6; c.beginPath(); c.moveTo(x - 46, y + 54); c.lineTo(800, 1000); c.stroke(); }
    c.restore();
  }
}
