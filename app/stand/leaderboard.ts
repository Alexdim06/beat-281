// Daily local leaderboard. Persists to localStorage ("skyline:day:YYYY-MM-DD"), falls back to memory
// if storage is missing/blocked/corrupt. Syncs other windows (the #board screen) via BroadcastChannel
// and the "storage" event; startBoard() also polls as a last resort (see kiosk.ts).
import type { LeaderboardEntry } from '../contracts';

let PREFIX = 'skyline:day:';
export const MAX_PER_DAY = 1000; // At 90 seconds per round, one mouse can finish at most 960 rounds in 24 hours.
export const KEEP_DAYS = 7;

const mem = new Map<string, LeaderboardEntry[]>(); // used when localStorage is unusable
const unsaved = new Set<string>(); // keys whose last storage write failed: memory is newer than storage
const listeners = new Set<() => void>();
let channel: BroadcastChannel | null = null;
let wired = false;

/** Separate storage + sync channel, e.g. 'skyline-test:' for ?autoplay/?test so bots never touch the real board. Call before any other leaderboard function. */
export function setLeaderboardNamespace(ns: string): void { PREFIX = `${ns}day:`; }

function dayKey(ms = Date.now()): string {
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${PREFIX}${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function store(): Storage | null {
  try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; }
}

function valid(e: unknown): e is LeaderboardEntry {
  const x = e as LeaderboardEntry;
  return !!x && typeof x.callsign === 'string' && Number.isFinite(x.total)
    && Number.isFinite(x.medianReactionMs) && Number.isFinite(x.at);
}

// Higher total wins; tie → faster median reaction (0 = no hits, so slowest); tie → whoever set it first.
function cmp(a: LeaderboardEntry, b: LeaderboardEntry): number {
  return b.total - a.total || (a.medianReactionMs || Infinity) - (b.medianReactionMs || Infinity) || a.at - b.at;
}

function read(key: string): LeaderboardEntry[] {
  const s = store();
  if (s && !unsaved.has(key)) {
    try {
      const raw = s.getItem(key);
      if (raw != null) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) return arr.filter(valid).sort(cmp);
      }
    } catch { /* corrupt or blocked: fall through to memory */ }
  }
  return (mem.get(key) ?? []).slice();
}

function write(key: string, list: LeaderboardEntry[]): void {
  mem.set(key, list);
  const s = store();
  if (!s) { unsaved.add(key); return; }
  try {
    s.setItem(key, JSON.stringify(list));
    unsaved.delete(key);
    pruneOldDays(s);
  } catch { unsaved.add(key); } // quota/blocked: memory copy serves this window only
}

function pruneOldDays(s: Storage): void {
  const cutoff = dayKey(Date.now() - KEEP_DAYS * 86400000);
  const old: string[] = [];
  for (let i = 0; i < s.length; i++) {
    const k = s.key(i);
    if (k && k.startsWith(PREFIX) && k < cutoff) old.push(k); // ISO dates sort lexicographically
  }
  old.forEach((k) => s.removeItem(k));
  for (const k of mem.keys()) if (k < cutoff) mem.delete(k);
}

function emit(): void { listeners.forEach((cb) => { try { cb(); } catch { /* one bad listener must not kill others */ } }); }

function notifyOthers(): void {
  try { channel?.postMessage('changed'); } catch { /* channel closed */ }
}

function wire(): void {
  if (wired) return;
  wired = true;
  try { channel = new BroadcastChannel(PREFIX); channel.onmessage = emit; } catch { channel = null; }
  try { window.addEventListener('storage', (e) => { if (!e.key || e.key.startsWith(PREFIX)) emit(); }); } catch { /* no window */ }
}

/** Adds a score for today; returns its 1-based rank among today's scores (even if pruned by the cap). */
export function addScore(e: LeaderboardEntry): number {
  wire();
  const key = dayKey();
  const list = read(key);
  list.push(e);
  list.sort(cmp);
  const rank = list.indexOf(e) + 1;
  write(key, list.slice(0, MAX_PER_DAY));
  emit();
  notifyOthers();
  return rank;
}

export function topToday(n: number): LeaderboardEntry[] {
  return read(dayKey()).slice(0, Math.max(0, n));
}

/** Totals of every stored score (all kept days), e.g. as the pool for rank percentiles. */
export function allTotals(): number[] {
  const keys = new Set([...mem.keys()].filter((k) => k.startsWith(PREFIX)));
  try { const s = store(); for (let i = 0; s && i < s.length; i++) { const k = s.key(i); if (k?.startsWith(PREFIX)) keys.add(k); } } catch { /* blocked */ }
  return [...keys].flatMap((k) => read(k).map((e) => e.total));
}

/** Today's best score and number of saved games today (the booth has no logins, so this is all the "streak" there is). */
export function todayStats(): { best: number; games: number } {
  const list = read(dayKey());
  return { best: list[0]?.total ?? 0, games: list.length };
}

/** True when today's scores live only in this window's memory (storage missing/blocked/full): the operator must know. */
export const memoryOnly = (): boolean => unsaved.has(dayKey());

export function clearToday(): void {
  wire();
  const key = dayKey();
  mem.delete(key);
  unsaved.delete(key);
  try { store()?.removeItem(key); } catch { /* ignore */ }
  emit();
  notifyOthers();
}

export function onLeaderboardChange(cb: () => void): () => void {
  wire();
  listeners.add(cb);
  return () => { listeners.delete(cb); };
}
