// Shared types between game (Dev A), stand/UI (Dev C) and data (Dev B). Change only by agreement (PM).
export type PhaseId = 'flick' | 'track' | 'hitback';

export interface PhaseResult {
  id: PhaseId;
  score: number;          // 0..~3000 per phase
  accuracy: number;       // 0..1
  reactionsMs: number[];  // individual reaction times in this phase (may be empty for 'track')
}

export interface RunResult {
  callsign: string;       // auto-generated, e.g. "NEON-FOX-42" (no keyboard at the booth)
  total: number;
  phases: PhaseResult[];
  callPoints?: number;    // absent from older result fixtures
  callRight?: number;
  medianReactionMs: number;
  startedAt: number;      // epoch ms
  endedAt: number;
}

export interface LeaderboardEntry {
  callsign: string;
  total: number;
  medianReactionMs: number;
  at: number;             // epoch ms
}

export interface ProComparison {
  percentile: number;     // 0..100, share of pro samples the player beat
  n: number;              // pro sample size
  metricLabel: string;    // e.g. "first-duel reaction"
  source: string;         // e.g. "VCT 2025-26 pro matches (GRID)"
}
