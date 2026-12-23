// The living title screen. The robot watches your cursor, a drone circles it, and both can be shot before the game starts.
// Coordinates are the 1280x720 title layout, the same numbers screens.ts uses.
import { reduced } from './arena';
import { boom, BOOM_MS, drone, heroShot, hitMarker, HOSTILE } from './site';
type Ctx = CanvasRenderingContext2D;
const HX = 950, HY = 58, SIZE = 560, DRONE_R = 34, BACK_MS = 2600, HOLD_MS = 8000;
export const PLAY = { x: 78, y: 526, w: 534, h: 76 };
const LINES = ['IS THAT ALL?', 'LAST WARNING.'];

export class Title {
  x = 640; y = 360; hits = 0;
  private movedAt = -1e9; private turn = .5; private last = 0; private downAt = -1e9; private dx = 0; private dy = 0; private pokes = 0; private pokeAt = -1e9;

  move(x: number, y: number, now: number): void { this.x = x; this.y = y; this.movedAt = now; }
  reset(): void { this.hits = this.pokes = 0; this.movedAt = this.downAt = this.pokeAt = -1e9; }
  /** While somebody is moving the mouse the title stays up instead of rotating away. */
  held(now: number): boolean { return now - this.movedAt < HOLD_MS; }
  /** -1..1 across the screen: the building shifts a little with the cursor. */
  look(now: number): number { return this.held(now) && !reduced() ? Math.max(-1, Math.min(1, (this.x - 640) / 640)) : 0; }
  onPlay(now: number): boolean { return this.held(now) && this.x >= PLAY.x && this.x <= PLAY.x + PLAY.w && this.y >= PLAY.y && this.y <= PLAY.y + PLAY.h; }

  /** The drone circles the robot. `depth` < 0 is behind it. */
  droneAt(now: number): { x: number; y: number; r: number; depth: number } {
    const a = reduced() ? .6 : now / 1700, depth = Math.sin(a);
    return { x: 950 + 262 * Math.cos(a), y: 200 + 26 * depth, r: DRONE_R * (1 + .22 * depth), depth };
  }
  /** What a click hit. null = nothing, so the click starts the game. The third shot at the robot starts it too. */
  shoot(x: number, y: number, now: number): 'drone' | 'hero' | null {
    const d = this.droneAt(now);
    if (now - this.downAt > BACK_MS && Math.hypot(x - d.x, y - d.y) < d.r * 1.35) { this.downAt = now; this.dx = d.x; this.dy = d.y; this.hits++; return 'drone'; }
    const head = Math.hypot((x - 948) / 85, (y - 245) / 85) < 1, body = Math.hypot((x - 950) / 160, (y - 450) / 190) < 1;
    if ((head || body) && this.pokes < LINES.length) { this.pokes++; this.pokeAt = now; return 'hero'; }
    return null;
  }

  draw(c: Ctx, now: number): void {
    const still = reduced(), d = this.droneAt(now), down = now - this.downAt, up = down > BACK_MS, poke = now - this.pokeAt;
    const dt = Math.min(100, now - this.last); this.last = now;
    const at = this.held(now) ? this.x : up ? d.x : this.dx, want = Math.max(0, Math.min(1, .5 + (at - 948) / 760));
    this.turn += (want - this.turn) * (still ? 1 : 1 - Math.exp(-dt / 130));
    const fly = () => {
      if (!up) return;
      const k = still ? 1 : Math.min(1, (down - BACK_MS) / 500);
      c.save(); c.globalAlpha = k; drone(c, d.x, d.y - 60 * (1 - k), d.r, now, false); c.restore();
    };
    if (d.depth < 0) fly();
    const flinch = still ? 0 : Math.max(0, 1 - poke / 260) ** 2;
    heroShot(c, HX - 10 * this.look(now) + 9 * flinch, HY + (still ? 0 : 4 * Math.sin(now / 1100)) + 5 * flinch, SIZE, this.turn);
    if (d.depth >= 0) fly();
    if (down < BOOM_MS) boom(c, this.dx, this.dy, down);
    hitMarker(c, this.x, this.y, Math.min(down, poke), false);
    if (poke < 1500) { // the robot answers
      c.save(); c.globalAlpha = Math.min(1, (1500 - poke) / 300); c.font = '900 27px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillStyle = '#060e21ed'; c.beginPath(); c.roundRect(1034, 200, 214, 50, 12); c.fill(); c.beginPath(); c.moveTo(1040, 222); c.lineTo(1016, 252); c.lineTo(1062, 246); c.fill();
      c.fillStyle = HOSTILE; c.fillText(LINES[this.pokes - 1] ?? '', 1141, 226, 196); c.restore();
    }
  }
}
