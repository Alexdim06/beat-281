import type { LeaderboardEntry } from '../contracts';
import { mulberry32 } from './rng';

export const WINDOW_COUNT = 281;

// Fixed shuffle spreads early lights across the 20 by 14 grid; the roof is last.
const WINDOW_ORDER = (() => {
  const places = Array.from({ length: WINDOW_COUNT - 1 }, (_, i) => i), rng = mulberry32(737);
  for (let i = places.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [places[i], places[j]] = [places[j], places[i]];
  }
  return [...places, WINDOW_COUNT - 1];
})();

export interface BuildingWindow {
  place: number;
  callsign: string;
  ms: number;
  gold: boolean;
}

export interface Building {
  windows: BuildingWindow[];
  lit: number;
  gold: number;
  newest: BuildingWindow | null;
}

/** Oldest saved runs light first; equal timestamps use the entry's values for a stable order. */
export function building(scores: readonly LeaderboardEntry[], target: number): Building {
  const ordered = scores.slice().sort((a, b) => a.at - b.at
    || (a.callsign < b.callsign ? -1 : a.callsign > b.callsign ? 1 : 0)
    || a.total - b.total || a.medianReactionMs - b.medianReactionMs);
  const windows = ordered.slice(0, WINDOW_COUNT).map((score, i) => {
    const ms = Math.round(score.medianReactionMs);
    return { place: WINDOW_ORDER[i], callsign: score.callsign, ms,
      gold: score.medianReactionMs > 0 && ms < target };
  });
  return { windows, lit: windows.length, gold: windows.filter(w => w.gold).length,
    newest: windows[windows.length - 1] ?? null };
}