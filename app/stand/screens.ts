import {fireworks} from './showdown';
import {coaching} from '../game/championship';
import type { Feed } from './spectator';
import { PHASE_IDS } from '../game/phases';
import { city, reduced, award } from './arena';
import { MAX_PER_DAY } from './leaderboard';
// Canvas 2D screens in an original neon-geometric style. System fonts only, no images, no network.
// Everything scales with u = min(w/1280, h/720), so 1280x720 .. 4K look the same.
// `t` is milliseconds: absolute (performance.now) for attract/board, ms since the screen opened for drawResult.
import { rematchBox } from './duelLevel';
import { RESULT_SKIP_MS } from '../game/state';
import { challengeResult, replayRace, targetMs } from './challenge';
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
  ctx.fillStyle = C.bg;
  ctx.fillRect(0,0,w,h);
  city(ctx,w,h,t);
  ctx.fillStyle='#0307176b';ctx.fillRect(0,0,w,h);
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
  ctx.save();ctx.globalAlpha*=hot?.42:.18;ctx.fill();ctx.restore();ctx.stroke();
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
  if(reduced()) t=Math.floor(t/6000)*6000+3000;
  const pulse = 0.5 + 0.5 * Math.sin(t / 400);
  // Dedicated challenge card. Keep the populated scoreboard, data and demo rotations.
  const scene = Math.floor(t / ATTRACT_CARD_MS) % ATTRACT_CARDS;
  const goal = targetMs();
  if (goal !== null && (scene === 0 || (scene === 2 && !top.length))) {
    ctx.save();
    const shade=ctx.createLinearGradient(0,0,w,0);
    shade.addColorStop(0,'#050718ec'); shade.addColorStop(.45,'#050718ce');shade.addColorStop(1,'#03142208');
    ctx.fillStyle=shade; ctx.fillRect(0,0,w,h);
    ctx.translate(w/2,h/2); ctx.scale(u,u); ctx.translate(-640,-360);
    if(logoImg?.complete && logoImg.naturalWidth) ctx.drawImage(logoImg,64,33,65,65);
    text(ctx,'BEAT 281',146,68,31,C.white,'left',900);
    ctx.fillStyle='#142540';ctx.beginPath();ctx.roundRect(873,40,325,54,10);ctx.fill();
    text(ctx,'PRESS 2   /   1V1 DUEL',1035,68,23,C.cyan,'center',850);
    ctx.save();
    ctx.transform(1,0,-0.09,1,24,0);
    text(ctx,scene===0?'CAN YOU BEAT':'YOUR TARGET',76,185,69,C.white,'left',900,0,594);
    text(ctx,String(goal),78,305,188,C.cyan,'left',900,12,394);
    text(ctx,scene===0?'ms?':'ms',472,335,81,C.gold,'left',900);
    ctx.restore();
    text(ctx,'Compare your median click time',78,432,27,C.white,'left',650);
    text(ctx,'with pro return-fire data.',78,468,27,C.white,'left',650);
    ctx.fillStyle=C.pink; ctx.beginPath();ctx.roundRect(78,526,534,76,12);ctx.fill();
    text(ctx,'CLICK TO PLAY SOLO',345,565,31,'#09051b','center',900,0,500);
    text(ctx,'ONE MOUSE    /    3 DRILLS    /    ~70 SEC',78,641,22,C.white,'left',800);
    ctx.translate(948,360);
    const light=ctx.createRadialGradient(0,0,2,0,0,310);
    light.addColorStop(0,'#085d77');light.addColorStop(0.65,'#042037e6');light.addColorStop(1,'#05122800');
    ctx.fillStyle=light;ctx.fillRect(-316,-316,632,632);
    const ring=(r:number,color:string,size:number,a=0,len=TAU)=>{
      ctx.beginPath();ctx.arc(0,0,r,a,a+len);ctx.strokeStyle=color;ctx.lineWidth=size;ctx.stroke();
    };
    for(const rad of [62,84,120,168,211,243])ring(rad,'#21536b',2);
    for(let i=0;i<120;i++){
      ctx.rotate(TAU/120);ctx.fillStyle=i%5?'#35728b':C.white;
      ctx.fillRect(-1,-230,2,i%5?7:14);
    }
    const turn=t/2100;
    for(let i=0;i<3;i++)ring(191,C.cyan,6,turn+i*TAU/3,1.66);
    ring(145,C.pink,8,-turn,2.1);ring(145,C.pink,8,-turn+Math.PI,2.1);
    ring(84,C.gold,3,turn*2,4.7);
    for(let i=0;i<4;i++){ctx.rotate(Math.PI/2);ctx.fillStyle=C.white;ctx.fillRect(-2,44,4,91)}
    ctx.shadowColor=C.gold;ctx.shadowBlur=18;ctx.fillStyle=C.gold;ctx.beginPath();
    ctx.arc(0,0,22+3*pulse,0,TAU);ctx.fill();
    ctx.restore();footer(ctx,w,h,u);return;
  }
  if (logoImg?.complete && logoImg.naturalWidth) ctx.drawImage(logoImg, 24 * u, 24 * u, 96 * u, 96 * u);
  text(ctx, 'BEAT 281', w / 2, h * 0.115, 96 * u, C.cyan, 'center', 900, (18 + 18 * pulse) * u, w * 0.9);
  if (info) text(ctx, 'CLICK FOR SOLO    /    PRESS 2 FOR 1V1', w / 2, h * 0.215, 34 * u, C.white, 'center', 700, 0, w * 0.9);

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
      text(ctx, 'Your median click time vs. pro return-fire time', w / 2, mid + 89 * u, 33 * u, C.white, 'center', 700, 0, pw * 0.9);
    } else text(ctx, 'No scores yet. Be the first.', w / 2, mid + 20 * u, 44 * u, C.dim, 'center', 700, 0, pw * 0.9);
  } else if (idx === 1) {
    text(ctx, 'PRO DATA', w / 2, py + 44 * u, 34 * u, C.gold, 'center', 800);
    text(ctx, facts[(Math.floor(t / (ATTRACT_CARD_MS * ATTRACT_CARDS)) * 2) % Math.max(1, facts.length)] ?? 'Real pro reaction data inside.', w / 2, mid + 20 * u, 56 * u, C.white, 'center', 800, 0, pw * 0.9);
  } else if (idx === 2) {
    text(ctx, 'BEAT THE PROS', w / 2, mid - 40 * u, 110 * u, C.pink, 'center', 900, 24 * u, pw * 0.9);
    text(ctx, facts[2] ?? '3 drills. About 70 seconds.', w / 2, mid + 70 * u, 40 * u, C.white, 'center', 700, 0, pw * 0.92);
  } else {
    const p = reduced()?0.45:(t % 3000) / 3000, cx = w / 2 - 200 * u, nx = w / 2 + 200 * u;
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
  const sub = info && info.games > 0 ? `TODAY'S BEST ${info.best.toLocaleString('en-US')}  ·  ${info.games} ${info.games === 1 ? 'SCORE' : 'SCORES'} SAVED` : '3 DRILLS · ABOUT 70 SEC · ONE MOUSE';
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

export interface DuelView { name: string; level: number; wins: number; losses: number; rivalMs: number; elapsedMs: number | null; last: { player: number | null; rival: number } | null }
const SKY = '#38bdf8', DUEL_SCALE_MS = 600;
/** Flick-phase pro bar race (top right, under the HUD): rival (sky blue) vs player, ms margin after each target. */
export function drawDuel(ctx: Ctx, w: number, h: number, v: DuelView): void {
  const u=unit(w,h), x=w/2-92*u, bw=166*u;
  text(ctx,v.name+'  /  P'+v.level,x,18*u,16*u,SKY,'left',800,0,160*u);
  text(ctx,v.wins+' – '+v.losses,x+226*u,18*u,19*u,C.gold,'right',900,0,65*u);
  const bar=(y:number,ms:number,color:string,label:string)=>{
    text(ctx,label,x,y*u,15*u,color,'left',800);
    ctx.fillStyle='#253149';ctx.fillRect(x+60*u,(y-4)*u,bw,8*u);
    ctx.fillStyle=color;ctx.fillRect(x+60*u,(y-4)*u,bw*Math.min(1,ms/DUEL_SCALE_MS),8*u);
  };
  const time=v.elapsedMs;
  bar(46,time===null?v.last?.rival??0:Math.min(time,v.rivalMs),C.pink,'RIVAL');
  bar(71,time??v.last?.player??0,C.cyan,'YOU');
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

export interface ResultExtra { record?:boolean; ghostTotal?:number; previous?: number; linked?: boolean; level?: number; verdict?: string; title: string; rankIndex: number; date: string; best: number; games: number; card: CanvasImageSource | null; qr: boolean[][] | null }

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
  ctx.fillStyle='#03071995';ctx.fillRect(0,0,w,h);
  if(rank<=3) award(ctx,center-193*u,h*.306,u*.76,rank,t);
  if(x?.record)fireworks(ctx,w,h,t);
  label(x?.record?'NEW DAILY RECORD   /   '+run.callsign:run.callsign,.068,32,x?.record?C.gold:C.white,590);
  text(ctx, shown.toLocaleString('en-US'), center, h*.184, 116*u, C.gold, 'center', 900, 20*u, 550*u);
  label(standing(rank), .302, 48, rank === 1 ? C.gold : C.cyan, rank<=3?234:550, 900);
  if (x) {
    label(`SKILL TIER  /  ${x.title.toUpperCase()}`, .371, 25, C.white, 550);
    const target = targetMs();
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
  const ghost=x?.ghostTotal;
  const outcome=ghost===undefined?'':run.total===ghost?'TIED WITH #1':run.total>ghost?'BEAT #1 BY '+(run.total-ghost):'#1 LED BY '+(ghost-run.total);
  const flick=x?.verdict?'FLICK   /   '+x.verdict.split(' | ')[0]:'';
  label([flick,outcome].filter(Boolean).join('     •     '),.619,26,C.gold);
  if(run.phases.length) label(coaching(run),.672,23,C.white,1120,700);
  if (pro) {
    label(proLine(pro),.721,23,C.cyan);
    label(proDetail(pro),.761,16,C.white,1040,600);
  } else label('No benchmark available',.738,21);
  if (x?.level) {
    const box = rematchBox(w,h), wait = Math.ceil((RESULT_SKIP_MS-t)/1000);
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
export function drawBoard(ctx: Ctx, w: number, h: number, t: number, top: LeaderboardEntry[], highlightAt: number | null, flash: number, live: Feed|null=null): void {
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
  text(ctx, "TODAY'S TOP 10", w / 2, 64 * u, 64 * u, C.cyan, 'center', 900, 20 * u);
  text(ctx, 'BEAT 281 · play at the booth', w / 2, 116 * u, 24 * u, C.dim, 'center', 600);
  const pw = Math.min(w * 0.92, 1100 * u), px = (w - pw) / 2, py = 146 * u, ph = h - py - 44 * u;
  panel(ctx, px, py, pw, ph, u);
  const list = top.slice(0, 10);
  if (list.length) rows(ctx, list, px, py + 8 * u, pw, (ph - 16 * u) / 10, 36 * u, highlightAt, flash);
  else {
    text(ctx,'SET THE FIRST SCORE',w/2,py+ph*.28,55*u,C.white,'center',900);
    text(ctx,targetMs()?'BEAT '+targetMs()+' ms':'BEAT 281',w/2,py+ph*.51,92*u,C.cyan,'center',900,14*u);
    text(ctx,'ONE MOUSE    /    THREE DRILLS    /    ~70 SEC',w/2,py+ph*.75,30*u,C.gold);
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
  background(ctx, w, h, 0);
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
    text(ctx,'PRO RETURN-FIRE MEDIAN',0,194,21,C.cyan,'center',800);
    text(ctx,'SHARED SCORE  /  UNVERIFIED',0,218,17,C.dim,'center',700);
    ctx.restore();
  }
  text(ctx, NOTICE, w / 2, h - 18, 17, C.dim, 'center', 600, 0, w * 0.96);
}
