// Procedural WebAudio SFX (oscillators + noise, no files). One AudioContext, created on first gesture.
// Every call is a silent no-op when WebAudio is unavailable (jsdom, locked-down browsers).
let ctx: AudioContext | null = null;
let master:GainNode|undefined;
let muted = false;
const MUTE_KEY = 'skyline:muted';
try { muted = localStorage.getItem(MUTE_KEY) === '1'; } catch { /* storage blocked */ }

export const isMuted = () => muted;
/** Toggle (or set) mute; the choice is remembered across reloads. Returns the new state. */
export function toggleMute(force?: boolean): boolean {
  muted = force ?? !muted;
  if(master&&ctx)master.gain.setTargetAtTime(muted?0:.78,ctx.currentTime,.008);
  try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch { /* ignore */ }
  return muted;
}

/** Combo tick pitch: one semitone per combo step from 660 Hz, capped at one octave and a half. */
export const comboFreq = (combo: number) => 660 * 2 ** (Math.min(Math.max(combo, 1) - 1, 18) / 12);
let noise: AudioBuffer | null = null;

export function unlockAudio(): void {
  try {
    if (!ctx) {
      const AC = (globalThis as any).AudioContext ?? (globalThis as any).webkitAudioContext;
      if (!AC) return;
      ctx = new AC() as AudioContext;
      master=ctx.createGain();master.gain.value=muted?0:.78;
      const bus=ctx.createDynamicsCompressor();bus.threshold.value=-14;bus.ratio.value=5;
      master.connect(bus).connect(ctx.destination);
      ambience();
    }
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
  } catch { ctx = null; }
}

function tone(freq: number, endFreq: number, dur: number, type: OscillatorType, vol: number, delay = 0): void {
  if (muted || !ctx || ctx.state !== 'running') return;
  try {
    const t0 = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    o.frequency.exponentialRampToValueAtTime(Math.max(1, endFreq), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(master??ctx.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  } catch { /* ignore */ }
}

function burst(dur: number, vol: number): void {
  if (muted || !ctx || ctx.state !== 'running') return;
  try {
    if (!noise) {
      noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.3), ctx.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const t0 = ctx.currentTime;
    const src = ctx.createBufferSource();
    const f = ctx.createBiquadFilter();
    const g = ctx.createGain();
    src.buffer = noise;
    f.type = 'lowpass';
    f.frequency.value = 900;
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f).connect(g).connect(master??ctx.destination);
    src.start(t0);
    src.stop(t0 + dur);
  } catch { /* ignore */ }
}

// A shot is three things at once: a bright crack, a body, and a low thump, with the street answering a moment later.
let hall: ConvolverNode | null = null;
function echo(): AudioNode | null {
  if (!ctx || !master) return null;
  if (!hall) {
    const n = Math.floor(ctx.sampleRate * 1.1), b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3.2; }
    const wet = ctx.createGain(); wet.gain.value = .3;
    hall = ctx.createConvolver(); hall.buffer = b; hall.connect(wet).connect(master);
  }
  return hall;
}
function blast(dur: number, vol: number, type: BiquadFilterType, freq: number, end: number, wet = true): void {
  if (muted || !ctx || ctx.state !== 'running' || !master) return;
  try {
    burst(0, 0); // makes the shared noise buffer
    const t0 = ctx.currentTime, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noise; src.playbackRate.value = .9 + Math.random() * .2;
    f.type = type; f.Q.value = .8; f.frequency.setValueAtTime(freq, t0); f.frequency.exponentialRampToValueAtTime(end, t0 + dur);
    g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(.0001, t0 + dur);
    src.connect(f).connect(g).connect(master); const e = wet ? echo() : null; if (e) g.connect(e);
    src.start(t0, Math.random() * .05); src.stop(t0 + dur);
  } catch { /* ignore */ }
}
/** Rain and a distant hum, very quiet, under everything. Starts once, with the first click. */
let bed = false;
function ambience(): void {
  if (bed || !ctx || !master) return;
  bed = true;
  try {
    const n = ctx.sampleRate * 4, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const rain = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); rain.buffer = b; rain.loop = true;
    f.type = 'bandpass'; f.frequency.value = 2600; f.Q.value = .4; g.gain.value = .022; rain.connect(f).connect(g).connect(master); rain.start();
    for (const [hz, v] of [[55, .02], [82.6, .012]]) { const o = ctx.createOscillator(), q = ctx.createGain(); o.frequency.value = hz; q.gain.value = v; o.connect(q).connect(master); o.start(); }
  } catch { /* ignore */ }
}

export const sfx = {
  shot() { blast(.05, .5, 'highpass', 2400, 1200); blast(.17, .75, 'lowpass', 3200, 300); tone(170, 44, .14, 'sine', .42); },
  auto() { blast(.04, .22, 'highpass', 2600, 1400, false); blast(.09, .34, 'lowpass', 2600, 400); tone(150, 56, .07, 'sine', .18); },
  boom() { blast(.28, .9, 'lowpass', 1800, 70); blast(.12, .4, 'highpass', 1500, 700); tone(92, 28, .7, 'sine', .5); },
  pulse(left=5){
    tone(116,56,.19,'sine',.22);
    tone(392*2**((5-left)/12),392,.08,'triangle',.075,.055);
  },
  record(){
    burst(.23,.12);tone(165,55,.54,'sine',.32);
    [392,494,587,784,988,1175,1568].forEach((f,i)=>{
      tone(f,f,.48,'triangle',.12,i*.086);
      tone(f/2,f/2,.72,'sine',.085,i*.086);
    });
  },
  /** The player is shot: a crack, a low thump and a short ring. */
  ambush() { blast(.06, .6, 'highpass', 1800, 900); blast(.2, .7, 'lowpass', 2200, 180); tone(120, 38, .24, 'sine', .4); tone(2400, 1900, .16, 'triangle', .04, .03); },
  start() { tone(330, 660, 0.12, 'square', 0.12); tone(660, 1320, 0.18, 'square', 0.1, 0.1); },
  hit(combo = 1) { [1870, 2790, 4130].forEach((m, i) => tone(m, m * .985, .13 - i * .03, 'triangle', .05)); const f = comboFreq(combo); tone(f * 2, f * 3, 0.07, 'triangle', 0.18); tone(f, f, 0.05, 'sine', 0.08); },
  // distinct from hit(): bright major chord sparkle plus a short noise "air" burst
  perfect() { [1047, 1319, 1568, 2093].forEach((f, i) => tone(f, f * 1.01, 0.16, 'sine', 0.13, i * 0.035)); tone(3200, 5200, 0.1, 'triangle', 0.08); },
  crack() { burst(0.08, 0.2); tone(520, 130, 0.18, 'sawtooth', 0.1); }, // combo broken
  miss() { tone(180, 70, 0.14, 'sawtooth', 0.07); },
  phase() { [523, 659, 784].forEach((f, i) => tone(f, f, 0.09, 'square', 0.09, i * 0.07)); },
  end() { [784, 659, 523, 1046].forEach((f, i) => tone(f, f, i === 3 ? 0.4 : 0.12, 'triangle', 0.14, i * 0.11)); },
};
