// Captures the REAL built game (dist/index.html over file://) with human-paced mouse input, then builds clips, README GIF and a rough cut.
// Run from src/: npm run build && node tools/capture/capture.mjs      (zero cost, offline; ffmpeg must be on PATH or /opt/homebrew/bin)
import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const SRC = path.resolve(import.meta.dirname, '../..');
const VIDEO = path.resolve(SRC, '../video'), CLIPS = path.join(VIDEO, 'clips'), TMP = path.join(VIDEO, 'tmp');
const GAME = pathToFileURL(path.join(SRC, 'dist/index.html')).href;
const FF = fs.existsSync('/opt/homebrew/bin/ffmpeg') ? '/opt/homebrew/bin/ffmpeg' : 'ffmpeg';
const NOW = new Date('2026-12-19T12:00:00');
for (const d of [CLIPS, TMP]) fs.mkdirSync(d, { recursive: true });
const ff = (...a) => execFileSync(FF, ['-y', '-loglevel', 'error', ...a], { stdio: 'inherit' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const rnd = (a, b) => a + Math.random() * (b - a);
const ease = t => t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;

// Cursor dot (Playwright videos have no pointer); added to the page only while recording.
const CURSOR = () => addEventListener('DOMContentLoaded', () => {
  const d = document.createElement('div');
  d.style.cssText = 'position:fixed;z-index:99999;width:22px;height:22px;margin:-11px 0 0 -11px;border:2px solid #fff;border-radius:50%;background:rgba(255,255,255,.25);pointer-events:none;left:-50px;top:-50px;box-shadow:0 0 6px #000';
  document.body.appendChild(d);
  addEventListener('mousemove', e => { d.style.left = e.clientX + 'px'; d.style.top = e.clientY + 'px'; }, true);
  addEventListener('mousedown', () => d.style.background = 'rgba(255,255,255,.8)', true);
  addEventListener('mouseup', () => d.style.background = 'rgba(255,255,255,.25)', true);
});

async function session(browser, size, fn) {
  const dir = fs.mkdtempSync(path.join(TMP, 'rec-'));
  const ctx = await browser.newContext({ viewport: size, deviceScaleFactor: 1, recordVideo: { dir, size }, timezoneId: 'UTC' });
  await ctx.addInitScript(CURSOR);
  const open = async (hash = '') => {
    const p = await ctx.newPage();
    await p.clock.install({ time: NOW });
    await p.goto(GAME + '?test' + hash);
    await p.waitForFunction(() => document.querySelector('canvas'));
    return p;
  };
  const t0 = Date.now(), marks = {};
  const mark = k => { marks[k] = (Date.now() - t0) / 1000; };
  await fn({ open, mark, ctx });
  const pages = ctx.pages();
  const files = await Promise.all(pages.map(p => p.video().path()));
  await ctx.close(); // flushes videos
  return { files, marks };
}

/** Human-like cursor: eased path with small jitter. */
function human(page) {
  let cx = 960, cy = 540;
  return {
    async to(x, y, ms = rnd(110, 170)) {
      const x0 = cx, y0 = cy, n = Math.max(4, Math.round(ms / 16));
      for (let i = 1; i <= n; i++) {
        const e = ease(i / n);
        await page.mouse.move(x0 + (x - x0) * e + (i < n ? rnd(-1.5, 1.5) : 0), y0 + (y - y0) * e + (i < n ? rnd(-1.5, 1.5) : 0));
        await sleep(ms / n);
      }
      cx = x; cy = y;
    },
    pos: () => [cx, cy],
    set(x, y) { cx = x; cy = y; },
  };
}

/** Plays one full run. __skyline (?test) is only read to locate targets; input is real mouse events. */
async function playRun(page, mark) {
  const m = human(page);
  const vp = page.viewportSize(); await m.to(vp.width / 2, vp.height * 0.52, 400); await sleep(600);
  mark('click'); await page.mouse.down(); await sleep(70); await page.mouse.up();
  let down = false, seen = '', seenAt = 0, lastPhase = '';
  const deadline = Date.now() + 110000;
  for (;;) {
    if (Date.now() > deadline) throw new Error('playRun timeout ' + JSON.stringify(await page.evaluate(() => ({ m: __skyline.game.mode, p: __skyline.game.phase?.id, i: __skyline.game.intro }))));
    const s = await page.evaluate(() => {
      const k = window.__skyline, g = k.game, p = g.phase;
      return { mode: g.mode, intro: g.intro, id: p?.id, alive: !!p?.t.alive, go: !!p?.t.go, xy: p ? k.toClient(p.t.x, p.t.y) : null };
    });
    if (s.mode === 'result') break;
    if (s.mode === 'play' && !s.intro && s.id && s.id !== lastPhase) { lastPhase = s.id; mark(s.id); }
    if (s.mode !== 'play' || s.intro || !s.id || !s.xy) {
      if (down) { await page.mouse.up(); down = false; }
      await sleep(15); continue;
    }
    if (s.id === 'track') { // follow the moving target with a little lag
      const [x, y] = m.pos(), nx = x + (s.xy[0] - x) * 0.45 + rnd(-2, 2), ny = y + (s.xy[1] - y) * 0.45 + rnd(-2, 2);
      await page.mouse.move(nx, ny); m.set(nx, ny);
      if (!down) { await page.mouse.down(); down = true; }
      await sleep(16);
    } else {
      if (down) { await page.mouse.up(); down = false; }
      const k = s.alive ? s.xy.join(',') : '';
      if (k !== seen) { seen = k; seenAt = Date.now(); }
      if (s.alive && s.go && Date.now() - seenAt >= 20) {
        // reaction 180-260 ms after the target appeared, split into thinking time + eased travel
        const total = rnd(180, 260), travel = rnd(90, 130);
        await sleep(Math.max(0, total - travel - (Date.now() - seenAt)));
        await m.to(s.xy[0] + rnd(-5, 5), s.xy[1] + rnd(-5, 5), travel);
        await page.mouse.down(); await sleep(rnd(40, 80)); await page.mouse.up();
        seen = '';
      } else await sleep(5);
    }
  }
  if (down) await page.mouse.up();
  mark('result');
}

// ---------- main ----------
const FULL = { width: 1920, height: 1080 }, HALF = { width: 960, height: 1080 };
const out = n => path.join(CLIPS, n);
const cut = (src, dst, ss, t) => ff('-ss', String(ss), '-i', src, '-t', String(t), '-r', '30', '-vf', 'scale=1920:1080,format=yuv420p', '-c:v', 'libx264', '-crf', '16', '-preset', 'fast', '-an', dst);
const norm = (src, dst) => ff('-i', src, '-r', '30', '-vf', 'scale=1920:1080,format=yuv420p', '-c:v', 'libx264', '-crf', '16', '-preset', 'fast', '-an', dst);

const browser = await chromium.launch();
try {
  // 1) attract (4 s)   (ONLY=split re-captures just the split clip)
  if (!process.env.ONLY) {
  const att = await session(browser, FULL, async ({ open }) => { const p = await open(); await sleep(1500); await p.waitForTimeout(0); await sleep(5500); });
  cut(att.files[0], out('01-attract.mp4'), 1.8, 4);

  // 2) one full human-paced run -> countdown+flick, track, gonogo, result
  let marks, file;
  ({ files: [file], marks } = await session(browser, FULL, async ({ open, mark }) => {
    const p = await open(); await sleep(800);
    await playRun(p, mark); await sleep(5500); // hold result (QR + duel verdict)
  }));
  console.log('marks', marks);
  const m = marks, lead = 1.0; // video starts ~when the context is created; marks are relative to that
  cut(file, out('02-countdown-flick.mp4'), m.click, m.flick - m.click + 8);
  cut(file, out('03-track.mp4'), m.track - 0.3, 8);
  cut(file, out('04-gonogo.mp4'), m.gonogo - 0.3, 8);
  cut(file, out('05-result.mp4'), m.result + 0.3, 5);

  }
  // 3) split screen: game (left) + #board (right) in one context, so localStorage events reach the board
  const split = await session(browser, HALF, async ({ open, mark }) => {
    const board = await open('#board'), game = await open();
    await game.bringToFront(); await sleep(800);
    await playRun(game, mark); await sleep(4500);
  });
  // pages[0] = board, pages[1] = game
  const [bf, gf] = split.files;
  const sm = split.marks;
  const start = Math.max(0, sm.result - 3);
  ff('-ss', String(start), '-i', gf, '-ss', String(start), '-i', bf, '-t', '9', '-r', '30',
    '-filter_complex', '[0:v]scale=960:1080[a];[1:v]scale=960:1080[b];[a][b]hstack,format=yuv420p', '-c:v', 'libx264', '-crf', '16', '-preset', 'fast', '-an', out('06-split.mp4'));
} finally { await browser.close(); }

// 4) endurance counter: rendered from qa/endurance.log (last run), no fabricated numbers
const log = fs.readFileSync(path.join(SRC, '../qa/endurance.log'), 'utf8').trim().split('\n');
const rows = log.filter(l => l.startsWith('{')).map(l => JSON.parse(l));
const endRow = rows.at(-1), startRow = rows.at(-3), heapMin = Math.min(...rows.slice(-3).map(r => r.heapMB));
const wall = (log.filter(l => l.startsWith('wall_s=')).at(-1) || '').split(' ')[0].replace('wall_s=', '');
const errs = (log.filter(l => l.startsWith('wall_s=')).at(-1) || '').match(/errors=(\d+)/)?.[1] ?? '0';
const card = path.join(TMP, 'endurance.html');
const games = endRow.games;
fs.writeFileSync(card, `<body style="margin:0;background:#0b0f1a;color:#e8f1ff;font-family:Helvetica,Arial,sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;height:100vh">
<div style="font-size:42px;letter-spacing:6px;color:#7fd6ff">ENDURANCE TEST (sped up)</div>
<div id=n style="font-size:300px;font-weight:800;line-height:1.1">0</div>
<div style="font-size:54px">games in a row, <b style="color:#5dffa0">${errs} errors</b></div>
<div style="font-size:36px;margin-top:40px;color:#9fb3cc">heap ${startRow.heapMB} to ${endRow.heapMB} MB &middot; ${endRow.fps} FPS &middot; ${wall} s wall time &middot; source: qa/endurance.log</div>
<script>const t0=performance.now(),N=${games};(function f(){const k=Math.min(1,(performance.now()-t0)/3500);document.getElementById('n').textContent=Math.round(N*(1-(1-k)**3));if(k<1)requestAnimationFrame(f)})()</script></body>`);
{
  const b2 = await chromium.launch(), dir = fs.mkdtempSync(path.join(TMP, 'rec-'));
  const c = await b2.newContext({ viewport: FULL, deviceScaleFactor: 1, recordVideo: { dir, size: FULL } });
  const p = await c.newPage(); await p.goto(pathToFileURL(card).href); await sleep(5500);
  const f = await p.video().path(); await c.close(); await b2.close();
  cut(f, out('07-endurance.mp4'), 0.4, 5);
}

// 5) README GIF (~12 s): attract -> flick with duel -> result
const gifSrc = path.join(TMP, 'gif-src.mp4');
const lst = path.join(TMP, 'gif.txt');
const parts = [['01-attract.mp4', 0, 2], ['02-countdown-flick.mp4', 1.5, 6.5], ['05-result.mp4', 0, 3.5]];
const gp = parts.map(([f, ss, t], i) => { const o = path.join(TMP, `g${i}.mp4`); ff('-ss', String(ss), '-i', out(f), '-t', String(t), '-c:v', 'libx264', '-crf', '14', '-an', o); return o; });
fs.writeFileSync(lst, gp.map(f => `file '${f}'`).join('\n'));
ff('-f', 'concat', '-safe', '0', '-i', lst, '-c', 'copy', gifSrc);
fs.mkdirSync(path.join(SRC, 'assets'), { recursive: true });
const vf = 'fps=12,scale=960:-1:flags=lanczos';
const pal = path.join(TMP, 'pal.png');
ff('-i', gifSrc, '-vf', `${vf},palettegen=max_colors=32:stats_mode=diff`, pal);
ff('-i', gifSrc, '-i', pal, '-lavfi', `${vf}[x];[x][1:v]paletteuse=dither=none:diff_mode=rectangle`, path.join(SRC, 'assets/demo.gif'));

// 6) rough cut: clips concatenated with 0.3 s fades, no audio
const names = fs.readdirSync(CLIPS).filter(f => /^\d\d-.*\.mp4$/.test(f)).sort();
const durs = names.map(n => Number(execFileSync(FF.replace(/ffmpeg$/, 'ffprobe'), ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', out(n)]).toString()));
const inputs = names.flatMap(n => ['-i', out(n)]);
let chain = '', last = '[0:v]', acc = durs[0];
for (let i = 1; i < names.length; i++) {
  acc -= 0.3;
  chain += `${last}[${i}:v]xfade=transition=fade:duration=0.3:offset=${(acc).toFixed(2)}[v${i}];`;
  last = `[v${i}]`; acc += durs[i];
}
ff(...inputs, '-filter_complex', chain.replace(/;$/, ''), '-map', last, '-c:v', 'libx264', '-crf', '18', '-pix_fmt', 'yuv420p', '-an', path.join(VIDEO, 'rough-cut.mp4'));
console.log('done; gif bytes', fs.statSync(path.join(SRC, 'assets/demo.gif')).size);
