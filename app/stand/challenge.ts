import benchmark from '../data/pro-benchmarks.json';
import type { BenchmarkTable } from '../data/benchmarks';

// Same rounded median as on the result card. The sampled Flick duel is a separate contest.
export function targetMs(data: BenchmarkTable = benchmark): number | null {
  const ms = data.quantilesMs?.[50];
  return data.available && data.n && data.quantilesMs?.length === 101 && ms && Number.isFinite(ms) && ms > 0
    ? Math.round(ms) : null;
}

export function challengeResult(player: number, target: number): string | null {
  if (!Number.isFinite(player) || player <= 0) return null;
  const delta = Math.round(player) - target;
  if (delta === 0) return 'TIED';
  return delta < 0 ? `${-delta} ms faster` : `${delta} ms slower`;
}
