// Today's building on the crowd screen: 281 windows, one for every round played today. The rules live in game/building.ts.
import type { Building } from '../game/building';
import { WINDOW_COUNT } from '../game/building';
import { reduced } from './arena';
type Ctx = CanvasRenderingContext2D;
const FLOORS = 20, FRONT = 10, SIDE = 4; // 20 floors of 14 windows, and the light on the roof
const BLUE = '#2ef2ff', GOLD = '#ffd23f', DARK = '#13213e', WHITE = '#eaf6ff';
export const LIGHT_MS = 4600;

/** Corner points of one window in a 300 x 560 drawing. The side wall turns away from us. */
export function windowAt(place: number): [number, number][] {
  if (place === WINDOW_COUNT - 1) return [[92, 0], [108, 0], [108, 18], [92, 18]]; // the roof light
  const floor = Math.floor(place / 14), col = place % 14, top = 62 + floor * 24;
  if (col < FRONT) { const x = 8 + col * 19; return [[x, top], [x + 13, top], [x + 13, top + 15], [x, top + 15]]; }
  const at = (n: number) => 206 + n * 21, up = (x: number) => (200 - x) * .16 * (1 - floor / FLOORS * 1.6); // lines meet at eye height
  const a = at(col - FRONT), b = a + 13;
  return [[a, top - up(a)], [b, top - up(b)], [b, top + 15 - up(b)], [a, top + 15 - up(a)]];
}

function shape(c: Ctx, p: [number, number][], grow = 0): void {
  const mx = (p[0][0] + p[2][0]) / 2, my = (p[0][1] + p[2][1]) / 2;
  c.beginPath();
  p.forEach(([x, y], i) => { const px = x + Math.sign(x - mx) * grow, py = y + Math.sign(y - my) * grow; if (i) c.lineTo(px, py); else c.moveTo(px, py); });
  c.closePath(); c.fill();
}

/** `age` = ms since the newest window came on, or Infinity. Fits a box and stands on its lower edge. */
export function drawTower(c: Ctx, x: number, y: number, w: number, h: number, b: Building, t: number, age = Infinity): void {
  const s = Math.min(w / 300, h / 560), still = reduced();
  c.save(); c.translate(x + w / 2 - 146 * s, y + h - 560 * s); c.scale(s, s);
  const wall = c.createLinearGradient(0, 40, 0, 560); wall.addColorStop(0, '#0c1630'); wall.addColorStop(1, '#070c1c');
  c.fillStyle = wall; c.fillRect(0, 44, 200, 516);
  c.fillStyle = '#050917'; c.beginPath(); c.moveTo(200, 44); c.lineTo(292, 59); c.lineTo(292, 551); c.lineTo(200, 560); c.fill();
  c.fillStyle = '#1b2b50'; c.fillRect(-3, 40, 206, 6); c.fillRect(97, 18, 6, 24);
  c.strokeStyle = '#2a4274'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(200, 44); c.lineTo(200, 560); c.stroke();
  const lit = new Map(b.windows.map(v => [v.place, v]));
  for (let i = 0; i < WINDOW_COUNT; i++) {
    const v = lit.get(i), p = windowAt(i), side = i % 14 >= FRONT && i < WINDOW_COUNT - 1;
    if (!v) { c.fillStyle = DARK; shape(c, p); continue; }
    const isNew = v === b.newest && age < LIGHT_MS;
    if (isNew && age < 500 && !still && Math.floor(age / 70) % 2) { c.fillStyle = DARK; shape(c, p); continue; } // the tube flickers on
    c.fillStyle = v.gold ? GOLD : BLUE;
    c.globalAlpha = .2; shape(c, p, 4);
    c.globalAlpha = side ? .72 : still ? .92 : .86 + .1 * Math.sin(t / 900 + i * 2.4); shape(c, p);
    c.globalAlpha = 1;
    if (isNew) {
      const cx = (p[0][0] + p[2][0]) / 2, cy = (p[0][1] + p[2][1]) / 2, k = still ? .5 : (age % 1100) / 1100;
      c.strokeStyle = c.fillStyle; c.lineWidth = 4 * (1 - k) + 1; c.globalAlpha = 1 - k;
      c.beginPath(); c.arc(cx, cy, 14 + 46 * k, 0, Math.PI * 2); c.stroke(); c.globalAlpha = 1;
    }
  }
  c.restore();
}

function label(c: Ctx, s: string, x: number, y: number, n: number, tint: string, max: number, align: CanvasTextAlign = 'left'): void {
  c.font = '900 ' + n + 'px system-ui'; c.fillStyle = tint; c.textAlign = align; c.textBaseline = 'middle'; c.fillText(s, x, y, max);
}

/** The crowd screen when somebody lights a window. */
export function drawLight(c: Ctx, w: number, h: number, t: number, age: number, b: Building, target: number): void {
  const v = b.newest; if (!v) return;
  const u = Math.min(w / 1280, h / 720), k = reduced() ? 1 : Math.min(1, age / 420), e = 1 - (1 - k) ** 3, tint = v.gold ? GOLD : BLUE;
  c.save(); c.fillStyle = '#04081bf4'; c.fillRect(0, 0, w, h);
  c.translate(w / 2, h / 2); c.scale(u, u);
  drawTower(c, 180, -335, 400, 655, b, t, age);
  c.globalAlpha = e; c.translate(-40 * (1 - e), 0);
  const full = b.lit === WINDOW_COUNT;
  label(c, full ? 'THE BUILDING IS FULL' : 'NEW LIGHT', -580, -210, 42, WHITE, 700);
  label(c, v.callsign, -580, -118, 92, tint, 700);
  label(c, `WINDOW ${b.lit} OF ${WINDOW_COUNT}`, -580, -10, 66, WHITE, 700);
  label(c, v.ms > 0 ? v.gold ? `GOLD: ${v.ms} ms, FASTER THAN ${target} ms` : `${v.ms} ms. GOLD NEEDS LESS THAN ${target} ms` : `GOLD NEEDS LESS THAN ${target} ms`, -580, 76, 34, tint, 700);
  label(c, full ? 'Every light is a round somebody played today.' : WINDOW_COUNT - b.lit + ' STILL DARK. WHO’S NEXT?', -580, 190, 34, WHITE, 700);
  c.restore();
}

/** The building beside the top ten: how many lights, how many gold. */
export function drawBuilding(c: Ctx, x: number, y: number, w: number, h: number, u: number, b: Building, t: number, target: number): void {
  const mid = x + w / 2;
  label(c, `${b.lit} OF ${WINDOW_COUNT}`, mid, y + 24 * u, 46 * u, WHITE, w, 'center');
  label(c, b.lit === WINDOW_COUNT ? 'THE BUILDING IS FULL' : 'EVERY ROUND LIGHTS A WINDOW', mid, y + 60 * u, 20 * u, BLUE, w, 'center');
  drawTower(c, x, y + 78 * u, w, h - 108 * u, b, t);
  label(c, `${b.gold} GOLD   /   UNDER ${target} ms`, mid, y + h - 12 * u, 22 * u, GOLD, w, 'center');
}
