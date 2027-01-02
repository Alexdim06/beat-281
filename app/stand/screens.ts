import {fireworks} from './showdown';
import {coaching} from '../game/championship';
import type { Feed } from './spectator';
import { PHASE_IDS } from '../game/phases';
import { reduced, award, touch } from './arena';
import { drone, figure, HOSTILE, site, TEAM } from './site';
import { PLAY, Title } from './title';
import { MAX_PER_DAY } from './leaderboard';
// Canvas 2D screens in an original neon-geometric style. System fonts only, no images, no network.
// Everything scales with u = min(w/1280, h/720), so 1280x720 .. 4K look the same.
// `t` is milliseconds: absolute (performance.now) for attract/board, ms since the screen opened for drawResult.
import { rematchBox } from './duelLevel';
import { RESULT_SKIP_MS } from '../game/state';
import { WINDOW_COUNT, type Building } from '../game/building';
import { drawBuilding } from './tower';
import { challengeResult, replayRace, targetMs } from './challenge';
import { LINEUP, lineupBeaten, proBars } from '../data/benchmarks';
import { LOGO_URI } from './logo';
import type { LeaderboardEntry, PhaseId, ProComparison, RunResult } from '../contracts';

import { comboMult } from '../game/combo';
import { PHASE_MS } from '../game/phases'; // one source of truth for the HUD timer bar
const C = { bg: '#05060f', cyan: '#2ef2ff', pink: '#ff2e88', gold: '#ffd23f', white: '#eaf6ff', dim: '#7d8bb0', red: '#ff3b3b' };
const FONT = 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';

export const PHASES: Record<PhaseId, { name: string; hint: string }> = {
  flick: { name: 'ENTRY', hint: 'Shoot every hostile fast' },
  track: { name: 'DRONE', hint: 'Keep shooting the drone' },
  hitback: { name: 'HIT BACK', hint: 'They shoot. You answer.' },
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

function background(ctx: Ctx, w: number, h: number, t = 0, dx = 0): void {
  ctx.fillStyle = C.bg;
  ctx.fillRect(0,0,w,h);
  site(ctx,w,h,t,dx);
  ctx.fillStyle='#03071759';ctx.fillRect(0,0,w,h);
}

function panel(ctx: Ctx, x: number, y: number, pw: number, ph: number, u: number, color = C.cyan): void {
  ctx.fillStyle='#060e21ed';
  ctx.beginPath();ctx.roundRect(x,y,pw,ph,12*u);ctx.fill();
  ctx.strokeStyle=color+'77';ctx.lineWidth=1.5*u;ctx.stroke();
  ctx.fillStyle=color;ctx.fillRect(x+16*u,y,42*u,3*u);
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
/** `now` animates; `hot` = the player's fire is on the drone. */
export function drawTarget(ctx: Ctx, x: number, y: number, r: number, kind: TargetKind, now: number, hot = false): void {
  if (kind === 'track') drone(ctx, x, y, r, now, hot); else figure(ctx, x, y, r, kind === 'nogo', now);
}

/** The pro answers behind the median, 50 ms per bar: blue is faster than the target. The slowest 6% run past the right edge. */
function drawPros(ctx: Ctx, x: number, y: number, bw: number, bh: number, u: number): void {
  const bars = proBars(), goal = targetMs(), most = Math.max(...bars), one = bw / bars.length, left = x - bw / 2;
  if (!bars.length || goal === null || bh < 20 * u) return;
  const at = left + (goal - 100) / 50 * one;
  const fill = (color: string, from: number, to: number) => {
    ctx.save(); ctx.beginPath(); ctx.rect(from, y - bh, to - from, bh); ctx.clip(); ctx.fillStyle = color;
    bars.forEach((b, i) => ctx.fillRect(left + i * one + 2 * u, y - bh * b / most, one - 4 * u, bh * b / most)); ctx.restore();
  };
  fill(C.cyan, left, at); fill('#3a4f7c', at, left + bw);
  ctx.fillStyle = C.gold; ctx.fillRect(at - 2 * u, y - bh - 14 * u, 4 * u, bh + 14 * u);
  text(ctx, `${goal} ms: HALF OF THE PRO ANSWERS ARE FASTER`, at + 14 * u, y - bh - 6 * u, 22 * u, C.gold, 'left', 800);
  [100, 300, 500, 700, 900].forEach(ms => text(ctx, `${ms} ms`, left + (ms - 100) / 50 * one, y + 18 * u, 18 * u, C.dim, 'center', 700));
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

/** Which card is up. Moving the mouse brings the title back and keeps it there. An upright phone has room for the title only. */
export const attractScene = (t: number, title?: Title): number => title?.held(t) || (touch() && innerHeight > innerWidth) ? 0 : Math.floor(t / ATTRACT_CARD_MS) % ATTRACT_CARDS;

export function drawAttract(ctx: Ctx, w: number, h: number, t: number, top: LeaderboardEntry[], info?: AttractInfo, title = new Title()): void {
  const u = unit(w, h), real = t, scene = attractScene(t, title);
  background(ctx, w, h, t, scene === 0 ? 34 * title.look(t) : 0);
  if(reduced()) t=Math.floor(t/6000)*6000+3000;
  const pulse = 0.5 + 0.5 * Math.sin(t / 400);
  // Dedicated challenge card. Keep the populated scoreboard, data and demo rotations.
  const goal = targetMs();
  if (goal !== null && (scene === 0 || (scene === 2 && !top.length))) {
    ctx.save();
    const shade=ctx.createLinearGradient(0,0,w,0);
    shade.addColorStop(0,'#050a14e8'); shade.addColorStop(.42,'#050a14b8');shade.addColorStop(.75,'#050a1400');
    ctx.fillStyle=shade; ctx.fillRect(0,0,w,h);
    ctx.translate(w/2,h/2); ctx.scale(u,u); ctx.translate(-640,-360);
    title.draw(ctx,real);
    if(logoImg?.complete && logoImg.naturalWidth) ctx.drawImage(logoImg,64,33,65,65);
    text(ctx,'BEAT 281',146,68,31,C.white,'left',900);
    ctx.fillStyle='#142540';ctx.beginPath();ctx.roundRect(873,40,325,54,10);ctx.fill();
    text(ctx,(touch()?'TAP HERE':'PRESS 2')+'   /   1V1 DUEL',1035,68,23,C.cyan,'center',850);
    ctx.save();
    ctx.transform(1,0,-0.09,1,24,0);
    text(ctx,scene===0?'CAN YOU BEAT':'YOUR TARGET',76,185,69,C.white,'left',900,0,594);
    text(ctx,String(goal),78,305,188,C.cyan,'left',900,12,394);
    text(ctx,scene===0?'ms?':'ms',472,335,81,C.gold,'left',900);
    ctx.restore();
    text(ctx,'They shoot first.',78,432,27,C.white,'left',650);
    text(ctx,'Pro median to hit back: '+goal+' ms. Yours?',78,468,27,C.white,'left',650);
    const over=title.onPlay(real), grow=over?5:reduced()?0:2.5*pulse;
    ctx.shadowColor=C.pink;ctx.shadowBlur=over?44:12+14*pulse;
    ctx.fillStyle=over?'#ff5fa2':C.pink; ctx.beginPath();ctx.roundRect(PLAY.x-grow,PLAY.y-grow,PLAY.w+2*grow,PLAY.h+2*grow,12);ctx.fill();ctx.shadowBlur=0;
    if(!reduced()){ // a light runs across the button
      ctx.save();ctx.beginPath();ctx.roundRect(PLAY.x,PLAY.y,PLAY.w,PLAY.h,12);ctx.clip();
      const sx=PLAY.x-120+(t%2600)/1300*(PLAY.w+240);ctx.fillStyle='#ffffff38';ctx.beginPath();ctx.moveTo(sx,PLAY.y);ctx.lineTo(sx+46,PLAY.y);ctx.lineTo(sx+12,PLAY.y+PLAY.h);ctx.lineTo(sx-34,PLAY.y+PLAY.h);ctx.fill();ctx.restore();
    }
    text(ctx,touch()?'TAP TO PLAY SOLO':'CLICK TO PLAY SOLO',345,565,31,'#09051b','center',900,0,500);
    text(ctx,(touch()?'BEST WITH A MOUSE':'ONE MOUSE')+'    /    3 DRILLS + THE CALL    /    ~90 SEC',78,641,22,C.white,'left',800);
    ctx.fillStyle='#060e21d9';ctx.beginPath();ctx.roundRect(873,102,325,36,8);ctx.fill();
    text(ctx,title.hits?'WARM-UP HITS   '+title.hits:'WARM UP: SHOOT THE DRONE',1035,121,19,title.hits?C.gold:C.white,'center',850,0,305);
    ctx.restore();
    if(touch() && h>w) text(ctx,'TURN YOUR PHONE SIDEWAYS',w/2,h/2-460*u,64*u,C.gold,'center',900,0,w*.9);
    footer(ctx,w,h,u);return;
  }
  if (logoImg?.complete && logoImg.naturalWidth) ctx.drawImage(logoImg, 24 * u, 24 * u, 96 * u, 96 * u);
  text(ctx, 'BEAT 281', w / 2, h * 0.115, 96 * u, C.cyan, 'center', 900, (18 + 18 * pulse) * u, w * 0.9);
  if (info) text(ctx, touch() ? 'TAP FOR SOLO' : 'CLICK FOR SOLO    /    PRESS 2 FOR 1V1', w / 2, h * 0.215, 34 * u, C.white, 'center', 700, 0, w * 0.9);

  // rotating card: today's top 10 / pro fact / beat the pros / demo
  const pw = Math.min(w * 0.94, 1180 * u), px = (w - pw) / 2, py = h * 0.28, ph = h * 0.5;
  const idx = Math.floor(t / ATTRACT_CARD_MS) % ATTRACT_CARDS, q = (t % ATTRACT_CARD_MS) / ATTRACT_CARD_MS;
  panel(ctx, px, py, pw, ph, u);
  ctx.globalAlpha = Math.max(0, Math.min(1, q * 8, (1 - q) * 8));
  const mid = py + ph / 2, facts = info?.facts ?? [];
  if (idx === 0 || (idx === 2 && top.length)) {
    text(ctx, "TODAY'S TOP 10", w / 2, py + 34 * u, 34 * u, C.gold, 'center', 800);
    if (top.length) {
      const cw = (pw - 40 * u) / 2, rh = (ph - 76 * u) / 5;
      rows(ctx, top.slice(0, 5), px + 10 * u, py + 64 * u, cw, rh, 30 * u);
      rows(ctx, top.slice(5, 10), px + 30 * u + cw, py + 64 * u, cw, rh, 30 * u, null, 0, 5);
    } else if (targetMs() !== null) {
      text(ctx, `BEAT ${targetMs()} ms`, w / 2, mid, 96 * u, C.cyan, 'center', 900, 12 * u, pw * 0.9);
      text(ctx, 'Your median hit-back time vs. the pros', w / 2, mid + 89 * u, 33 * u, C.white, 'center', 700, 0, pw * 0.9);
    } else text(ctx, 'No scores yet. Be the first.', w / 2, mid + 20 * u, 44 * u, C.dim, 'center', 700, 0, pw * 0.9);
  } else if (idx === 1) {
    text(ctx, 'PRO DATA', w / 2, py + 44 * u, 34 * u, C.gold, 'center', 800);
    text(ctx, facts[(Math.floor(t / (ATTRACT_CARD_MS * ATTRACT_CARDS)) * 2) % Math.max(1, facts.length)] ?? 'Real pro reaction data inside.', w / 2, py + 96 * u, 44 * u, C.white, 'center', 800, 0, pw * 0.9);
    drawPros(ctx, w / 2, py + ph - 36 * u, Math.min(pw * .9, 980 * u), ph - 190 * u, u);
  } else if (idx === 2) {
    text(ctx, 'BEAT THE PROS', w / 2, mid - 40 * u, 110 * u, C.pink, 'center', 900, 24 * u, pw * 0.9);
    text(ctx, facts[2] ?? '3 drills and The Call. About 90 seconds.', w / 2, mid + 70 * u, 40 * u, C.white, 'center', 700, 0, pw * 0.92);
  } else {
    const cx = w / 2 - 200 * u, nx = w / 2 + 200 * u;
    const body = (x: number, kind: TargetKind) => { ctx.save(); ctx.beginPath(); ctx.rect(x - 130 * u, py + 6 * u, 260 * u, mid - py + 74 * u); ctx.clip(); drawTarget(ctx, x, mid - 26 * u, 82 * u, kind, t); ctx.restore(); };
    body(cx, 'go');
    body(nx, 'nogo');
    text(ctx, 'SHOOT THE HOSTILE', cx, mid + 110 * u, 34 * u, HOSTILE, 'center', 800, 0, pw * 0.4);
    text(ctx, 'SPARE YOUR TEAM', nx, mid + 110 * u, 34 * u, TEAM, 'center', 800, 0, pw * 0.4);
  }
  ctx.globalAlpha = 1;

  ctx.globalAlpha = 0.45 + 0.55 * pulse;
  text(ctx, touch() ? 'TAP TO START' : 'CLICK TO START', w / 2, h * 0.865, 60 * u, C.pink, 'center', 900, 24 * u, w * 0.9);
  ctx.globalAlpha = 1;
  const sub = info && info.games > 0 ? `TODAY'S BEST ${info.best.toLocaleString('en-US')}  ·  ${info.games} ${info.games === 1 ? 'SCORE' : 'SCORES'} SAVED` : '3 DRILLS + THE CALL · ABOUT 90 SEC · ' + (touch() ? 'BEST WITH A MOUSE' : 'ONE MOUSE');
  text(ctx, sub, w / 2, h * 0.93, 28 * u, C.white, 'center', 700, 0, w * 0.9);
  footer(ctx, w, h, u);
}

/** Combo meter + multiplier under the HUD bar. The multiplier is a display flourish; scoring.ts decides the points. */
export function drawCombo(ctx: Ctx, w: number, h: number, combo: number): void {
  if (combo < 2) return;
  const u=unit(w,h), mult=comboMult(combo), x=w/2+228*u;
  text(ctx,'COMBO '+combo,x,27*u,21*u,C.white,'center',800,0,144*u);
  text(ctx,'×'+mult.toFixed(1),x,60*u,29*u,mult>=2?C.gold:C.cyan,'center',900);
  for(let i=0;i<5;i++){
    ctx.fillStyle=i<combo%5||mult>=3?C.gold:'#27334c';
    ctx.fillRect(x+(i*24-58)*u,80*u,20*u,4*u);
  }
}

const TIER_COLORS = [C.gold, C.cyan, C.white, C.dim, C.dim, C.dim];
/** Big tier flash ("ELITE 187 ms") that pops and fades over ~800 ms. */
export function drawTierFlash(ctx: Ctx, w: number, h: number, label: string, tierIndex: number, ageMs: number): void {
  if (ageMs < 0 || ageMs > 800) return;
  const u = unit(w, h), pop = 1 + (reduced()?0:.15) * Math.max(0, 1 - ageMs / 150);
  ctx.globalAlpha = Math.min(1, (800 - ageMs) / 400);
  text(ctx, label, w / 2 - 200*u, 48*u, 28 * u * pop, TIER_COLORS[Math.min(tierIndex, 5)], 'center', 900, 7 * u, 170*u);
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
  text(ctx, info.name, 100 * u, 34 * u, 35 * u, C.cyan, 'left', 900, 8*u,220*u);
  text(ctx, info.hint, 100 * u, 70 * u, 24 * u, C.white, 'left', 600, 0, 236*u);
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

export interface DuelView { name: string; wins: number; losses: number }
/** ENTRY and HIT BACK: one question, one score. Who shoots first, you or the pro? */
export function drawDuel(ctx: Ctx, w: number, h: number, v: DuelView): void {
  const u=unit(w,h), x=w/2+21*u, bar=226*u, n=v.wins+v.losses, share=n?v.wins/n:.5;
  text(ctx,'WHO SHOOTS FIRST?',x,15*u,14*u,C.white,'center',800);
  text(ctx,'YOU',x-113*u,49*u,20*u,C.cyan,'left',900);
  text(ctx,v.name,x+113*u,49*u,20*u,C.pink,'right',900,0,50*u);
  text(ctx,String(v.wins),x-14*u,49*u,36*u,C.cyan,'right',900,0,50*u);
  text(ctx,':',x,46*u,28*u,C.dim,'center',900);
  text(ctx,String(v.losses),x+14*u,49*u,36*u,C.pink,'left',900,0,46*u);
  ctx.fillStyle=C.pink;ctx.fillRect(x-bar/2,75*u,bar,7*u);
  ctx.fillStyle=C.cyan;ctx.fillRect(x-bar/2,75*u,bar*share,7*u);
  ctx.fillStyle=C.white;ctx.fillRect(x-bar/2+bar*share-1.5*u,71*u,3*u,15*u);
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

export interface ResultExtra { record?:boolean; ghostTotal?:number; previous?: number; previousMs?: number; linked?: boolean; level?: number; verdict?: string; title: string; rankIndex: number; /** too few scores today for a percentile */ reactionOnly?: boolean; date: string; best: number; games: number; card: CanvasImageSource | null; qr: boolean[][] | null }

export const VERDICT_MS = 2700;
/** The game's own question gets its answer first: your median against the pro one, as a race. The points come after it. */
export function drawVerdict(ctx: Ctx, w: number, h: number, t: number, yours: number, target: number, percentile: number, last?: number): void {
  const u = unit(w, h), at = replayRace(yours, target, reduced() ? Infinity : t - 250), done = reduced() || t > 300 + 5 * Math.min(yours, target), ms = Math.round(yours);
  background(ctx, w, h, t);
  ctx.fillStyle = '#030719c8'; ctx.fillRect(0, 0, w, h);
  ctx.save(); ctx.translate(w/2, h/2); ctx.scale(u, u);
  text(ctx, 'WHO HIT BACK FASTER?', 0, -295, 40, C.white, 'center', 900);
  [[ 'YOU', ms, C.cyan ], [ 'PRO', target, C.pink ]].forEach(([name, value, color], i) => {
    const y = -180 + i*140, len = 660;
    text(ctx, name as string, -560, y, 54, color as string, 'left', 900);
    ctx.fillStyle = '#ffffff22'; ctx.fillRect(-400, y - 9, len, 18);
    ctx.fillStyle = color as string; ctx.fillRect(-400, y - 9, len*at[i], 18);
    ctx.beginPath(); ctx.arc(-400 + len*at[i], y, 24, 0, TAU); ctx.fill();
    if (done) text(ctx, value + ' ms', 580, y, 74, C.white, 'right', 900, 0, 250);
  });
  if (done) {
    text(ctx, ms < target ? 'YOU BEAT ' + target + '!' : ms === target ? 'DEAD LEVEL' : 'THE PRO, THIS TIME', 0, 112, 104, ms < target ? C.gold : C.white, 'center', 900, 0, 1160);
    text(ctx, challengeResult(yours, target)!, 0, 200, 44, C.gold, 'center', 800);
    const gain = Math.round(last ?? 0) - ms;
    if (last && gain > 0) text(ctx, `${gain} ms faster than your last run`, 0, 262, 34, C.white, 'center', 800); // a rematch is a race against yourself
    else if (ms > target) text(ctx, `Still faster than ${Math.round(percentile)}% of pro answers`, 0, 262, 34, C.white, 'center', 800); // most visitors land here
  }
  text(ctx, 'Your median against the median pro return-fire, GRID pro data 2025', 0, 325, 20, C.dim, 'center', 600);
  ctx.restore();
}

export function drawResult(ctx: Ctx, w: number, h: number, t: number, run: RunResult, rank: number | null, pro: ProComparison | null, secondsLeft: number, x?: ResultExtra): void {
  const u = unit(w, h), open = t, target = targetMs();
  if (rank && x && pro && target && challengeResult(run.medianReactionMs, target)) {
    if (t < VERDICT_MS) return drawVerdict(ctx, w, h, t, run.medianReactionMs, target, pro.percentile, x.previousMs);
    t -= VERDICT_MS;
  }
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
  ctx.fillStyle='#03071995';ctx.fillRect(0,0,w,h);
  if(rank<=3) award(ctx,center-193*u,h*.306,u*.76,rank,t);
  if(x?.record)fireworks(ctx,w,h,t);
  label(x?.record?'NEW DAILY RECORD   /   '+run.callsign:run.callsign,.068,32,x?.record?C.gold:C.white,590);
  text(ctx, shown.toLocaleString('en-US'), center, h*.184, 116*u, C.gold, 'center', 900, 20*u, 550*u);
  label(standing(rank), .302, 48, rank === 1 ? C.gold : C.cyan, rank<=3?234:550, 900);
  if (x) {
    label(`${x.reactionOnly ? 'REACTION' : 'SKILL'} TIER  /  ${x.title.toUpperCase()}`, .371, 25, C.white, 550);
    const margin = target && pro ? challengeResult(run.medianReactionMs, target) : null;
    if (target && margin) {
      panel(ctx, center-603*u,h*.048,294*u,246*u,u);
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
      replayRace(run.medianReactionMs, target, reduced() ? Infinity : t - 700).forEach((at, i) => {
        const y = h*.048 + (201 + i*26)*u, from = center - 535*u, len = 200*u, color = i ? C.pink : C.cyan;
        text(ctx, i ? 'PRO' : 'YOU', center-567*u, y, 15*u, color, 'center', 800);
        ctx.fillStyle = '#ffffff22'; ctx.fillRect(from, y-2*u, len, 4*u);
        ctx.fillStyle = color; ctx.fillRect(from, y-2*u, len*at, 4*u);
        ctx.beginPath(); ctx.arc(from + len*at, y, 7*u, 0, TAU); ctx.fill();
      });
    }
    if (x.qr) {
      drawQr(ctx, x.qr, center+364*u, h*.045, 178*u);
      text(ctx,x.linked ? 'SCAN TO SAVE CARD' : 'SCAN FOR SCORE DATA',center+453*u,h*.045+197*u,17*u,C.white,'center',800,0,292*u);
    }
    const gap = x.best - run.total;
    label(`${x.games > WINDOW_COUNT ? x.games + ' SCORES SAVED' : `YOU LIT WINDOW ${x.games} OF ${WINDOW_COUNT}`}   /   ${gap > 0 ? gap.toLocaleString('en-US') + ' PTS TO TIE THE LEADER' : rank === 1 ? 'DAILY LEADER' : 'TIED ON POINTS'}   /   UNOFFICIAL ENTRY`, .977, 17, C.white, 680);
  }
  const hasCall = run.callPoints !== undefined, cw = (hasCall ? 282 : 376)*u, py = h*.417;
  run.phases.forEach((p,i) => {
    const cx = center + (i-(hasCall ? 1.5 : 1))*cw;
    panel(ctx,cx-cw/2+8*u,py,cw-16*u,108*u,u,i===1 ? C.pink : C.cyan);
    text(ctx,PHASES[p.id].name,cx,py+23*u,21*u,C.white,'center',800);
    text(ctx,p.score.toLocaleString('en-US')+' pts',cx,py+60*u,38*u,C.white,'center',900);
    text(ctx,Math.round(p.accuracy*100)+(p.id==='track'?'% on target':'% accuracy'),cx,py+91*u,17*u,C.cyan,'center',600);
  });
  if (hasCall) {
    const cx = center + 1.5*cw;
    panel(ctx,cx-cw/2+8*u,py,cw-16*u,108*u,u,C.gold);
    text(ctx,'THE CALL',cx,py+24*u,26*u,C.white,'center',800);
    text(ctx,run.callPoints!.toLocaleString('en-US')+' pts',cx,py+60*u,38*u,C.gold,'center',900);
    if (run.callRight !== undefined) text(ctx,`${run.callRight} OF 3 RIGHT`,cx,py+91*u,17*u,C.cyan,'center',600);
  }
  const ghost=x?.ghostTotal;
  const outcome=ghost===undefined?'':run.total===ghost?'TIED WITH #1':run.total>ghost?'BEAT #1 BY '+(run.total-ghost):'#1 LED BY '+(ghost-run.total);
  const flick=x?.verdict?.split(' | ')[0]??'';
  label([flick,outcome].filter(Boolean).join('     •     '),.619,26,C.gold);
  if(run.phases.length) label(coaching(run),.672,23,C.white,1120,700);
  if (pro) {
    label(proLine(pro)+'   ·   '+proDetail(pro),.712,18,C.cyan,1120,700);
    const ms = Math.round(run.medianReactionMs), beaten = lineupBeaten(ms), y = h*.761, chip = 164*u, x0 = center-267*u;
    text(ctx,'CLOUD9 2025 LINE-UP',center-564*u,y-9*u,20*u,C.white,'left',900,0,280*u);
    text(ctx,`YOU BEAT ${beaten} OF ${LINEUP.length} MEDIANS`,center-564*u,y+12*u,17*u,beaten ? C.gold : C.cyan,'left',800,0,280*u);
    LINEUP.forEach((p,i) => { // a chip lights up when the player beat that median
      const won = ms < p.medianMs && t > 900+i*140, x = x0+i*(chip+4*u);
      ctx.fillStyle = won ? C.gold : '#060e21ed'; ctx.beginPath(); ctx.roundRect(x,y-18*u,chip,36*u,8*u); ctx.fill(); ctx.strokeStyle=(won ? C.gold : C.cyan)+'77'; ctx.lineWidth=1.5*u; ctx.stroke();
      text(ctx,p.name,x+12*u,y,18*u,won ? C.bg : C.white,'left',800,0,64*u);
      text(ctx,p.medianMs+' ms',x+chip-12*u,y,18*u,won ? C.bg : C.cyan,'right',800);
    });
  } else label(run.medianReactionMs ? 'No benchmark available' : 'Hit back at least once in round 3 to compare with the pros',.738,21);
  if (x?.level) {
    const box = rematchBox(w,h), wait = Math.ceil((RESULT_SKIP_MS-open)/1000);
    const tier = x.level === 50 ? 'HARD' : 'ELITE';
    ctx.fillStyle = wait > 0 ? '#253448' : C.cyan;
    ctx.fillRect(box.x,box.y,box.width,box.height);
    text(ctx, wait>0 ? `REMATCH IN ${wait}s` : `REMATCH   /   ${tier}`,center,box.y+box.height/2,28*u,wait>0 ? C.white : C.bg,'center',900);
  }
  const change=x?.previous===undefined?null:run.total-x.previous;
  const delta=change===null?'':(change>0?'+':'')+change.toLocaleString('en-US')+' PTS VS LAST RUN    /    ';
  label(delta+`Next player in ${secondsLeft}s`,.932,21,C.white);

}

/** Second-screen board. highlightAt = `at` of the newest score; flash 0..1 animates it. */
export function drawBoard(ctx: Ctx, w: number, h: number, t: number, top: LeaderboardEntry[], highlightAt: number | null, flash: number, live: Feed|null=null, lights: Building|null=null): void {
  const u = unit(w, h);
  background(ctx, w, h, t);
  if(live){
    ctx.save();ctx.translate(w/2,h/2);ctx.scale(u,u);
    const title=(str:string,x:number,y:number,size:number,color:string,max=535)=>{
      text(ctx,str,x,y,size,color,'center',900,0,max);
    };
    const lead=top[0], racing=live.ghost!==undefined, gap=(live.ghost??lead?.total??0)-live.score;
    title('BEAT 281',-315,-290,38,C.white);
    title('LIVE   /   '+PHASES[PHASE_IDS[live.stage]].name,300,-290,35,C.cyan);
    panel(ctx,-592,-226,584,475,1,C.pink);
    title('CURRENT SCORE',-300,-163,27,C.white);
    title(live.score.toLocaleString('en-US'),-300,-61,116,C.gold);
    title(live.combo+' HIT COMBO',-300,35,33,C.cyan);
    title(live.seconds+'s LEFT',-300,155,57,C.white);
    panel(ctx,20,-226,571,475,1);
    title(racing?"TODAY’S #1":lead?"TODAY’S LEADER":"FIRST RUN",305,-163,27,C.white);
    title(racing?live.name!:lead?lead.callsign:"SET THE PACE",305,-94,40,C.cyan);
    title(racing?live.ghost!.toLocaleString('en-US'):lead?lead.total.toLocaleString('en-US'):(targetMs()??'–')+' ms',305,-9,80,C.white);
    title(racing?'AT THE SAME MOMENT':lead?'POINTS':'PRO RETURN-FIRE MEDIAN',305,60,24,C.gold);
    const msg=!lead&&!racing?'WHO’S NEXT?':gap>0?gap.toLocaleString('en-US')+' PTS TO TIE':gap===0?'LEVEL ON POINTS':(-gap).toLocaleString('en-US')+' PTS AHEAD';
    title(msg,305,163,39,C.gold);
    for(let i=0;i<3;i++){
      ctx.fillStyle=i<=live.stage?C.cyan:'#42526e';
      ctx.fillRect(-592+i*398,289,384,7);
    }
    ctx.restore();footer(ctx,w,h,u);return;
  }
  const beside = lights && w >= h, all = Math.min(w * 0.94, 1210 * u), tower = beside ? 340 * u : 0;
  const pw = Math.min(all - tower, 1100 * u), px = (w - pw - tower) / 2, py = 146 * u, ph = h - py - 44 * u, mx = px + pw / 2;
  text(ctx, "TODAY'S TOP 10", mx, 64 * u, 64 * u, C.cyan, 'center', 900, 20 * u);
  text(ctx, 'BEAT 281 · play at the booth', mx, 116 * u, 24 * u, C.dim, 'center', 600);
  if (beside) {
    ctx.fillStyle = '#04081bb8'; ctx.beginPath(); ctx.roundRect(px + pw + 20 * u, 26 * u, 320 * u, h - 70 * u, 12 * u); ctx.fill();
    drawBuilding(ctx, px + pw + 30 * u, 42 * u, 300 * u, h - 98 * u, u, lights, t, targetMs() ?? 0);
  }
  panel(ctx, px, py, pw, ph, u);
  const list = top.slice(0, 10);
  if (list.length) {
    const rh = (ph - 16 * u) / 10;
    rows(ctx, list, px + 10 * u, py + 8 * u, pw - 20 * u, rh, 36 * u, highlightAt, flash);
    for (let i = list.length; i < 10; i++) { // an open place is an invitation
      const y = py + 8 * u + rh * (i + .5), next = i === list.length;
      text(ctx, `${i + 1}`, px + 53 * u, y, 36 * u, '#3d4a6b', 'right', 800);
      text(ctx, next ? 'YOUR NAME HERE?' : 'OPEN', px + 75 * u, y, (next ? 30 : 24) * u, next ? C.white : '#3d4a6b', 'left', 700);
    }
  }
  else {
    text(ctx,'SET THE FIRST SCORE',mx,py+ph*.28,55*u,C.white,'center',900);
    text(ctx,targetMs()?'BEAT '+targetMs()+' ms':'BEAT 281',mx,py+ph*.51,92*u,C.cyan,'center',900,14*u);
    text(ctx,'ONE MOUSE    /    THREE DRILLS + THE CALL    /    ~90 SEC',mx,py+ph*.75,30*u,C.gold,'center',800,0,pw*.92);
  }
  footer(ctx, w, h, u);
}

export interface CardData { callsign: string; total: number; title: string; medianMs: number; proText: string; date: string; qr: boolean[][] | null }
export const CARD_W = 1200, CARD_H = 630;
/** Short, anonymous QR payload: only the game callsign and the numbers shown on the card. */
export const cardPayload = (d: CardData) => `BEAT281|${d.callsign}|${d.total}|${d.title}|${Math.round(d.medianMs)}|${d.date}`;

/** Shareable result card (draw on a CARD_W x CARD_H canvas, export with toBlob). */
export function drawCard(ctx: Ctx, d: CardData): void {
  const w = CARD_W, h = CARD_H;
  background(ctx, w, h);
  ctx.fillStyle = 'rgba(5,6,15,0.55)'; ctx.fillRect(0, 0, w, h);
  const L = 60, mw = 700;
  const tone=[C.cyan,C.gold,C.pink,'#a09aff','#74ffbf'][d.callsign.split('').reduce((n,c)=>n+c.charCodeAt(0),0)%5];
  ctx.strokeStyle=tone;ctx.lineWidth=3;ctx.beginPath();ctx.roundRect(16,16,w-32,h-52,22);ctx.stroke();
  for(let i=0;i<5;i++){
    ctx.fillStyle=i%2?tone:'#eeffff';ctx.beginPath();
    const pos=552+i*28;
    ctx.moveTo(pos,43);ctx.lineTo(pos+18,43);ctx.lineTo(pos+4,77);ctx.lineTo(pos-14,77);ctx.fill();
  }
  ctx.fillStyle='#050d21';ctx.beginPath();ctx.roundRect(772,46,396,522,24);ctx.fill();
  text(ctx,'PLAYER EDITION   /   '+d.callsign.slice(-2),970,82,24,tone,'center',850);
  text(ctx,'BEAT 281  •  '+d.date,970,536,19,C.dim,'center',800);
  text(ctx, 'BEAT 281', L, 62, 40, C.cyan, 'left', 900, 12, mw);
  text(ctx, d.callsign, L, 140, 58, C.white, 'left', 800, 0, mw);
  text(ctx, d.total.toLocaleString('en-US'), L, 262, 150, C.gold, 'left', 900, 24, mw);
  text(ctx, d.title.toUpperCase(), L, 380, 64, C.pink, 'left', 900, 16, mw);
  text(ctx, d.medianMs > 0 ? `Hits back in ${Math.round(d.medianMs)} ms` : 'No hit-back time', L, 452, 34, C.white, 'left', 700, 0, mw);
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
    text(ctx,'PRO RETURN-FIRE MEDIAN',0,194,21,C.cyan,'center',800);
    text(ctx,'SHARED SCORE  /  UNVERIFIED',0,218,17,C.dim,'center',700);
    ctx.restore();
  }
  text(ctx, NOTICE, w / 2, h - 18, 17, C.dim, 'center', 600, 0, w * 0.96);
}
