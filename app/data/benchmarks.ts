// Pro benchmark from aggregated GRID data (tools/grid/aggregate.py). Only aggregates are bundled.
import type { ProComparison } from '../contracts';
import data from './pro-benchmarks.json';
import lineup from './cloud9-lineup.json';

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

/** Share of pro answers in each 50 ms from 100 to 1000 ms, for the picture on the attract screen. */
export function proBars(t: BenchmarkTable = data): number[] {
  const q = t.quantilesMs;
  return t.available && q?.length === 101 ? Array.from({ length: 18 }, (_, i) => shareSlower(q, 100 + 50 * i) - shareSlower(q, 150 + 50 * i)) : [];
}

/** Short pro-data fact lines for the attract screen (aggregates only). Empty when the table is unavailable. */
export function factsFrom(t: BenchmarkTable): string[] {
  const q = t.quantilesMs;
  if (!t.available || !q || q.length !== 101 || !t.n) return [];
  return [
    `Median pro return-fire: ${q[50]} ms. Can you beat it?`,
    `Only 1 in 10 pro duels is answered in under ${q[10]} ms.`,
    `Get under ${q[25]} ms and you beat 3 pro duels in 4.`,
    `Based on ${t.n.toLocaleString('en-US')} real pro duels.`,
  ];
}

/** Cloud9's 2025 VCT Americas line-up, alphabetical: the players' medians are too close together to rank them. */
export const LINEUP = lineup.players;
/** How many of the line-up's medians `ms` beats. A tie is not a win. */
export const lineupBeaten = (ms: number) => ms > 0 ? LINEUP.filter(p => Math.round(ms) < p.medianMs).length : 0;

export const proFacts = () => {
  const all = LINEUP.map(p => p.medianMs);
  return [...factsFrom(data as BenchmarkTable), `Cloud9's 2025 line-up hits back in ${Math.min(...all)} to ${Math.max(...all)} ms. You?`];
};
