import { MAX_PER_DAY } from './leaderboard';
// Canvas 2D screens in an original neon-geometric style. System fonts only, no images, no network.
// Everything scales with u = min(w/1280, h/720), so 1280x720 .. 4K look the same.
// `t` is milliseconds: absolute (performance.now) for attract/board, ms since the screen opened for drawResult.
import { rematchBox } from './duelLevel';
import { RESULT_SKIP_MS } from '../game/state';
import { challengeResult, targetMs } from './challenge';
import { LOGO_URI } from './logo';
import type { LeaderboardEntry, PhaseId, ProComparison, RunResult } from '../contracts';

import { comboMult } from '../game/combo';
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
  highlightAt: number | null = null, flash = 0, startIdx = 0): void {
  list.forEach((e, i) => {
    const cy = y + rowH * (i + 0.5);
    const hot = highlightAt != null && e.at === highlightAt;
    if (hot) {
      ctx.fillStyle = `rgba(255,210,63,${0.12 + 0.25 * flash})`;
      ctx.fillRect(x, cy - rowH / 2, pw, rowH);
    }
    const col = hot ? C.gold : startIdx + i === 0 ? C.cyan : C.white;
    text(ctx, `${startIdx + i + 1}`, x + px * 1.2, cy, px, startIdx + i < 3 ? C.gold : C.dim, 'right', 800);
    text(ctx, e.callsign, x + px * 1.8, cy, px, col, 'left', 700, hot ? px * 0.6 : 0, pw * 0.5);
    text(ctx, e.medianReactionMs > 0 ? `${Math.round(e.medianReactionMs)} ms` : '—', x + pw * 0.72, cy, px * 0.75, C.dim, 'right', 600);
    text(ctx, e.total.toLocaleString('en-US'), x + pw - px * 0.6, cy, px, col, 'right', 800);
  });
}

export const NOTICE = 'Unofficial entry · not endorsed by Cloud9, JetBrains or Riot';
const footer = (ctx: Ctx, w: number, h: number, u: number) => text(ctx, NOTICE, w / 2, h - 14 * u, 14 * u, C.dim, 'center', 600, 0, w * 0.96);

export type TargetKind = 'go' | 'nogo' | 'track';
const TAU = Math.PI * 2;
function poly(ctx: Ctx, x: number, y: number, r: number, n: number): void {
  for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (TAU * i) / n; ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, y + Math.sin(a) * r); }
  ctx.closePath();
}

/** Shape AND colour per type (colourblind-safe): GO = cyan circle, NO-GO = red diamond with an X, TRACK = hexagon. s scales line widths. */
export function drawTarget(ctx: Ctx, x: number, y: number, r: number, kind: TargetKind, now: number, s = 1, hot = false): void {
  const col = kind === 'nogo' ? '#ff4d4d' : hot ? '#39ff88' : '#2ef2ff';
  ctx.save();
  ctx.shadowColor = col; ctx.shadowBlur = 25 * s; ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 5 * s;
  ctx.beginPath();
  if (kind === 'go') ctx.arc(x, y, Math.max(0, r), 0, TAU); else poly(ctx, x, y, r, kind === 'nogo' ? 4 : 6);
  ctx.stroke();
  ctx.shadowBlur = 0; ctx.lineWidth = 2 * s; ctx.beginPath();
  if (kind === 'nogo') {
    const d = r * 0.4; ctx.lineWidth = 6 * s;
    ctx.moveTo(x - d, y - d); ctx.lineTo(x + d, y + d); ctx.moveTo(x + d, y - d); ctx.lineTo(x - d, y + d); ctx.stroke();
  } else {
    if (kind === 'go') ctx.arc(x, y, r * 0.55, 0, TAU); else poly(ctx, x, y, r * 0.55, 6);
    ctx.stroke(); ctx.beginPath(); ctx.arc(x, y, Math.max(0, r * 0.16 + Math.sin(now / 90) * 2 * s), 0, TAU); ctx.fill();
  }
  ctx.restore();
}

/** Draws a QR matrix with a white quiet zone; `size` is the full square including the zone. */
export function drawQr(ctx: Ctx, m: boolean[][], x: number, y: number, size: number): void {
  const cell = size / (m.length + 8);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(x, y, size, size);
  ctx.fillStyle = '#05060f';
  m.forEach((row, j) => row.forEach((on, i) => { if (!on) return; const left = Math.round(x+(i+4)*cell), top = Math.round(y+(j+4)*cell);
    ctx.fillRect(left,top,Math.round(x+(i+5)*cell)-left,Math.round(y+(j+5)*cell)-top); }));
}

export interface AttractInfo { date: string; best: number; games: number; facts: string[] }
export const ATTRACT_CARD_MS = 6000, ATTRACT_CARDS = 4;

const logoImg = typeof Image !== 'undefined' ? Object.assign(new Image(), { src: LOGO_URI }) : null;

export function drawAttract(ctx: Ctx, w: number, h: number, t: number, top: LeaderboardEntry[], info?: AttractInfo): void {
  const u = unit(w, h);
  background(ctx, w, h, t);
  const pulse = 0.5 + 0.5 * Math.sin(t / 400);
  if (logoImg?.complete && logoImg.naturalWidth) ctx.drawImage(logoImg, 24 * u, 24 * u, 96 * u, 96 * u);
  text(ctx, 'SKYLINE REFLEX', w / 2, h * 0.115, 96 * u, C.cyan, 'center', 900, (18 + 18 * pulse) * u, w * 0.9);
  if (info) text(ctx, `DAILY CHALLENGE ${info.date}`, w / 2, h * 0.215, 34 * u, C.white, 'center', 700, 0, w * 0.9);

  // rotating card: today's top 10 / pro fact / beat the pros / demo
  const pw = Math.min(w * 0.94, 1180 * u), px = (w - pw) / 2, py = h * 0.28, ph = h * 0.5;
  const idx = Math.floor(t / ATTRACT_CARD_MS) % ATTRACT_CARDS, q = (t % ATTRACT_CARD_MS) / ATTRACT_CARD_MS;
  panel(ctx, px, py, pw, ph, u);
  ctx.globalAlpha = Math.max(0, Math.min(1, q * 8, (1 - q) * 8));
  const mid = py + ph / 2, facts = info?.facts ?? [];
  if (idx === 0) {
    text(ctx, "TODAY'S TOP 10", w / 2, py + 34 * u, 34 * u, C.gold, 'center', 800);
    if (top.length) {
      const cw = (pw - 40 * u) / 2, rh = (ph - 76 * u) / 5;
      rows(ctx, top.slice(0, 5), px + 10 * u, py + 64 * u, cw, rh, 30 * u);
      rows(ctx, top.slice(5, 10), px + 30 * u + cw, py + 64 * u, cw, rh, 30 * u, null, 0, 5);
    } else if (targetMs() !== null) {
      text(ctx, `BEAT ${targetMs()} ms`, w / 2, mid, 96 * u, C.cyan, 'center', 900, 12 * u, pw * 0.9);
      text(ctx, 'Your median click time vs. pro return-fire time', w / 2, mid + 89 * u, 33 * u, C.white, 'center', 700, 0, pw * 0.9);
    } else text(ctx, 'No scores yet. Be the first.', w / 2, mid + 20 * u, 44 * u, C.dim, 'center', 700, 0, pw * 0.9);
  } else if (idx === 1) {
    text(ctx, 'PRO DATA', w / 2, py + 44 * u, 34 * u, C.gold, 'center', 800);
    text(ctx, facts[(Math.floor(t / (ATTRACT_CARD_MS * ATTRACT_CARDS)) * 2) % Math.max(1, facts.length)] ?? 'Real pro reaction data inside.', w / 2, mid + 20 * u, 56 * u, C.white, 'center', 800, 0, pw * 0.9);
  } else if (idx === 2) {
    text(ctx, 'BEAT THE PROS', w / 2, mid - 40 * u, 110 * u, C.pink, 'center', 900, 24 * u, pw * 0.9);
    text(ctx, facts[2] ?? '3 drills. About 70 seconds.', w / 2, mid + 70 * u, 40 * u, C.white, 'center', 700, 0, pw * 0.92);
  } else {
    const p = (t % 3000) / 3000, cx = w / 2 - 200 * u, nx = w / 2 + 200 * u;
    drawTarget(ctx, cx, mid - 10 * u, 80 * u * Math.min(1, p * 6), 'go', t, u);
    ctx.globalAlpha *= 0.5; ctx.strokeStyle = C.cyan; ctx.lineWidth = 3 * u; ctx.beginPath();
    ctx.arc(cx, mid - 10 * u, 98 * u, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - p)); ctx.stroke();
    if (p > 0.8) { ctx.beginPath(); ctx.arc(cx, mid - 10 * u, 80 * u * (1 + (p - 0.8) * 4), 0, TAU); ctx.stroke(); }
    ctx.globalAlpha = Math.max(0, Math.min(1, q * 8, (1 - q) * 8));
    drawTarget(ctx, nx, mid - 10 * u, 80 * u, 'nogo', t, u);
    text(ctx, 'SHOOT THE CIRCLE', cx, mid + 110 * u, 34 * u, C.cyan, 'center', 800, 0, pw * 0.4);
    text(ctx, 'NEVER THE DIAMOND', nx, mid + 110 * u, 34 * u, '#ff4d4d', 'center', 800, 0, pw * 0.4);
  }
  ctx.globalAlpha = 1;

  ctx.globalAlpha = 0.45 + 0.55 * pulse;
  text(ctx, 'CLICK TO START', w / 2, h * 0.865, 60 * u, C.pink, 'center', 900, 24 * u, w * 0.9);
  ctx.globalAlpha = 1;
  const sub = info && info.games > 0 ? `TODAY'S BEST ${info.best.toLocaleString('en-US')}  ·  ${info.games} ${info.games === 1 ? 'SCORE' : 'SCORES'} SAVED` : '3 DRILLS · ABOUT 70 SEC · BEAT THE PROS';
  text(ctx, sub, w / 2, h * 0.93, 28 * u, C.white, 'center', 700, 0, w * 0.9);
  footer(ctx, w, h, u);
}

/** Combo meter + multiplier under the HUD bar. The multiplier is a display flourish; scoring.ts decides the points. */
export function drawCombo(ctx: Ctx, w: number, h: number, combo: number): void {
  if (combo < 2) return;
  const u = unit(w, h), mult = comboMult(combo), y = 128 * u, x = 24 * u;
  text(ctx, `COMBO ${combo}`, x, y, 44 * u, mult >= 2 ? C.gold : C.cyan, 'left', 900, 14 * u);
  text(ctx, `x${mult.toFixed(1)}`, x + 300 * u, y, 44 * u, C.white, 'left', 900);
  const seg = mult >= 3 ? 5 : combo % 5;
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i < seg || mult >= 3 ? C.gold : 'rgba(255,255,255,0.15)';
    ctx.fillRect(x + i * 46 * u, y + 34 * u, 40 * u, 10 * u);
  }
}

const TIER_COLORS = [C.gold, C.cyan, C.white, C.dim, C.dim, C.dim];
/** Big tier flash ("ELITE 187 ms") that pops and fades over ~800 ms. */
export function drawTierFlash(ctx: Ctx, w: number, h: number, label: string, tierIndex: number, ageMs: number): void {
  if (ageMs < 0 || ageMs > 800) return;
  const u = unit(w, h), pop = 1 + 0.35 * Math.max(0, 1 - ageMs / 150);
  ctx.globalAlpha = Math.min(1, (800 - ageMs) / 400);
  text(ctx, label, w / 2, h * 0.3, 64 * u * pop, TIER_COLORS[Math.min(tierIndex, 5)], 'center', 900, 22 * u, w * 0.9);
  ctx.globalAlpha = 1;
}

export const drawStorageWarn = (ctx: Ctx, w: number, h: number) => { const u = unit(w, h); text(ctx, 'SCORES NOT SAVED: MEMORY ONLY', w - 16 * u, h - 14 * u, 18 * u, '#ffb020', 'right', 700); };
export const drawMuted = (ctx: Ctx, w: number, h: number) => { const u = unit(w, h); text(ctx, 'SOUND OFF (M)', 16 * u, h - 14 * u, 18 * u, C.dim, 'left', 700); };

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

export interface DuelView { name: string; level: number; wins: number; losses: number; rivalMs: number; elapsedMs: number | null; last: { player: number | null; rival: number } | null }
const SKY = '#38bdf8', DUEL_SCALE_MS = 600;
/** Flick-phase pro bar race (top right, under the HUD): rival (sky blue) vs player, ms margin after each target. */
export function drawDuel(ctx: Ctx, w: number, h: number, v: DuelView): void {
  const u = unit(w, h), pw = 360 * u, x = w - pw - 16 * u, y = 118 * u, bw = pw - 24 * u;
  panel(ctx, x, y, pw, 112 * u, u, SKY);
  const live = v.elapsedMs !== null, pMs = live ? v.elapsedMs! : v.last?.player ?? null, rMs = live ? Math.min(v.elapsedMs!, v.rivalMs) : v.last?.rival ?? 0;
  text(ctx, `${v.name} p${v.level}`, x + 12 * u, y + 18 * u, 18 * u, SKY, 'left', 800, 0, pw * 0.6);
  text(ctx, `${v.wins} - ${v.losses}`, x + pw - 12 * u, y + 18 * u, 22 * u, C.gold, 'right', 900);
  const bar = (by: number, ms: number, col: string, label: string) => {
    ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fillRect(x + 12 * u, by, bw, 12 * u);
    ctx.fillStyle = col; ctx.fillRect(x + 12 * u, by, bw * Math.min(1, ms / DUEL_SCALE_MS), 12 * u);
    text(ctx, label, x + 12 * u, by + 24 * u, 15 * u, col, 'left', 700);
  };
  bar(y + 36 * u, rMs, SKY, `RIVAL ${live ? '' : `${v.last?.rival ?? ''} ms`}`);
  bar(y + 74 * u, pMs ?? 0, C.cyan, `YOU ${pMs === null ? (v.last ? 'MISS' : '') : live ? '' : `${Math.round(pMs)} ms`}`);
  if (!live && v.last) {
    const m = v.last.player === null ? null : Math.round(v.last.rival - v.last.player);
    text(ctx, m === null ? 'MISS' : m > 0 ? `+${m} ms` : `${m} ms`, x + pw - 12 * u, y + 98 * u, 22 * u, m !== null && m > 0 ? '#39ff88' : C.red, 'right', 900);
  }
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
export function standing(rank: number) {
  return rank > MAX_PER_DAY ? 'OUTSIDE TOP ' + MAX_PER_DAY : '#' + rank + ' TODAY';
}

export interface ResultExtra { linked?: boolean; level?: number; verdict?: string; title: string; rankIndex: number; date: string; best: number; games: number; card: CanvasImageSource | null; qr: boolean[][] | null }

export function drawResult(ctx: Ctx, w: number, h: number, t: number, run: RunResult, rank: number | null, pro: ProComparison | null, secondsLeft: number, x?: ResultExtra): void {
  const u = unit(w, h);
  background(ctx, w, h, t);
  const k = Math.max(0, Math.min(1, t / 1200));
  const shown = Math.round(run.total * (1 - Math.pow(1 - k, 3)));

  const center = w / 2;
  const label = (s: string, y: number, size: number, color = C.white, width = 1100, weight = 800) =>
    text(ctx, s, center, h * y, size * u, color, 'center', weight, 0, width * u);
  if (!rank) {
    label('No shots fired - try again', .4, 56);
    label(`Next player in ${secondsLeft}s`, .57, 34, C.cyan);
    return;
  }
  label(run.callsign, .068, 32, C.white, 600);
  text(ctx, shown.toLocaleString('en-US'), center, h*.184, 116*u, C.gold, 'center', 900, 20*u, 550*u);
  label(standing(rank), .302, 48, rank === 1 ? C.gold : C.cyan, 550, 900);
  if (x) {
    label(`RANK: ${x.title.toUpperCase()}`, .371, 25, C.white, 550);
    const target = targetMs();
    const margin = target && pro ? challengeResult(run.medianReactionMs, target) : null;
    if (target && margin) {
      panel(ctx, center-603*u,h*.048,294*u,196*u,u);
      const left = (s:string, y:number, size:number, color:string) =>
        text(ctx,s,center-456*u,h*.048+y*u,size*u,color,'center',800,0,268*u);
      const won = Math.round(run.medianReactionMs) < target;
      left(won ? 'BEAT ' + target + ' ms!' : 'BEAT ' + target + ' ms',33,25,won ? C.gold : C.cyan);
      if (won && t < 1450 && !globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
        ctx.save();
        for (let i=0; i<36; i++) {
          const f = (t - (i%6)*48)/1150;
          if (f < 0 || f > 1) continue;
          const side = i%2 ? 1 : -1;
          const px = center + side*(278 + (i*37%76)*f)*u;
          const py = h*.321 + (170*f*f - (130+i*71%184)*f)*u;
          ctx.globalAlpha = Math.sin(Math.PI*f);
          ctx.fillStyle = i%3===0 ? C.pink : i%3===1 ? C.gold : C.cyan;
          ctx.fillRect(px,py,6*u,10*u);
        }
        ctx.restore();
      }
      left(`${Math.round(run.medianReactionMs)} ms`,86,50,C.white);
      left(margin,137,30,C.gold);
      left('vs. median pro return-fire',173,17,C.white);
    }
    if (x.qr) {
      drawQr(ctx, x.qr, center+364*u, h*.045, 178*u);
      text(ctx,x.linked ? 'SCAN TO SAVE CARD' : 'SCAN FOR SCORE DATA',center+453*u,h*.045+197*u,17*u,C.white,'center',800,0,292*u);
    }
    const gap = x.best - run.total;
    label(`${x.games} ${x.games === 1 ? 'SCORE' : 'SCORES'} SAVED   /   ${gap > 0 ? gap.toLocaleString('en-US') + ' PTS TO TIE THE LEADER' : rank === 1 ? 'DAILY LEADER' : 'TIED ON POINTS'}`, .977, 17, C.white, 680);
  }
  const cw = 376*u, py = h*.417;
  run.phases.forEach((p,i) => {
    const cx = center + (i-1)*cw;
    panel(ctx,cx-cw/2+8*u,py,cw-16*u,108*u,u,i===1 ? C.pink : C.cyan);
    text(ctx,PHASES[p.id].name,cx,py+23*u,21*u,C.white,'center',800);
    text(ctx,p.score.toLocaleString('en-US')+' pts',cx,py+60*u,38*u,C.white,'center',900);
    text(ctx,Math.round(p.accuracy*100)+(p.id==='track'?'% on target':'% accuracy'),cx,py+91*u,17*u,C.cyan,'center',600);
  });
  if (x?.verdict) label('FLICK   /   '+x.verdict.split(' | ')[0],.628,31,C.gold);
  if (pro) {
    label(proLine(pro),.69,28,C.cyan);
    label(proDetail(pro),.742,18,C.white,1040,600);
  } else label('No benchmark available',.71,23);
  if (x?.level) {
    const box = rematchBox(w,h), wait = Math.ceil((RESULT_SKIP_MS-t)/1000);
    const tier = x.level === 50 ? 'HARD' : 'ELITE';
    ctx.fillStyle = wait > 0 ? '#253448' : C.cyan;
    ctx.fillRect(box.x,box.y,box.width,box.height);
    text(ctx, wait>0 ? `REMATCH IN ${wait}s` : `REMATCH   /   ${tier}`,center,box.y+box.height/2,28*u,wait>0 ? C.white : C.bg,'center',900);
  }
  label(`Next player in ${secondsLeft}s`,.932,21,C.white);
}

/** Second-screen board. highlightAt = `at` of the newest score; flash 0..1 animates it. */
export function drawBoard(ctx: Ctx, w: number, h: number, t: number, top: LeaderboardEntry[], highlightAt: number | null, flash: number): void {
  const u = unit(w, h);
  background(ctx, w, h, t);
  text(ctx, "TODAY'S TOP 10", w / 2, 64 * u, 64 * u, C.cyan, 'center', 900, 20 * u);
  text(ctx, 'SKYLINE REFLEX · play at the booth', w / 2, 116 * u, 24 * u, C.dim, 'center', 600);
  const pw = Math.min(w * 0.92, 1100 * u), px = (w - pw) / 2, py = 146 * u, ph = h - py - 44 * u;
  panel(ctx, px, py, pw, ph, u);
  const list = top.slice(0, 10);
  if (list.length) rows(ctx, list, px, py + 8 * u, pw, (ph - 16 * u) / 10, 36 * u, highlightAt, flash);
  else text(ctx, 'No scores yet today', w / 2, py + ph / 2, 44 * u, C.dim, 'center', 700);
  footer(ctx, w, h, u);
}

export interface CardData { callsign: string; total: number; title: string; medianMs: number; proText: string; date: string; qr: boolean[][] | null }
export const CARD_W = 1200, CARD_H = 630;
/** Short, anonymous QR payload: only the game callsign and the numbers shown on the card. */
export const cardPayload = (d: CardData) => `SKYLINE|${d.callsign}|${d.total}|${d.title}|${Math.round(d.medianMs)}|${d.date}`;

/** Shareable result card (draw on a CARD_W x CARD_H canvas, export with toBlob). */
export function drawCard(ctx: Ctx, d: CardData): void {
  const w = CARD_W, h = CARD_H;
  background(ctx, w, h, 0);
  ctx.fillStyle = 'rgba(5,6,15,0.55)'; ctx.fillRect(0, 0, w, h);
  const L = 60, mw = 700;
  text(ctx, 'SKYLINE REFLEX', L, 62, 40, C.cyan, 'left', 900, 12, mw);
  text(ctx, d.callsign, L, 140, 58, C.white, 'left', 800, 0, mw);
  text(ctx, d.total.toLocaleString('en-US'), L, 262, 150, C.gold, 'left', 900, 24, mw);
  text(ctx, d.title.toUpperCase(), L, 380, 64, C.pink, 'left', 900, 16, mw);
  text(ctx, d.medianMs > 0 ? `Median reaction ${Math.round(d.medianMs)} ms` : 'Median reaction n/a', L, 452, 34, C.white, 'left', 700, 0, mw);
  text(ctx, d.proText, L, 504, 28, C.cyan, 'left', 700, 0, mw);
  text(ctx, `DAILY CHALLENGE ${d.date}`, L, 556, 26, C.dim, 'left', 700, 0, mw);
  if (d.qr) { drawQr(ctx, d.qr, 800, 120, 340); text(ctx, 'SCAN FOR THE SCORE', 970, 484, 24, C.white, 'center', 700); }
  if (!d.qr && targetMs()) {
    const target = targetMs()!;
    const margin = challengeResult(d.medianMs, target);
    const color = d.medianMs > 0 && d.medianMs < target ? C.gold : C.cyan;
    ctx.save();
    ctx.translate(965,290);
    for (let i=0; i<60; i++) {
      ctx.rotate(Math.PI/30);
      ctx.fillStyle = i%5 === 0 ? color : '#235478';
      ctx.fillRect(-2,-175,4,i%5 === 0 ? 21 : 10);
    }
    text(ctx,'BEAT',0,-66,32,C.white,'center',800);
    text(ctx,target+' ms',0,0,66,color,'center',900,14,282);
    text(ctx,margin || 'TRY AGAIN',0,68,31,C.white,'center',800,0,258);
    text(ctx,'PRO RETURN-FIRE MEDIAN',0,223,21,C.cyan,'center',800);
    text(ctx,'SHARED SCORE  /  UNVERIFIED',0,266,17,C.dim,'center',700);
    ctx.restore();
  }
  text(ctx, NOTICE, w / 2, h - 18, 17, C.dim, 'center', 600, 0, w * 0.96);
}
