import { compareToPros } from './data/benchmarks';
import type { LeaderboardEntry, ProComparison } from './contracts';
import { sfx, unlockAudio } from './stand/audio';
import { installKiosk, isBoardView, startBoard } from './stand/kiosk';
import { addScore, onLeaderboardChange, setLeaderboardNamespace, topToday } from './stand/leaderboard';
import { drawAttract, drawHud, drawResult } from './stand/screens';
import { FIELD_H, FIELD_W, INSTRUCTIONS, PHASE_IDS } from './game/phases';
import { COUNTDOWN_MS, createGame, liveScore, phaseTimeLeft, pointerDown, pointerMove, pointerUp, reset, RESULT_MS, RESULT_SKIP_MS, update, type Game } from './game/state';

const canvas = document.getElementById('c') as HTMLCanvasElement;
const params = new URLSearchParams(location.search);
const autoplay = params.has('autoplay'), testMode = autoplay || params.has('test');
if (testMode) setLeaderboardNamespace('skyline-test:'); // bots/e2e never touch the real board (incl. ?test#board)

if (isBoardView()) startBoard(canvas);
else boot();

function boot() {
  const ctx = canvas.getContext('2d')!;
  const speed = autoplay ? Math.min(100, Math.max(1, Number(params.get('speed')) || 1)) : 1;

  const g: Game = createGame({ seed: () => (Math.random() * 2 ** 32) >>> 0, epoch: () => Date.now() });
  let gameNow = 0, lastTs = performance.now(), audioUnlocked = false;
  let rank: number | null = null, pro: ProComparison | null = null;
  let top: LeaderboardEntry[] = topToday(10);
  let gamesPlayed = 0, shownDay = new Date().getDate();
  onLeaderboardChange(() => { top = topToday(10); });

  if (testMode) (window as any).__skyline = {
    get gamesPlayed() { return gamesPlayed; },
    get state() { return g.mode; },
    game: g, // read-only peek for e2e tests (target position, phase, run)
    toClient: (x: number, y: number) => [fx + x * fs, fy + y * fs], // field → client px
  };

  // --- layout: CSS-pixel canvas with DPR backing store; game field letterboxed below the HUD bar ---
  let w = 0, h = 0, fs = 1, fx = 0, fy = 0;
  function resize() {
    const dpr = window.devicePixelRatio || 1;
    w = window.innerWidth; h = window.innerHeight;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const hud = 104 * Math.max(0.1, Math.min(w / 1280, h / 720)); // drawHud bar height (92u + 8u timer + gap)
    fs = Math.min(w / FIELD_W, (h - hud - 8) / FIELD_H);
    fx = (w - FIELD_W * fs) / 2; fy = hud + (h - hud - FIELD_H * fs) / 2;
  }
  resize();
  window.addEventListener('resize', resize);

  // --- particles: fixed pool, no per-frame allocation ---
  const PN = 160, P = new Float32Array(PN * 6); // x y vx vy life red
  let pi = 0;
  function burst(x: number, y: number, red: boolean) {
    for (let i = 0; i < 24; i++) {
      const o = (pi = (pi + 1) % PN) * 6, a = Math.random() * 6.283, v = 150 + Math.random() * 450;
      P[o] = x; P[o + 1] = y; P[o + 2] = Math.cos(a) * v; P[o + 3] = Math.sin(a) * v; P[o + 4] = 1; P[o + 5] = red ? 1 : 0;
    }
  }

  // --- game events → sound, particles, leaderboard ---
  function drain() {
    for (const e of g.events) {
      if (e === 'start') { sfx.start(); rank = null; pro = null; }
      else if (e === 'phase') sfx.phase();
      else if (e === 'hit') { sfx.hit(); burst(g.px, g.py, false); }
      else if (e === 'miss') { sfx.miss(); const t = g.phase?.t; if (t && !t.go && !t.alive) burst(t.x, t.y, true); }
      else if (e === 'end') {
        const run = g.run!;
        // idle run (nobody pressed during play) is not saved; drawResult shows "no shots fired" for rank null
        rank = g.presses ? addScore({ callsign: run.callsign, total: run.total, medianReactionMs: run.medianReactionMs, at: run.endedAt }) : null;
        pro = rank && run.medianReactionMs > 0 ? compareToPros(run.medianReactionMs) : null;
        top = topToday(10);
        gamesPlayed++;
        sfx.end();
      }
    }
    g.events.length = 0;
  }

  installKiosk({ onOperatorReset: () => { reset(g, gameNow); P.fill(0); rank = null; pro = null; } });

  // --- input ---
  const toFx = (cx: number) => (cx - fx) / fs, toFy = (cy: number) => (cy - fy) / fs;
  if (!autoplay) {
    canvas.addEventListener('pointerdown', e => {
      if (!audioUnlocked) { unlockAudio(); audioUnlocked = true; }
      if (e.button > 0) return; // any primary press; ignore right/middle
      canvas.setPointerCapture?.(e.pointerId);
      // timestamp the click between frames for fairer reaction times
      pointerDown(g, toFx(e.clientX), toFy(e.clientY), gameNow + Math.max(0, Math.min(e.timeStamp - lastTs, 100)));
      drain();
    });
    canvas.addEventListener('pointermove', e => pointerMove(g, toFx(e.clientX), toFy(e.clientY)));
    const up = () => pointerUp(g);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('contextmenu', e => e.preventDefault());
  }

  // --- ?autoplay bot (endurance test): drives the same input API the mouse uses ---
  let botDelay = 260;
  function bot(now: number) {
    const p = g.phase;
    if (g.mode === 'attract') { pointerDown(g, FIELD_W / 2, FIELD_H / 2, now); pointerUp(g); }
    else if (g.mode === 'result') { if (now - g.modeAt >= RESULT_SKIP_MS) { pointerDown(g, 0, 0, now); pointerUp(g); } }
    else if (g.mode === 'play' && p && !g.intro) {
      if (p.id === 'track') {
        pointerMove(g, p.t.x + 20, p.t.y);
        if (!g.down) pointerDown(g, p.t.x, p.t.y, now);
      } else {
        if (g.down) pointerUp(g);
        if (p.t.alive && p.t.go && now - p.t.spawnAt >= botDelay) {
          pointerDown(g, p.t.x, p.t.y, now); pointerUp(g);
          botDelay = 220 + Math.random() * 200;
        }
      }
    } else if (g.down) pointerUp(g);
  }

  // --- rendering ---
  function glowCircle(x: number, y: number, r: number, color: string, now: number) {
    ctx.shadowColor = color; ctx.shadowBlur = 25; ctx.strokeStyle = color; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.stroke();
    ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, r * 0.55, 0, 6.283); ctx.stroke();
    ctx.shadowBlur = 0; ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(x, y, r * 0.16 + Math.sin(now / 90) * 2, 0, 6.283); ctx.fill();
  }

  function drawField(now: number, dt: number) {
    ctx.save(); ctx.translate(fx, fy); ctx.scale(fs, fs);
    ctx.strokeStyle = 'rgba(0,229,255,0.07)'; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= FIELD_W; x += 100) { ctx.moveTo(x, 0); ctx.lineTo(x, FIELD_H); }
    for (let y = 0; y <= FIELD_H; y += 100) { ctx.moveTo(0, y); ctx.lineTo(FIELD_W, y); }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(0,229,255,0.35)'; ctx.lineWidth = 2; ctx.strokeRect(0, 0, FIELD_W, FIELD_H);

    const p = g.phase;
    if (p && !g.intro && p.t.alive) {
      const t = p.t;
      if (p.id === 'track') {
        glowCircle(t.x, t.y, t.r, g.down && Math.hypot(g.px - t.x, g.py - t.y) <= t.r ? '#39ff88' : '#00e5ff', now);
      } else {
        const col = t.go ? '#00e5ff' : '#ff3355';
        glowCircle(t.x, t.y, t.r, col, now);
        // outer arc = time left on this target
        const left = Math.max(0, (t.expireAt - now) / (t.expireAt - t.spawnAt));
        ctx.strokeStyle = col; ctx.globalAlpha = 0.5; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(t.x, t.y, t.r + 10, -1.571, -1.571 + 6.283 * left); ctx.stroke(); ctx.globalAlpha = 1;
        if (!t.go) {
          const d = t.r * 0.5; ctx.lineWidth = 6; ctx.beginPath();
          ctx.moveTo(t.x - d, t.y - d); ctx.lineTo(t.x + d, t.y + d); ctx.moveTo(t.x + d, t.y - d); ctx.lineTo(t.x - d, t.y + d); ctx.stroke();
        }
      }
    }

    const k = dt / 1000;
    for (let i = 0; i < PN; i++) {
      const o = i * 6;
      if (P[o + 4] <= 0) continue;
      P[o] += P[o + 2] * k; P[o + 1] += P[o + 3] * k; P[o + 2] *= 0.94; P[o + 3] *= 0.94; P[o + 4] -= k * 1.6;
      ctx.globalAlpha = Math.max(0, P[o + 4]);
      ctx.fillStyle = P[o + 5] ? '#ff3355' : '#7ff6ff';
      ctx.fillRect(P[o] - 3, P[o + 1] - 3, 6, 6);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function bigText(text: string, size: number, y: number, color = '#e8fbff') {
    ctx.font = `700 ${Math.round(size)}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.shadowColor = '#00e5ff'; ctx.shadowBlur = 20; ctx.fillStyle = color;
    ctx.fillText(text, w / 2, y); ctx.shadowBlur = 0;
  }

  function render(ts: number, now: number, dt: number) {
    ctx.fillStyle = '#05060f'; ctx.fillRect(0, 0, w, h);
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    const m = Math.min(w, h);
    if (g.mode === 'attract') {
      const day = new Date().getDate(); // re-read after midnight so the attract top is today's
      if (day !== shownDay) { shownDay = day; top = topToday(10); }
      drawAttract(ctx, w, h, ts, top);
    }
    else if (g.mode === 'countdown') {
      drawField(now, dt);
      bigText(String(Math.max(1, Math.ceil((COUNTDOWN_MS - (now - g.modeAt)) / 1000))), m * 0.3, h / 2);
      bigText('GET READY', m * 0.05, h / 2 + m * 0.22, '#7ff6ff');
    } else if (g.mode === 'play') {
      drawField(now, dt);
      const id = PHASE_IDS[g.phaseIndex];
      if (g.intro) {
        bigText(`PHASE ${g.phaseIndex + 1}/3  ${id.toUpperCase()}`, m * 0.09, h / 2 - m * 0.06);
        bigText(INSTRUCTIONS[id], m * 0.045, h / 2 + m * 0.05, '#7ff6ff');
        ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      }
      drawHud(ctx, w, h, id, g.phaseIndex, phaseTimeLeft(g, now), liveScore(g));
    } else if (g.run) {
      const since = now - g.modeAt;
      drawResult(ctx, w, h, since, g.run, rank, pro, Math.max(0, Math.ceil((RESULT_MS - since) / 1000)));
    }
  }

  // --- single rAF loop; game time advances in <=16 ms steps so ?speed= doesn't change behaviour ---
  function frame(ts: number) {
    const dtReal = Math.max(0, Math.min(ts - lastTs, 100)); // clamp after a hidden tab
    lastTs = ts;
    const target = gameNow + dtReal * speed;
    while (gameNow < target) {
      gameNow = Math.min(target, gameNow + 16);
      if (autoplay) bot(gameNow);
      update(g, gameNow);
      drain();
    }
    render(ts, gameNow, dtReal * speed);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
