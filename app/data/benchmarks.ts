// Pro benchmark from aggregated GRID data (tools/grid/aggregate.py). Only aggregates are bundled.
import type { ProComparison } from '../contracts';
import data from './pro-benchmarks.json';

export interface BenchmarkTable {
  available: boolean;
  metricLabel?: string;
  source?: string;
  n?: number;
  quantilesMs?: number[]; // p0..p100, 101 ascending values
}

/** Share (0..100) of pro samples SLOWER than `ms`, from a p0..p100 quantile table. */
export function shareSlower(q: number[], ms: number): number {
  if (ms < q[0]) return 100;
  if (ms >= q[q.length - 1]) return 0;
  let i = 0;
  while (q[i + 1] <= ms) i++; // last index with q[i] <= ms; q[i+1] > ms
  const cdf = (i + (ms - q[i]) / (q[i + 1] - q[i])) / (q.length - 1);
  return 100 * (1 - cdf);
}

export function compareWith(table: BenchmarkTable, medianReactionMs: number): ProComparison | null {
  const q = table.quantilesMs;
  if (!table.available || !q || q.length !== 101 || !table.n || !Number.isFinite(medianReactionMs) || medianReactionMs <= 0) return null;
  const percentile = Math.round(Math.min(99, Math.max(1, shareSlower(q, medianReactionMs))));
  return { percentile, n: table.n, metricLabel: table.metricLabel ?? '', source: table.source ?? '' };
}

export function compareToPros(medianReactionMs: number): ProComparison | null {
  return compareWith(data as BenchmarkTable, medianReactionMs);
}
