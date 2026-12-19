// Pure juice logic: reaction tiers and combo. Cosmetic only; the score is computed in scoring.ts.
export const PERFECT_MS = 200;
const TIERS: { max: number; label: string }[] = [
  { max: PERFECT_MS, label: 'ELITE' }, { max: 250, label: 'FAST' }, { max: 350, label: 'GOOD' }, { max: 500, label: 'OK' },
];

export function tierFor(ms: number): { label: string; index: number } {
  const i = TIERS.findIndex(t => ms < t.max);
  return i < 0 ? { label: 'SLOW', index: TIERS.length } : { label: TIERS[i].label, index: i };
}
export const tierText = (ms: number) => `${tierFor(ms).label} ${Math.round(ms)} ms`;
export const isPerfect = (ms: number) => ms < PERFECT_MS;

/** A hit extends the streak, a miss or a false shot breaks it. */
export const nextCombo = (combo: number, hit: boolean) => (hit ? combo + 1 : 0);
/** x1.0 .. x3.0, +0.5 every 5 hits. */
export const comboMult = (combo: number) => 1 + 0.5 * Math.min(4, Math.floor(combo / 5));
