import { LEVELS, stepLevel } from '../game/duel';

// Only a deliberate rematch carries difficulty between rounds. Never persist it on a shared kiosk.
export function loadLevel(rematchFrom?: number): number {
  return rematchFrom === undefined ? LEVELS[0] : stepLevel(rematchFrom, true);
}

export function rematchBox(w: number, h: number) {
  const u = Math.min(w / 1280, h / 720);
  return { x: w / 2 - 226 * u, y: h * .803, width: 452 * u, height: 66 * u };
}
export function onRematch(x: number, y: number, w: number, h: number) {
  const box = rematchBox(w, h);
  return x >= box.x && x <= box.x + box.width && y >= box.y && y <= box.y + box.height;
}
