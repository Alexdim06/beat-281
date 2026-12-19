// Builds video/final-cut-vo-ready.mp4 from video/clips + Playwright-rendered cards. Run from src/: node tools/capture/cut.mjs
// Zero cost/offline. This ffmpeg has no drawtext (no freetype), so captions are Playwright-rendered transparent PNGs overlaid (same look, system font).
import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const SRC = path.resolve(import.meta.dirname, '../..');
const VIDEO = path.resolve(SRC, '../video'), CLIPS = path.join(VIDEO, 'clips'), TMP = path.join(VIDEO, 'tmp/cut');
const FF = fs.existsSync('/opt/homebrew/bin/ffmpeg') ? '/opt/homebrew/bin/ffmpeg' : 'ffmpeg';
fs.mkdirSync(TMP, { recursive: true });
const ff = (...a) => execFileSync(FF, ['-y', '-loglevel', 'error', ...a], { stdio: 'inherit' });
const logo = 'data:image/svg+xml;base64,' + fs.readFileSync(path.join(SRC, 'assets/logo-mark.svg')).toString('base64');

// slot: [start, end] seconds from VIDEO-VO.md; caption = first column text; src = real clip(s) or a card id.
const VO = [
  ['0:00', '0:08', 'Can you beat a pro?', 'Can you beat a pro? [..] Let\'s find out.'],
  ['0:08', '0:22', 'Booths have 3 problems', 'A booth game has three problems. A long queue. Slow internet. And scores nobody trusts. Skyline Reflex fixes all three.'],
  ['0:22', '0:52', 'FLICK · TRACK · GO / NO-GO', 'One mouse. Seventy seconds. Three drills. Flick: hit the target as fast as you can, and race a rival built from real pro data. Track: keep the cursor on the moving target. Go, no-go: shoot cyan, never red.'],
  ['0:52', '1:05', 'Feel every hit', 'Every good hit feels good. Combos build a multiplier, the sound climbs, and a perfect hit slows time.'],
  ['1:05', '1:22', 'Your reaction vs real pro players', 'Then the verdict. Three games, one combined score, and the duel: did you beat the rival? You also see how you rank against real pro players. Scan the code and take your card home.'],
  ['1:22', '1:36', 'Second screen. No network.', 'A second screen shows today\'s top ten. It updates in about thirty milliseconds, and it works with no network at all.'],
  ['1:36', '1:48', '505 games. 0 errors.', 'Will it last an event day? An automated test played five hundred and five games in a row. Zero errors. Sixty frames per second.'],
  ['1:48', '2:03', 'Return-fire time: median 281 ms (n = 8,915)', 'The pro line is honest. It is return-fire time: from taking a hit to hitting back. Median pro: two hundred and eighty-one milliseconds, from almost nine thousand tier-one matches. A fun benchmark, not a lab test.'],
  ['2:03', '2:25', 'PLACEHOLDER: JetBrains footage (WebStorm, Junie, Air)', 'I built it in WebStorm. Junie wrote tests, and once rewrote two instead of adding them, so I counted every test. Air handled small, scoped tasks. The full story, with screenshots, is in the repository.'],
  ['2:25', '2:35', 'Open source · MIT · Unofficial entry', 'Open source, MIT licensed, runs from a single file. Unofficial entry for the Cloud9 and JetBrains hackathon, not endorsed by Cloud9, JetBrains or Riot Games. Thanks for watching.'],
];
const sec = t => { const [m, s] = t.split(':').map(Number); return m * 60 + s; };
const srtT = s => `${String(Math.floor(s / 3600)).padStart(2, '0')}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')},000`;

// ---------- graphics ----------
const css = `*{box-sizing:border-box;margin:0}body{width:1920px;height:1080px;font-family:"Arial Black","Arial",sans-serif;color:#eaf6ff;
background:radial-gradient(1200px 700px at 50% 30%,#1a1450,#0a0820 70%);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:40px;text-align:center;overflow:hidden}
.c{color:#2ff3ff;text-shadow:0 0 24px #2ff3ff88}.p{color:#ff3d9a;text-shadow:0 0 24px #ff3d9a88}h1{font-size:110px;letter-spacing:2px}h2{font-size:64px}
p{font-family:Arial,sans-serif;font-size:40px;color:#bcd2ee}.card{border:4px solid #2ff3ff;border-radius:32px;padding:70px 90px;box-shadow:0 0 50px #2ff3ff55,inset 0 0 40px #2ff3ff22;background:#120e38cc}
img{width:150px}.tag{position:absolute;top:50px;left:60px;font-size:30px;color:#2ff3ff;display:flex;gap:16px;align-items:center}.tag img{width:56px}`;
const page = (b, extra = '') => `<style>${css}${extra}</style><div class="tag"><img src="${logo}">SKYLINE REFLEX</div>${b}`;
const problem = (n, big, small, cls) => page(`<div class="card"><h2 class="${cls}">PROBLEM ${n} / 3</h2><h1>${big}</h1></div><p>${small}</p>`);
const cards = {
  p1: problem(1, 'LONG QUEUE', 'One game, one player, everyone else waits.', 'c'),
  p2: problem(2, 'SLOW WI-FI', 'Event networks fail. A booth game should not.', 'p'),
  p3: problem(3, 'UNFAIR SCORE', 'Scores nobody trusts are scores nobody chases.', 'c'),
  metric: page(`<h2 class="p">RETURN-FIRE TIME</h2><div class="card"><h1 class="c" style="font-size:230px">281 ms</h1><h2>median pro</h2></div><p style="font-size:44px">n = 8,915 tier-one matches</p><p><i>a fun benchmark, not a lab test</i></p>`),
  slate: page(`<div class="card" style="border-color:#ffc400;box-shadow:0 0 50px #ffc40055"><h2 style="color:#ffc400">PLACEHOLDER: NOT REAL FOOTAGE</h2><h1 style="font-size:84px;margin:30px 0">RECORD YOUR WEBSTORM / JUNIE / AIR FOOTAGE HERE</h1><h2>(20 s)</h2></div><p>Replace this slot using video/EDIT-NOTES.md</p>`),
  end: page(`<img src="${logo}" style="width:200px"><h1 class="c" style="font-size:90px">github.com/Alexdim06/skyline-reflex</h1><h2>Demo: <span class="p">alexdim06.github.io/skyline-reflex</span></h2><h2>Open source - MIT</h2><p style="max-width:1400px;font-size:30px">Unofficial entry for the Cloud9 x JetBrains hackathon. Not endorsed by Cloud9, JetBrains or Riot Games.</p>`),
};
const browser = await chromium.launch();
const pg = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
for (const [k, h] of Object.entries(cards)) { await pg.setContent(h); await pg.screenshot({ path: `${TMP}/${k}.png` }); }
for (const [i, r] of VO.entries()) {
  await pg.setContent(`<style>body{width:1920px;height:1080px;margin:0;background:transparent;position:relative;font-family:Arial,sans-serif}
  div{position:absolute;bottom:56px;left:50%;transform:translateX(-50%);max-width:1500px;padding:14px 34px;background:#0a0820d9;border:2px solid #2ff3ff88;border-radius:14px;color:#fff;font:bold 44px Arial,sans-serif;text-align:center}</style><div>${r[2]}</div>`);
  await pg.screenshot({ path: `${TMP}/cap${i}.png`, omitBackground: true });
}
await browser.close();

// ---------- segments ----------
const clip = n => path.join(CLIPS, fs.readdirSync(CLIPS).find(f => f.startsWith(n)));
const dur = f => parseFloat(execFileSync('/opt/homebrew/bin/ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString());
const norm = 'scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2,fps=30,format=yuv420p';
const enc = ['-r', 30, '-c:v', 'libx264', '-crf', 16, '-preset', 'medium', '-pix_fmt', 'yuv420p', '-an'];
// Slow-mo a clip (never faster than 1.0x, max 2.5x slower) to fill d seconds; freeze last frame if still short.
const stretch = (f, d, ss, out) => {
  const k = Math.max(1, Math.min(d / (dur(f) - ss), 2.5));
  ff('-i', f, '-vf', `trim=start=${ss},setpts=(PTS-STARTPTS)*${k.toFixed(4)},${norm},tpad=stop_mode=clone:stop_duration=${d},trim=duration=${d}`, ...enc, out);
};
const still = (png, d, out) => ff('-loop', 1, '-framerate', 30, '-i', png, '-t', d, '-vf', 'format=yuv420p', ...enc, out);
const concat = (list, out) => {
  fs.writeFileSync(out + '.txt', list.map(f => `file '${f}'`).join('\n'));
  ff('-f', 'concat', '-safe', 0, '-i', out + '.txt', '-c', 'copy', out);
};
const D = i => sec(VO[i][1]) - sec(VO[i][0]);
const base = i => `${TMP}/base${i}.mp4`;
stretch(clip('01'), D(0), 0, base(0));
const cd = D(1) / 3; ['p1', 'p2', 'p3'].forEach(k => still(`${TMP}/${k}.png`, cd, `${TMP}/${k}.mp4`));
concat(['p1', 'p2', 'p3'].map(k => `${TMP}/${k}.mp4`), base(1));
const trio = ['02', '03', '04'], tot = trio.reduce((a, n) => a + dur(clip(n)), 0);
trio.forEach(n => stretch(clip(n), D(2) * dur(clip(n)) / tot, 0, `${TMP}/t${n}.mp4`));
concat(trio.map(n => `${TMP}/t${n}.mp4`), base(2));
stretch(clip('02'), D(3), 6, base(3)); // late flick run: combos / ELITE hits, slow-mo
stretch(clip('05'), D(4), 0, base(4));
stretch(clip('06'), D(5), 0, base(5));
stretch(clip('07'), D(6), 0, base(6));
still(`${TMP}/metric.png`, D(7), base(7));
still(`${TMP}/slate.png`, D(8), base(8));
still(`${TMP}/end.png`, D(9), base(9));

// captions, then join, then silent stereo AAC
const capped = VO.map((_, i) => {
  const o = `${TMP}/seg${i}.mp4`;
  ff('-i', base(i), '-i', `${TMP}/cap${i}.png`, '-filter_complex', 'overlay=0:0,format=yuv420p', ...enc, o);
  return o;
});
const total = sec(VO.at(-1)[1]);
concat(capped, `${TMP}/all.mp4`);
ff('-i', `${TMP}/all.mp4`, '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo', '-t', total, '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', path.join(VIDEO, 'final-cut-vo-ready.mp4'));

// SRT, one cue per table row
fs.writeFileSync(path.join(VIDEO, 'vo-timings.srt'), VO.map((r, i) => `${i + 1}\n${srtT(sec(r[0]))} --> ${srtT(sec(r[1]))}\n${r[3]}\n`).join('\n'));
console.log('done', total, 's');
