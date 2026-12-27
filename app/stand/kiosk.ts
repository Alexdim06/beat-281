import {showdown,isMirror,coup,COUP_MS,leadCall,LEAD_MS,type Coup,type Mirror} from './showdown';
import { crowdChannel, nextLead, validFeed, type Feed, type Lead } from './spectator';
// Booth hardening + hidden operator hotkeys + the second-screen board (#board).
import { clearToday, MAX_PER_DAY, onLeaderboardChange, topToday } from './leaderboard';
import { building } from '../game/building';
import { targetMs } from './challenge';
import { drawLight, LIGHT_MS } from './tower';
import { drawBoard } from './screens';
import { drawCall, drawCallIntro } from './call';

export function isBoardView(): boolean { return location.hash === '#board'; }

/** Full-screen live TOP 10 for a second monitor. Updates via BroadcastChannel/storage event, plus a 2 s poll fallback. */
export function startBoard(canvas: HTMLCanvasElement, test=false): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  // The drawing buffer uses physical pixels, but the layout must stay in CSS pixels.
  canvas.style.width = '100vw';
  canvas.style.height = '100vh';
  let mirror:Mirror|null=null;
  let live:Feed|null=null, received=-Infinity, lead:Lead|null=null;
  const channel=crowdChannel(test);
  if(channel) channel.onmessage=({data})=>{
    mirror=isMirror(data)?data:null;
    live=validFeed(data)?data:null;
    received=performance.now();
    lead=live&&live.stage<3?(live.ghost===undefined||!live.score?null:nextLead(lead,live.score-live.ghost,received)):null;
  };
  const target = targetMs() ?? 0;
  let day = topToday(MAX_PER_DAY), top = day.slice(0, 10), lights = building(day, target), litAt = -Infinity;
  let sig = JSON.stringify(day);
  let newestAt: number | null = top.length ? Math.max(...top.map((e) => e.at)) : null;
  let changedAt = -Infinity;
  let fallen: Coup | null = null;

  const refresh = () => {
    day = topToday(MAX_PER_DAY);
    const next = day.slice(0, 10);
    const s = JSON.stringify(day);
    if (s === sig) return;
    const prevNewest = newestAt, was = top[0], now1 = next[0];
    if (was && now1 && now1.total > was.total) fallen = { at: performance.now(), name: now1.callsign, score: now1.total, old: was.callsign, by: now1.total - was.total };
    const lit = lights.lit;
    top = next; sig = s; lights = building(day, target);
    if (lights.lit > lit) litAt = performance.now() + (fallen && performance.now() - fallen.at < COUP_MS ? COUP_MS : 0); // a fallen leader goes first
    newestAt = top.length ? Math.max(...top.map((e) => e.at)) : null;
    if (newestAt !== prevNewest) changedAt = performance.now();
  };
  onLeaderboardChange(refresh);
  // shortcut: polling covers file:// where BroadcastChannel/storage events may not cross windows; cheap at 2 s.
  setInterval(refresh, 2000);

  const frame = (t: number) => {
    const dpr = window.devicePixelRatio || 1;
    const w = Math.round(window.innerWidth * dpr), h = Math.round(window.innerHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const age = (t - changedAt) / 1000;
    const flash = age < 8 ? (0.5 + 0.5 * Math.sin(age * 8)) * (1 - age / 8) : 0;
    if(live && t-received<1500 && live.stage===3) {
      if(live.call) drawCall(ctx,w,h,live.call,t,true,live.score,live.ghost);
      else drawCallIntro(ctx,w,h,t);
    }
    else if(fallen && t-fallen.at<COUP_MS)coup(ctx,w,h,t-fallen.at,fallen);
    else if(mirror && t-received<1500)showdown(ctx,w,h,t,mirror,true);
    else {
      const on = live && t-received<1500;
      drawBoard(ctx, w, h, t, top, newestAt, flash, on?live:null, lights);
      if (!on && t>=litAt && t-litAt<LIGHT_MS) drawLight(ctx,w,h,t,t-litAt,lights,target);
      if(lead&&t-lead.at<LEAD_MS&&t-received<1500)leadCall(ctx,w,h,t-lead.at,lead.ahead,live?.name??'');
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

let installed: (() => void) | null = null;

/** Locks the page for public use. Hidden: Shift+Alt+R reset, Shift+Alt+C (twice in 3 s) clear today, Shift+Alt+B open board, Shift+Alt+S save the last result card (PNG), Shift+Alt+M mute. Returns an uninstall fn (tests). */
export function installKiosk(opts: { onStats?: () => void; onClear?: () => void; onOperatorReset: () => void; onSaveCard?: () => boolean; onToggleMute?: () => boolean }): () => void {
  installed?.();
  const prevent = (e: Event) => e.preventDefault();
  let clearArmedUntil = 0;
  let toast: HTMLDivElement | null = null;
  let toastTimer: ReturnType<typeof setTimeout> | undefined;

  const say = (msg: string, ms: number) => {
    if (!toast) {
      toast = document.createElement('div');
      toast.setAttribute('role', 'status');
      toast.style.cssText = 'position:fixed;left:50%;top:24px;transform:translateX(-50%);z-index:9999;padding:14px 24px;'
        + 'background:#1a0610;color:#ffd23f;border:2px solid #ff2e88;font:700 22px system-ui,sans-serif;pointer-events:none';
      document.body.appendChild(toast);
    }
    toast.textContent = msg;
    toast.style.display = 'block';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { if (toast) toast.style.display = 'none'; }, ms);
  };

  const onKey = (e: KeyboardEvent) => {
    if (e.ctrlKey && ['+', '-', '=', '0'].includes(e.key)) { e.preventDefault(); return; } // browser zoom
    if (!(e.shiftKey && e.altKey) || e.repeat) return;
    // e.code, not e.key: Alt changes e.key on macOS.
    if (e.code === 'KeyO') { e.preventDefault(); opts.onStats?.(); return; }
    if (document.querySelector('#activity')) return;
    if (e.code === 'KeyR') { e.preventDefault(); say('Operator reset', 1500); opts.onOperatorReset(); }
    else if (e.code === 'KeyC') {
      e.preventDefault();
      if (Date.now() < clearArmedUntil) { clearArmedUntil = 0; clearToday(); opts.onClear?.(); say("Today's leaderboard cleared · Stats reset", 2000); }
      else { clearArmedUntil = Date.now() + 3000; say("Press Shift+Alt+C again within 3 s to CLEAR scores and stats", 3000); }
    } else if (e.code === 'KeyS') {
      e.preventDefault(); say(opts.onSaveCard?.() ? 'Result card saved' : 'No result card yet', 1500);
    } else if (e.code === 'KeyM') {
      e.preventDefault(); say(opts.onToggleMute?.() ? 'Sound off' : 'Sound on', 1500);
    } else if (e.code === 'KeyB') { e.preventDefault(); window.open('#board', 'skyline-board'); }
  };
  const onWheel = (e: WheelEvent) => { if (e.ctrlKey) e.preventDefault(); }; // pinch/ctrl+wheel zoom

  const evs: [string, EventListener, AddEventListenerOptions?][] = [
    ['contextmenu', prevent], ['selectstart', prevent], ['dragstart', prevent],
    ['gesturestart', prevent], ['keydown', onKey as EventListener], ['wheel', onWheel as EventListener, { passive: false }],
  ];
  evs.forEach(([n, f, o]) => window.addEventListener(n, f, o));
  const root = document.documentElement.style;
  const prevSel = root.userSelect;
  root.userSelect = 'none';
  root.setProperty('-webkit-user-select', 'none');
  root.setProperty('touch-action', 'none');

  installed = () => {
    evs.forEach(([n, f, o]) => window.removeEventListener(n, f, o));
    root.userSelect = prevSel;
    clearTimeout(toastTimer);
    toast?.remove();
    installed = null;
  };
  return installed;
}
