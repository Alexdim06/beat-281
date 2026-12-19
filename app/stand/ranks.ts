// Rank titles: percentile of the score against all stored scores, combined with the pro percentile.
export const RANKS = ['Bronze', 'Silver', 'Gold', 'Platinum', 'Skyline'] as const;
const CUTS = [0, 40, 65, 85, 95]; // minimum percentile for each rank
export const MIN_POOL = 5; // below this the score percentile means nothing

const tierOf = (pct: number) => CUTS.reduce((t, c, i) => (pct >= c ? i : t), 0);

/** Share (0..100) of stored scores below `score` (ties count half). null while the pool is too small. */
export function scorePercentile(score: number, pool: number[]): number | null {
  if (pool.length < MIN_POOL) return null;
  let below = 0;
  for (const s of pool) below += s < score ? 1 : s === score ? 0.5 : 0;
  return (100 * below) / pool.length;
}

/** Average of the score tier and the pro tier (rounded down); either one alone when the other is unknown. */
export function rankFor(score: number, pool: number[], proPercentile: number | null): { title: string; index: number } {
  const a = scorePercentile(score, pool);
  const tiers = [a, proPercentile].filter((p): p is number => p != null).map(tierOf);
  const index = tiers.length ? Math.floor(tiers.reduce((s, t) => s + t, 0) / tiers.length) : 0;
  return { title: index === 4 ? 'Skyline' : RANKS[index], index };
}
