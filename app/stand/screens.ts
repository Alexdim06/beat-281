// Canvas 2D screens in an original neon-geometric style. System fonts only, no images, no network.
// Everything scales with u = min(w/1280, h/720), so 1280x720 .. 4K look the same.
// `t` is milliseconds: absolute (performance.now) for attract/board, ms since the screen opened for drawResult.
import type { LeaderboardEntry, PhaseId, ProComparison, RunResult } from '../contracts';

import { PHASE_MS } from '../game/phases'; // one source of truth for the HUD timer bar
const C = { bg: '#05060f', cyan: '#2ef2ff', pink: '#ff2e88', gold: '#ffd23f', white: '#eaf6ff', dim: '#7d8bb0', red: '#ff3b3b' };
const FONT = 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';

export const PHASES: Record<PhaseId, { name: string; hint: string }> = {
  flick: { name: 'FLICK', hint: 'Click targets fast' },
  track: { name: 'TRACK', hint: 'Hold click on the moving target' },
  gonogo: { name: 'GO / NO-GO', hint: 'Shoot cyan. Never red.' },
};

type Ctx = CanvasRenderingContext2D;
const unit = (w: number, h: number) => Math.max(0.1, Math.min(w / 1280, h / 720));

function text(ctx: Ctx, s: string, x: number, y: number, px: number, color: string,
  align: CanvasTextAlign = 'center', weight = 800, glow = 0, maxW = Infinity): void {
  ctx.font = `${weight} ${Math.round(px)}px ${FONT}`;
  const wdt = ctx.measureText(s).width;
  if (wdt > maxW && wdt > 0) ctx.font = `${weight} ${Math.floor(px * maxW / wdt)}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = glow;
  ctx.fillText(s, x, y);
  ctx.shadowBlur = 0;
}

// Deterministic skyline + scrolling perspective grid.
function background(ctx: Ctx, w: number, h: number, t: number): void {
  const u = unit(w, h);
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, w, h);
  const horizon = h * 0.62;
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, '#05060f');
  sky.addColorStop(1, '#2a0b3d');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, horizon);

  ctx.lineWidth = Math.max(1, 2 * u);
  let x = 0;
  for (let i = 0; x < w; i++) {
    const bw = (40 + ((i * 37) % 70)) * u;
    const bh = (60 + ((i * 53) % 190)) * u;
    ctx.fillStyle = '#0a0c1c';
    ctx.fillRect(x, horizon - bh, bw - 4 * u, bh);
    ctx.strokeStyle = i % 3 ? 'rgba(46,242,255,0.35)' : 'rgba(255,46,136,0.45)';
    ctx.strokeRect(x, horizon - bh, bw - 4 * u, bh);
    x += bw;
  }

  ctx.fillStyle = '#07081a';
  ctx.fillRect(0, horizon, w, h - horizon);
  ctx.strokeStyle = 'rgba(255,46,136,0.35)';
  ctx.beginPath();
  const scroll = (t / 1000) % 1;
  for (let k = 0; k < 12; k++) {
    const p = (k + scroll) / 12;
    const y = horizon + (h - horizon) * p * p;
    ctx.moveTo(0, y); ctx.lineTo(w, y);
  }
  for (let k = -12; k <= 12; k++) {
    ctx.moveTo(w / 2 + k * 30 * u, horizon);
    ctx.lineTo(w / 2 + k * 260 * u, h);
  }
  ctx.stroke();
}

function panel(ctx: Ctx, x: number, y: number, pw: number, ph: number, u: number, color = C.cyan): void {
  ctx.fillStyle = 'rgba(5,6,15,0.78)';
  ctx.fillRect(x, y, pw, ph);
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1, 2 * u);
  ctx.shadowColor = color;
  ctx.shadowBlur = 12 * u;
  ctx.strokeRect(x, y, pw, ph);
  ctx.shadowBlur = 0;
}

function rows(ctx: Ctx, list: LeaderboardEntry[], x: number, y: number, pw: number, rowH: number, px: number,
  highlightAt: number | null = null, flash = 0): void {
  list.forEach((e, i) => {
    const cy = y + rowH * (i + 0.5);
    const hot = highlightAt != null && e.at === highlightAt;
    if (hot) {
      ctx.fillStyle = `rgba(255,210,63,${0.12 + 0.25 * flash})`;
      ctx.fillRect(x, cy - rowH / 2, pw, rowH);
    }
    const col = hot ? C.gold : i === 0 ? C.cyan : C.white;
    text(ctx, `${i + 1}`, x + px * 1.2, cy, px, i < 3 ? C.gold : C.dim, 'right', 800);
    text(ctx, e.callsign, x + px * 1.8, cy, px, col, 'left', 700, hot ? px * 0.6 : 0, pw * 0.5);
    text(ctx, e.medianReactionMs > 0 ? `${Math.round(e.medianReactionMs)} ms` : '—', x + pw * 0.72, cy, px * 0.75, C.dim, 'right', 600);
    text(ctx, e.total.toLocaleString('en-US'), x + pw - px * 0.6, cy, px, col, 'right', 800);
  });
}

export function drawAttract(ctx: Ctx, w: number, h: number, t: number, top: LeaderboardEntry[]): void {
  const u = unit(w, h);
  background(ctx, w, h, t);
  const pulse = 0.5 + 0.5 * Math.sin(t / 400);
  text(ctx, 'SKYLINE REFLEX', w / 2, h * 0.2, 110 * u, C.cyan, 'center', 900, (18 + 18 * pulse) * u, w * 0.9);
  text(ctx, '3 drills. One minute. Beat the pros.', w / 2, h * 0.31, 32 * u, C.white, 'center', 600, 0, w * 0.9);
  ctx.globalAlpha = 0.45 + 0.55 * pulse;
  text(ctx, 'CLICK TO START', w / 2, h * 0.45, 52 * u, C.pink, 'center', 900, 24 * u);
  ctx.globalAlpha = 1;

  const pw = Math.min(w * 0.9, 620 * u), ph = 230 * u, px = (w - pw) / 2, py = h * 0.55;
  panel(ctx, px, py, pw, ph, u);
  text(ctx, "TODAY'S TOP 5", w / 2, py + 26 * u, 22 * u, C.gold, 'center', 800);
  const list = top.slice(0, 5);
  if (list.length) rows(ctx, list, px, py + 48 * u, pw, 36 * u, 26 * u);
  else text(ctx, 'No scores yet. Be the first.', w / 2, py + ph / 2 + 16 * u, 26 * u, C.dim, 'center', 600);
}

/** phaseIndex is 0-based (0..2); displayed as 1/3..3/3. */
export function drawHud(ctx: Ctx, w: number, h: number, phase: PhaseId, phaseIndex: number, timeLeftMs: number, score: number): void {
  const u = unit(w, h);
  const info = PHASES[phase] ?? { name: String(phase).toUpperCase(), hint: '' };
  const bh = 92 * u;
  ctx.fillStyle = 'rgba(5,6,15,0.72)';
  ctx.fillRect(0, 0, w, bh);
  text(ctx, `${Math.min(3, phaseIndex + 1)}/3`, 24 * u, 34 * u, 30 * u, C.dim, 'left', 800);
  text(ctx, info.name, 100 * u, 34 * u, 40 * u, C.cyan, 'left', 900, 14 * u);
  text(ctx, info.hint, 100 * u, 70 * u, 24 * u, C.white, 'left', 600, 0, w * 0.6);
  text(ctx, score.toLocaleString('en-US'), w - 24 * u, 40 * u, 52 * u, C.gold, 'right', 900, 14 * u);
  const secs = Math.max(0, Math.ceil(timeLeftMs / 1000));
  text(ctx, `${secs}s`, w - 24 * u, 76 * u, 22 * u, secs <= 5 ? C.red : C.dim, 'right', 700);

  const frac = Math.max(0, Math.min(1, timeLeftMs / PHASE_MS));
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(0, bh, w, 8 * u);
  ctx.fillStyle = frac < 0.25 ? C.red : C.pink;
  ctx.shadowColor = ctx.fillStyle;
  ctx.shadowBlur = 12 * u;
  ctx.fillRect(0, bh, w * frac, 8 * u);
  ctx.shadowBlur = 0;
}

export function proLine(pro: ProComparison | null): string {
  if (!pro) return 'Pro comparison unavailable. Your score still counts for today.';
  const name = pro.metricLabel.replace(/\s*\(.*\)\s*$/, '');
  return `Faster than ${Math.round(pro.percentile)}% of pro ${/times?$/.test(name) ? name.replace(/time$/, 'times') : `${name} times`}`;
}

/** Small second line: "hit taken → first hit back · n = 8,915 · source". Detail comes from the label's "(...)". */
export function proDetail(pro: ProComparison): string {
  const detail = /\(([^)]*)\)\s*$/.exec(pro.metricLabel)?.[1].replace(/->/g, '→') ?? '';
  const source = pro.source.replace(/^pro tier-1 matches (.+) \(GRID\)$/, 'GRID pro data $1');
  return [detail, `n = ${pro.n.toLocaleString('en-US')}`, source].filter(Boolean).join(' · ');
}

/** t = ms since the result screen opened (drives the count-up). */
export function drawResult(ctx: Ctx, w: number, h: number, t: number, run: RunResult, rank: number | null, pro: ProComparison | null, secondsLeft: number): void {
  const u = unit(w, h);
  background(ctx, w, h, t);
  const k = Math.max(0, Math.min(1, t / 1200));
  const shown = Math.round(run.total * (1 - Math.pow(1 - k, 3)));

  text(ctx, run.callsign, w / 2, h * 0.11, 40 * u, C.white, 'center', 800, 0, w * 0.9);
  text(ctx, shown.toLocaleString('en-US'), w / 2, h * 0.26, 130 * u, C.gold, 'center', 900, 26 * u);
  // rank null = idle run (no shots), which is not saved
  text(ctx, rank ? `#${rank} TODAY` : 'No shots fired - try again', w / 2, h * 0.38, 38 * u, rank === 1 ? C.gold : rank ? C.cyan : C.pink, 'center', 900, 12 * u, w * 0.9);

  const n = Math.max(1, run.phases.length);
  const cw = Math.min(w * 0.9, 900 * u) / n, x0 = (w - cw * n) / 2, py = h * 0.45;
  run.phases.forEach((p, i) => {
    const cx = x0 + cw * (i + 0.5);
    panel(ctx, x0 + cw * i + 8 * u, py, cw - 16 * u, 110 * u, u, i % 2 ? C.pink : C.cyan);
    text(ctx, PHASES[p.id]?.name ?? p.id, cx, py + 26 * u, 22 * u, C.dim, 'center', 800);
    text(ctx, Math.round(p.score).toLocaleString('en-US'), cx, py + 62 * u, 40 * u, C.white, 'center', 900);
    text(ctx, `${Math.round(p.accuracy * 100)}% acc`, cx, py + 92 * u, 20 * u, C.dim, 'center', 600);
  });

  if (run.medianReactionMs > 0) text(ctx, `Median reaction ${Math.round(run.medianReactionMs)} ms`, w / 2, h * 0.68, 30 * u, C.white, 'center', 700);
  else if (rank) text(ctx, 'No valid reactions recorded', w / 2, h * 0.68, 30 * u, C.dim, 'center', 700);
  if (rank) text(ctx, proLine(pro), w / 2, h * 0.77, (pro ? 34 : 26) * u, pro ? C.cyan : C.dim, 'center', pro ? 800 : 600, pro ? 14 * u : 0, w * 0.94);
  if (rank && pro) text(ctx, proDetail(pro), w / 2, h * 0.83, 20 * u, C.dim, 'center', 600, 0, w * 0.94);
  text(ctx, `Next player in ${Math.max(0, Math.ceil(secondsLeft))}s`, w / 2, h * 0.92, 26 * u, C.pink, 'center', 700);
}

/** Second-screen board. highlightAt = `at` of the newest score; flash 0..1 animates it. */
export function drawBoard(ctx: Ctx, w: number, h: number, t: number, top: LeaderboardEntry[], highlightAt: number | null, flash: number): void {
  const u = unit(w, h);
  background(ctx, w, h, t);
  text(ctx, "TODAY'S TOP 10", w / 2, 64 * u, 64 * u, C.cyan, 'center', 900, 20 * u);
  text(ctx, 'SKYLINE REFLEX · play at the booth', w / 2, 116 * u, 24 * u, C.dim, 'center', 600);
  const pw = Math.min(w * 0.92, 1100 * u), px = (w - pw) / 2, py = 146 * u, ph = h - py - 24 * u;
  panel(ctx, px, py, pw, ph, u);
  const list = top.slice(0, 10);
  if (list.length) rows(ctx, list, px, py + 8 * u, pw, (ph - 16 * u) / 10, 36 * u, highlightAt, flash);
  else text(ctx, 'No scores yet today', w / 2, py + ph / 2, 44 * u, C.dim, 'center', 700);
}
