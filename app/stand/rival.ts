// The simulated pro, visible in the field: a pink crosshair races the player to every hostile.
// It arrives at the time already drawn from the pro data, so this changes what you see, never the score.
import { reduced } from './arena';
type Ctx = CanvasRenderingContext2D;
interface Spot { x: number; y: number; alive: boolean; spawnAt: number }
/** Share of the rival's time spent reacting before the crosshair moves (a look, not a measurement). */
const REACT = 0.4;

/** 0 = still at the last target, 1 = on the new one. */
export function rivalProgress(elapsed: number, rivalMs: number): number {
  const k = Math.min(1, Math.max(0, (elapsed / rivalMs - REACT) / (1 - REACT)));
  return k * k * (3 - 2 * k);
}

export class RivalSight {
  x = 800; y = 350;
  private fx = 800; private fy = 350; private spawn = -1; private shotAt = -Infinity; private shotFor = -1;

  /** `now` is game time. The sight stops where it is when the player is faster. */
  update(t: Spot, now: number, rivalMs: number): void {
    if (!t.alive) return;
    if (t.spawnAt !== this.spawn) { this.spawn = t.spawnAt; this.fx = this.x; this.fy = this.y; }
    const k = rivalProgress(now - t.spawnAt, rivalMs);
    this.x = this.fx + (t.x - this.fx) * k; this.y = this.fy + (t.y - this.fy) * k;
    if (k === 1 && this.shotFor !== t.spawnAt) { this.shotFor = t.spawnAt; this.shotAt = now; }
  }

  draw(c: Ctx, now: number): void {
    const age = (now - this.shotAt) / 420, moving = Math.hypot(this.x - this.fx, this.y - this.fy);
    c.save();
    c.strokeStyle = c.fillStyle = '#ff418b'; c.lineCap = 'round';
    if (moving > 1 && age > 1 && !reduced()) {
      const g = c.createLinearGradient(this.fx, this.fy, this.x, this.y);
      g.addColorStop(0, '#ff418b00'); g.addColorStop(1, '#ff418b88');
      c.strokeStyle = g; c.lineWidth = 7; c.beginPath(); c.moveTo(this.fx, this.fy); c.lineTo(this.x, this.y); c.stroke();
      c.strokeStyle = '#ff418b';
    }
    c.lineWidth = 4; c.beginPath(); c.arc(this.x, this.y, 24, 0, Math.PI * 2);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { c.moveTo(this.x + dx * 14, this.y + dy * 14); c.lineTo(this.x + dx * 36, this.y + dy * 36); }
    c.stroke();
    c.font = '900 24px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 6; c.strokeStyle = '#05080dcc'; c.strokeText('PRO', this.x, this.y + 54); c.fillText('PRO', this.x, this.y + 54); c.strokeStyle = '#ff418b';
    if (age >= 0 && age < 1) {
      c.globalAlpha = 1 - age;
      if (!reduced()) { c.lineWidth = 9 * (1 - age) + 1; c.beginPath(); c.arc(this.x, this.y, 60 + 120 * age, 0, Math.PI * 2); c.stroke(); }
      c.font = '900 40px system-ui';
      c.fillText('PRO SHOT FIRST', Math.min(1420, Math.max(180, this.x)), this.y > 150 ? this.y - 112 : this.y + 112);
    }
    c.restore();
  }
}
