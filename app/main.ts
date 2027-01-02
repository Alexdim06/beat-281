import {Race,FaceOff} from './game/championship';
import {pace,showdown} from './stand/showdown';
import { RivalSight } from './stand/rival';
import { Title } from './stand/title';
import { callView, relay } from './stand/spectator';
import { drawCall, drawCallIntro } from './stand/call';
import { reduced, halo, touch } from './stand/arena';
import { showBoth } from './stand/both';
import { boom, BOOM_MS, falling, FALL_MS, hitMarker, HOSTILE, hurt, site, siteField, SILL, TEAM, Weapon, weatherField, WIN_TOP, WIN_W } from './stand/site';
import { boothStats, showStats } from './stand/operator';
import { shareLink, showSharedCard } from './stand/share';
import { compareToPros, proFacts } from './data/benchmarks';
import proData from './data/pro-benchmarks.json';
import { createDuel, duelResolve, duelTarget, duelVerdict, type Duel } from './game/duel';
import { loadLevel, onRematch } from './stand/duelLevel';
import type { LeaderboardEntry, ProComparison } from './contracts';
import { isMuted, sfx, toggleMute, unlockAudio } from './stand/audio';
import { isPerfect, nextCombo, tierFor, tierText } from './game/combo';
import { dailySeed, dateKey } from './game/daily';
import { encodeQr } from './stand/qr';
import { MIN_POOL, rankFor } from './stand/ranks';
import { installKiosk, isBoardView, startBoard } from './stand/kiosk';
import { addScore, allTotals, memoryOnly, onLeaderboardChange, setLeaderboardNamespace, todayStats, topToday } from './stand/leaderboard';
import { attractScene, CARD_H, CARD_W, cardPayload, drawAttract, drawCard, drawCombo, drawDuel, drawHud, drawMuted, drawResult, drawStorageWarn, drawTarget, drawTierFlash, NOTICE, PHASES, proLine, type AttractInfo, type CardData, type ResultExtra } from './stand/screens';
import { FIELD_H, FIELD_W, INSTRUCTIONS, PHASE_IDS, WINDOWS } from './game/phases';
import { COUNTDOWN_MS, createGame, liveScore, phaseTimeLeft, pointerDown, pointerMove, pointerUp, reset, RESULT_MS, RESULT_SKIP_MS, update, type Game } from './game/state';

const canvas = document.getElementById('c') as HTMLCanvasElement;
const params = new URLSearchParams(location.search);
const autoplay = params.has('autoplay'), testMode = autoplay || params.has('test');
if (testMode) setLeaderboardNamespace('skyline-test:'); // bots/e2e never touch the real board (incl. ?test#board)

if (params.has('both')) showBoth(NOTICE);
else if (location.hash.startsWith('#score=')) showSharedCard(canvas);
else if (isBoardView()) startBoard(canvas,testMode);
else boot();

function boot() {
  const ctx = canvas.getContext('2d')!;
  const speed = autoplay ? Math.min(500, Math.max(1, Number(params.get('speed')) || 1)) : 1;

  const race=new Race(testMode);
  let showDuelButton=false;
  let face:FaceOff|null=null, beat=0;
  const broadcast=relay(testMode);
  const stats = boothStats(testMode);
  const linked = location.protocol === "https:";
  const g: Game = createGame({ seed: () => (Math.random() * 2 ** 32) >>> 0, dailySeed: () => dailySeed(), epoch: () => Date.now() });
  let gameNow = 0, lastTs = performance.now(), audioUnlocked = false;
  let rank: number | null = null, pro: ProComparison | null = null;
  let top: LeaderboardEntry[] = topToday(10);
  let gamesPlayed = 0, shownDay = new Date().getDate();
  let extra: ResultExtra | null = null, cardCanvas: HTMLCanvasElement | null = null, cardName = '';
  let duel: Duel | null = null, duelLevel = 50, sight = new RivalSight();
  const gun = new Weapon(), title = new Title();
  let lead = { x: 0, y: 0, ms: 0, at: -1e9 }; // the last time the player shot before the pro
  let hurtAt = -1e9, markAt = -1e9, boomAt = -1e9, boomX = 0, boomY = 0, burstAt = 0;
  let downs: { x: number; y: number; r: number; team: boolean; at: number }[] = []; // robots on their way down
  let combo = 0, shake = 0, slowUntil = 0, flashText = '', flashTier = 0, flashAt = -1e9;
  const facts = proFacts();
  const attractInfo = (): AttractInfo => ({ date: dateKey(), ...todayStats(), facts });
  let info = attractInfo();
  const refreshBoard = () => { top = topToday(10); info = attractInfo(); };
  onLeaderboardChange(refreshBoard);

  if (testMode) (window as any).__skyline = {
    get gamesPlayed() { return gamesPlayed; },
    get state() { return g.mode; },
    get level() { return duelLevel; },
    get combo() { return combo; },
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
    const strip=52*Math.min(w/1280,h/720);
    fs = Math.min(w / FIELD_W, (h - hud - strip) / FIELD_H);
    fx = (w - FIELD_W * fs) / 2; fy = hud + (h - hud - strip - FIELD_H * fs) / 2;
  }
  resize();
  window.addEventListener('resize', resize);

  // --- particles: fixed pool, no per-frame allocation ---
  const PN = 160, P = new Float32Array(PN * 6); // x y vx vy life red
  let pi = 0, previous:number|undefined, previousMs:number|undefined;
  let lastBurst=-Infinity,bx=0,by=0;
  function burst(x: number, y: number, red: boolean) {
    if(reduced()) return;
    if(!red){lastBurst=performance.now();bx=x;by=y;}
    for (let i = 0; i < 24; i++) {
      const o = (pi = (pi + 1) % PN) * 6, a = Math.random() * 6.283, v = 150 + Math.random() * 450;
      P[o] = x; P[o + 1] = y; P[o + 2] = Math.cos(a) * v; P[o + 3] = Math.sin(a) * v; P[o + 4] = 1; P[o + 5] = red ? 1 : 0;
    }
  }

  function sparks(x: number, y: number) {
    if (reduced()) return;
    for (let i = 0; i < 5; i++) {
      const o = (pi = (pi + 1) % PN) * 6, a = Math.random() * 6.283, v = 200 + Math.random() * 380;
      P[o] = x; P[o + 1] = y; P[o + 2] = Math.cos(a) * v; P[o + 3] = Math.sin(a) * v; P[o + 4] = .7; P[o + 5] = 0;
    }
  }

  /** Builds the result card canvas (also the PNG the operator can download). */
  function makeCard(d: CardData) {
    const c = document.createElement('canvas');
    c.width = CARD_W; c.height = CARD_H;
    const cx = c.getContext('2d');
    if (!cx) return null;
    drawCard(cx, d);
    return c;
  }
  function saveCard(): boolean {
    if (!cardCanvas) return false;
    cardCanvas.toBlob(b => {
      if (!b) return;
      const a = document.createElement('a'), url = URL.createObjectURL(b);
      a.href = url; a.download = `beat281-${cardName}.png`; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, 'image/png');
    return true;
  }

  // --- game events → sound, particles, leaderboard ---
  function drain(rematchFrom?: number) {
    for (const e of g.events) {
      if (e === 'start') { sight = new RivalSight(); title.reset(); lead.at = -1e9; race.start(topToday(1)[0]);beat=0;shake=0; P.fill(0);lastBurst=-Infinity;flashAt=hurtAt=markAt=boomAt=-Infinity;gun.clear();downs=[];if(rematchFrom===undefined) previous=previousMs=undefined; cardCanvas = null; cardName = ""; duelLevel = loadLevel(rematchFrom); duel = createDuel(proData, duelLevel, (Math.random() * 2 ** 32) >>> 0); sfx.start(); rank = null; pro = null; extra = null; combo = 0; }
      else if (e === 'phase') {
        sfx.phase(); gun.clear();
        if (g.phaseIndex === 2 && g.results[1]?.accuracy > .2) { boomAt = performance.now(); shake = 16; sfx.boom(); } // enough fire on it: the drone goes down
      }
      else if (e === 'ambush') { hurtAt = performance.now(); shake = 9; sfx.ambush(); }
      else if (e === 'call-right') sfx.perfect();
      else if (e === 'call-wrong') sfx.miss();
      else if (e === 'hit') {
        const rt = g.phase?.reactions[g.phase.reactions.length - 1] ?? 0;
        combo = nextCombo(combo, true); markAt = performance.now();
        if (g.phase) downs.push({ x: g.phase.t.x, y: g.phase.t.y, r: g.phase.t.r, team: false, at: markAt });
        if (duel && g.phase) { duelTarget(duel, g.phase.t.spawnAt); duelResolve(duel, rt); if (duel.last && rt < duel.last.rival) lead = { x: g.phase.t.x, y: g.phase.t.y, ms: Math.round(duel.last.rival - rt), at: markAt }; }
        if (rt > 0) { flashText = tierText(rt); flashTier = tierFor(rt).index; flashAt = performance.now(); }
        if (rt > 0 && isPerfect(rt)) { sfx.perfect(); shake = 10; slowUntil = performance.now() + 150; burst(g.px, g.py, false); burst(g.px, g.py, false); }
        else { sfx.hit(combo); shake = 4; burst(g.px, g.py, false); }
      }
      else if (e === 'miss') {
        if (combo >= 5) sfx.crack(); else sfx.miss();
        combo = nextCombo(combo, false); shake = 6;
        const t = g.phase?.t;
        if (duel && t?.go && !t.alive && g.phase!.spawned > 0) { duelTarget(duel, t.spawnAt); duelResolve(duel, null); } // expired or too-early target: rival takes the round
        if (t && !t.go && !t.alive && Math.hypot(g.px - t.x, g.py - t.y) <= t.r && g.down) { burst(t.x, t.y, true); downs.push({ x: t.x, y: t.y, r: t.r, team: true, at: performance.now() }); }
      }
      else if (e === 'end') {
        const run = g.run!;
        const leader=topToday(1)[0];
        const pool = allTotals(); // before this run is stored, so a score never ranks against itself
        // idle run (nobody pressed during play) is not saved; drawResult shows "no shots fired" for rank null
        rank = g.presses ? addScore({ callsign: run.callsign, total: run.total, medianReactionMs: run.medianReactionMs, at: run.endedAt }) : null;
        const record=rank===1 && !!leader && run.total>leader.total;
        if(rank===1)race.save(run);
        pro = rank && run.medianReactionMs > 0 ? compareToPros(run.medianReactionMs) : null;
        if (g.presses) {
          const date = dateKey(), p = pro?.percentile ?? null;
          const r = rankFor(run.total, pool, p);
          const cd: CardData = { callsign: run.callsign, total: run.total, title: r.title, medianMs: run.medianReactionMs, proText: proLine(pro), date, qr: null };
          stats.finish(run.medianReactionMs, duelLevel !== 50);
          try { cd.qr = encodeQr(linked ? shareLink(cd) : cardPayload(cd), 'L'); } catch { /* payload too long: card without QR */ }
          cardCanvas = makeCard(cd); cardName = run.callsign;
          extra = { record,ghostTotal:race.opponent?.scores.at(-1),previous, previousMs, linked, level: duel ? duelLevel : undefined, verdict: duel ? duelVerdict(duel) : undefined, title: r.title, rankIndex: r.index, reactionOnly: pool.length < MIN_POOL, date, ...todayStats(), card: cardCanvas, qr: cd.qr };
        }

        refreshBoard();
        gamesPlayed++;
        if(record)sfx.record();else sfx.end();
      }
    }
    g.events.length = 0;
  }

  installKiosk({
    onOperatorReset: () => { face=null;reset(g, gameNow); P.fill(0); rank = null; pro = null; extra = null; duel = null; cardCanvas = null; cardName = ""; combo = 0; },
    onSaveCard: saveCard,
    onStats: () => showStats(stats, todayStats().games),
    onClear: () => {race.clear();stats.clear()},
    onToggleMute: () => toggleMute(),
  });
  window.addEventListener('keydown', e => { if (e.code === 'KeyM' && !e.repeat && !e.shiftKey && !e.altKey && !e.ctrlKey && !e.metaKey) toggleMute(); });

  // --- input ---
  const toFx = (cx: number) => (cx - fx) / fs, toFy = (cy: number) => (cy - fy) / fs;
  if (!autoplay) {
    window.addEventListener('keydown', e=>{
      if(e.repeat||e.ctrlKey||e.altKey||e.metaKey||document.querySelector('#activity'))return;
      if(e.code==='Escape'){face=null;return}
      if(g.mode!=='attract')return;
      if(e.code==='Digit2' && (!face||face.phase==='end')){
        unlockAudio();audioUnlocked=true;
        face=new FaceOff(performance.now());sfx.start();
      }else if(face&&(e.code==='KeyA'||e.code==='KeyL')){
        face.press(e.code==='KeyA'?0:1, e.timeStamp);
      }
    });
    canvas.addEventListener('pointerdown', e => {
      if(face){if(e.pointerType==='touch')face.press(e.clientX<w/2?0:1,e.timeStamp);return}
      if (!audioUnlocked) { unlockAudio(); audioUnlocked = true; }
      if(g.mode==='attract' && showDuelButton && e.button===0){
        const scale=Math.min(w/1280,h/720);
        const x=640+(e.clientX-w/2)/scale,y=360+(e.clientY-h/2)/scale;
        if(x>=873&&x<=1198&&y>=40&&y<=94){
          face=new FaceOff(performance.now());sfx.start();return;
        }
        const now=performance.now(), what=attractScene(now,title)===0?title.shoot(x,y,now):null;
        if(what){title.move(x,y,now);sfx.shot();if(what==='drone')sfx.boom();else sfx.hit(1);return;} // warm-up shots do not start the game
      }
      if (e.button > 0) return; // any primary press; ignore right/middle
      canvas.setPointerCapture?.(e.pointerId);
      // timestamp the click between frames for fairer reaction times
      const now = gameNow + Math.max(0, Math.min(e.timeStamp - lastTs, 100));
      const rematch = g.mode === 'result' && rank && duel && now - g.modeAt >= RESULT_SKIP_MS &&
        now - g.modeAt < RESULT_MS && onRematch(e.clientX, e.clientY, w, h);
      if (rematch) {previous=g.run?.total;previousMs=g.run?.medianReactionMs;reset(g, now);}
      const x = g.mode === 'play' && g.phaseIndex === 3 ? Math.max(0, Math.min(FIELD_W - 1, toFx(e.clientX))) : toFx(e.clientX);
      pointerDown(g, x, toFy(e.clientY), now);
      if (g.phaseIndex < 3 && g.phase && !g.intro && g.phase.id !== 'track') { sfx.shot(); gun.fire(performance.now(), g.px, g.py, !inWindow(g.px, g.py)); }
      drain(rematch ? duelLevel : undefined);
    });
    canvas.addEventListener('pointermove', e => {
      if (g.mode === 'attract') { const k = Math.min(w / 1280, h / 720); title.move(640 + (e.clientX - w / 2) / k, 360 + (e.clientY - h / 2) / k, performance.now()); }
      pointerMove(g, toFx(e.clientX), toFy(e.clientY), gameNow);
    });
    const up = () => pointerUp(g);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('lostpointercapture', up);
    // A round left in a hidden tab is dropped, not scored: the next visitor starts clean.
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && (g.mode === 'countdown' || g.mode === 'play')) reset(g, gameNow);
    });
    canvas.addEventListener('contextmenu', e => e.preventDefault());
  }

  // --- ?autoplay bot (endurance test): drives the same input API the mouse uses ---
  let botDelay = 260;
  const shown = speed === 1; // somebody may be watching (?both): glide to the target, fire the gun, leave time to read
  function bot(now: number) {
    const p = g.phase;
    if (g.mode === 'attract') { pointerDown(g, FIELD_W / 2, FIELD_H / 2, now); pointerUp(g); }
    else if (g.mode === 'result') { if (now - g.modeAt >= (shown ? 11000 : RESULT_SKIP_MS)) { pointerDown(g, 0, 0, now); pointerUp(g); } }
    else if (g.mode === 'play' && g.call && !g.intro) {
      if (g.down) pointerUp(g);
      if (g.call.phase === 'open' && now - g.call.startedAt >= (shown ? 2000 : 300)) {
        pointerDown(g, 400, FIELD_H / 2, now); pointerUp(g);
      }
    }
    else if (g.mode === 'play' && p && !g.intro) {
      if (p.id === 'track') {
        pointerMove(g, p.t.x + 20, p.t.y, now);
        if (!g.down) pointerDown(g, p.t.x, p.t.y, now);
      } else {
        if (g.down) pointerUp(g);
        if (shown && p.t.alive && p.t.go) pointerMove(g, g.px + (p.t.x - g.px) * .12, g.py + (p.t.y - g.py) * .12, now);
        if (p.t.alive && p.t.go && now - p.t.spawnAt >= botDelay) {
          pointerDown(g, p.t.x, p.t.y, now); pointerUp(g);
          if (shown) gun.fire(performance.now(), g.px, g.py, false);
          botDelay = 220 + Math.random() * 200;
        }
      }
    } else if (g.down) pointerUp(g);
  }

  /** Shots through an open window leave no mark on the wall. */
  const inWindow = (x: number, y: number) => WINDOWS.some(p => Math.abs(x - p.x) < WIN_W / 2 && y > p.y - WIN_TOP && y < p.y + SILL);

  // --- rendering ---
  function drawField(now: number, dt: number) {
    const real = performance.now(), p = g.phase, live = p && !g.intro;
    ctx.save(); ctx.translate(fx, fy); ctx.scale(fs, fs);
    if (h > 1440 * fs) { ctx.restore(); ctx.save(); ctx.globalAlpha = .4; site(ctx, w, h, real); ctx.globalAlpha = 1; ctx.translate(fx, fy); ctx.scale(fs, fs); } // tall screens: no black bars
    siteField(ctx); gun.marks(ctx, real);
    if (live && p.id === 'track') { // holding the button is automatic fire
      boomX = p.t.x; boomY = p.t.y;
      if (g.down && real - burstAt > 95) { burstAt = real; gun.fire(real, g.px, g.py, false); sfx.auto(); if (Math.hypot(g.px - p.t.x, g.py - p.t.y) <= p.t.r) sparks(g.px, g.py); }
    }
    downs = downs.filter(d => real - d.at < FALL_MS);
    for (const d of downs) falling(ctx, d.x, d.y, d.r, d.team, real - d.at);
    const age=(performance.now()-lastBurst)/260;
    if(age<1 && !reduced()){
      ctx.globalAlpha=.7*(1-age);ctx.strokeStyle='#ffc27a';ctx.lineWidth=5*(1-age);
      ctx.beginPath();ctx.arc(bx,by,35+90*age,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=1;
    }
    if (live && p.t.alive) {
      const t = p.t;
      if (p.id === 'track') {
        drawTarget(ctx, t.x, t.y, t.r, 'track', now, g.down && Math.hypot(g.px - t.x, g.py - t.y) <= t.r);
      } else {
        ctx.save(); ctx.beginPath(); ctx.rect(t.x - WIN_W / 2, t.y - WIN_TOP, WIN_W, WIN_TOP + SILL); ctx.clip();
        drawTarget(ctx, t.x, t.y, t.r, t.go ? 'go' : 'nogo', now); ctx.restore();
        // outer arc = time left on this target
        const left = Math.max(0, (t.expireAt - now) / (t.expireAt - t.spawnAt));
        ctx.strokeStyle = t.go ? HOSTILE : TEAM; ctx.globalAlpha = 0.6; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(t.x, t.y, t.r + 9, -1.571, -1.571 + 6.283 * left); ctx.stroke(); ctx.globalAlpha = 1;
      }
    }
    if (real - boomAt < BOOM_MS) boom(ctx, boomX, boomY, real - boomAt);
    if (live && p.id === 'hitback') hurt(ctx, p.t.x, p.t.y, p.t.r, real - hurtAt);
    if (live && duel && p.id !== 'track' && p.spawned > 0 && p.t.go) {
      if (p.t.alive) duelTarget(duel, p.t.spawnAt);
      sight.update(p.t, now, duel.rivalMs); sight.draw(ctx, now);
    }

    const k = dt / 1000;
    for (let i = 0; i < PN; i++) {
      const o = i * 6;
      if (P[o + 4] <= 0) continue;
      P[o] += P[o + 2] * k; P[o + 1] += P[o + 3] * k; P[o + 2] *= 0.94; P[o + 3] *= 0.94; P[o + 4] -= k * 1.6;
      ctx.globalAlpha = Math.max(0, P[o + 4]);
      ctx.fillStyle = P[o + 5] ? '#ff4d4d' : '#ffc27a';
      ctx.strokeStyle=ctx.fillStyle;ctx.lineWidth=3;
      ctx.beginPath();ctx.moveTo(P[o],P[o+1]);ctx.lineTo(P[o]+P[o+2]*.038,P[o+1]+P[o+3]*.038);ctx.stroke();
    }
    ctx.globalAlpha = 1;
    weatherField(ctx, real);
    if (p || g.intro) gun.draw(ctx, g.px, g.py, real, Math.min(1150, (h - fy) / fs)); // 1150: just above the lower edge of the picture
    hitMarker(ctx, bx, by, real - markAt, combo >= 5);
    const won = (real - lead.at) / 750;
    if (live && duel && p.id !== 'track' && won < 1) { // the answer to "who shoots first?", right where it happened
      ctx.save(); ctx.globalAlpha = Math.min(1, 2 * (1 - won)); ctx.font = '900 40px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 9; ctx.lineJoin = 'round'; ctx.strokeStyle = '#05080dcc'; ctx.fillStyle = TEAM;
      const tx = Math.min(1380, Math.max(220, lead.x)), ty = (lead.y > 150 ? lead.y - 112 : lead.y + 112) - (reduced() ? 0 : 18 * won), line = `FIRST BY ${lead.ms} ms`;
      ctx.strokeText(line, tx, ty); ctx.fillText(line, tx, ty); ctx.restore();
    }
    ctx.restore();
  }

  function bigText(text: string, size: number, y: number, color = '#e8fbff') {
    ctx.font = `700 ${Math.round(size)}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.shadowColor = '#00e5ff'; ctx.shadowBlur = 20; ctx.fillStyle = color;
    ctx.fillText(text, w / 2, y, w * .91); ctx.shadowBlur = 0;
  }

  function render(ts: number, now: number, dt: number) {
    ctx.fillStyle = '#05060f'; ctx.fillRect(0, 0, w, h);
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    const m = Math.min(w, h), real = performance.now();
    if (real < slowUntil) dt *= 0.25; // short slow-motion on a perfect hit: visuals only, game time is untouched
    ctx.save();
    if (shake > 0.2 && !reduced() && g.mode === "play") { ctx.translate((Math.random() - 0.5) * shake * 2, (Math.random() - 0.5) * shake * 2); shake *= Math.pow(0.9, dt / 16); }
    if (g.mode === 'attract') {
      combo = 0; cardCanvas = null; cardName = ""; duelLevel = 50;
      const day = new Date().getDate(); // re-read after midnight so the attract top is today's
      if (day !== shownDay) { shownDay = day; refreshBoard(); }
      if(face){
        const mode=face.phase;
        if(face.tick(real))face=null;
        if(face && face.phase!==mode){
          if(face.phase==='go')sfx.phase();
          if(face.phase==='end')sfx.end();
        }
      }
      if(face)showdown(ctx,w,h,ts,face);
      else {
        const scene=attractScene(ts,title);
        showDuelButton=scene===0 || (scene===2 && !top.length);
        drawAttract(ctx, w, h, ts, top, info, title);
      }
    }
    else if (g.mode === 'countdown') {
      drawField(now, dt);
      halo(ctx,w/2,h*.46,m*.177,reduced()?1:1-(now-g.modeAt)%1000/1000,'#2ef2ff');
      bigText(String(Math.max(1, Math.ceil((COUNTDOWN_MS - (now - g.modeAt)) / 1000))), m * 0.215, h * .46);
      bigText(duelLevel === 50 ? 'GET READY' : duelLevel === 35 ? 'REMATCH  /  HARD' : 'REMATCH  /  ELITE', m * 0.05, h / 2 + m * 0.22, '#7ff6ff');
      if(duel) bigText('PINK SIGHT = A SIMULATED PRO. SHOOT BEFORE IT DOES.', m*.034, h/2+m*.29, '#ff8fbb');
      const since=now-g.modeAt; if(since<380&&!reduced()&&!autoplay){ctx.globalAlpha=.6*(1-since/380)**2;ctx.fillStyle='#ffe9c4';ctx.fillRect(0,0,w,h);ctx.globalAlpha=1} // the robot fires, the round begins
      if(previous!==undefined) bigText('BEAT YOUR SCORE   /   '+previous.toLocaleString('en-US'),m*.035,h/2+m*.35,'#ffd23f');
    } else if (g.mode === 'play' && g.phaseIndex === PHASE_IDS.length) {
      const view = g.call && callView(g.call, now);
      if (g.intro || !view) drawCallIntro(ctx, w, h, real);
      else drawCall(ctx, w, h, view, real, false, liveScore(g, now), race.rivalAt(g, now));
    } else if (g.mode === 'play') {
      drawField(now, dt);
      const remaining=Math.ceil(phaseTimeLeft(g,now)/1000);
      if(!g.intro && remaining>0 && remaining<=5 && beat!==remaining){beat=remaining;sfx.pulse(remaining)}
      if(g.intro)beat=0;
      pace(ctx,w,h,liveScore(g,now),race.rivalAt(g,now),race.opponent?.name,g.intro?20:remaining,ts);
      const id = PHASE_IDS[g.phaseIndex];
      if (g.intro) {
        const band = ctx.createLinearGradient(0, 0, w, 0); band.addColorStop(0, '#04081200'); band.addColorStop(.25, '#040812d9'); band.addColorStop(.75, '#040812d9'); band.addColorStop(1, '#04081200');
        ctx.fillStyle = band; ctx.fillRect(0, h / 2 - m * 0.13, w, m * 0.24);
        bigText(`ROUND ${g.phaseIndex + 1}/3  ${PHASES[id].name}`, m * 0.09, h / 2 - m * 0.06);
        bigText(id === 'track' && touch() ? 'KEEP YOUR FINGER ON THE DRONE' : INSTRUCTIONS[id], m * 0.045, h / 2 + m * 0.05, '#7ff6ff');
        ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      }
      drawHud(ctx, w, h, id, g.phaseIndex, phaseTimeLeft(g, now), liveScore(g,now));
      if(previous!==undefined) {
        const u=Math.min(w/1280,h/720);ctx.save();ctx.font='800 '+(16*u)+'px system-ui';ctx.textAlign='right';ctx.textBaseline='middle';ctx.fillStyle='#ffdc59';
        ctx.fillText('CHASE '+previous.toLocaleString('en-US'),w-90*u,76*u,145*u);ctx.restore();
      }
      if (!g.intro && duel && g.phase && g.phase.id !== 'track') {
        const t = g.phase.t;
        if (t.alive && t.go) duelTarget(duel, t.spawnAt);
        drawDuel(ctx, w, h, { name: duel.rival.name, wins: duel.wins, losses: duel.losses });
      }
      if (!g.intro) { drawCombo(ctx, w, h, combo); drawTierFlash(ctx, w, h, flashText, flashTier, real - flashAt); }
    } else if (g.run) {
      const since = now - g.modeAt;
      drawResult(ctx, w, h, since, g.run, rank, pro, Math.max(0, Math.ceil((RESULT_MS - since) / 1000)), extra ?? undefined);
    }
    ctx.restore();
    if (isMuted()) drawMuted(ctx, w, h);
    if (memoryOnly()) drawStorageWarn(ctx, w, h);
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
      if(g.mode==="countdown"||g.mode==="play")race.sample(g,gameNow);
    }
    broadcast(g,gameNow,combo,ts,race.rivalAt(g,gameNow),race.opponent?.name,face);
    render(ts, gameNow, dtReal * speed);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
