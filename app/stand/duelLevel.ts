// Adaptive rival level, kept per browser. Win -> harder (p50 -> p25 -> p10); loss keeps the level.
import { LEVELS, stepLevel } from '../game/duel';

const KEY = 'skyline:duel-level';
export function loadLevel(): number {
  try { const v = Number(localStorage.getItem(KEY)); return (LEVELS as readonly number[]).includes(v) ? v : LEVELS[0]; } catch { return LEVELS[0]; }
}
export function saveLevel(level: number, won: boolean): void {
  try { localStorage.setItem(KEY, String(stepLevel(level, won))); } catch { /* storage blocked: level resets */ }
}
