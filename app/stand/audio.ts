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

export const sfx = {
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
  ambush() { burst(0.16, 0.5); tone(150, 42, 0.22, 'sine', 0.34); tone(2400, 1900, 0.16, 'triangle', 0.05, 0.02); },
  start() { tone(330, 660, 0.12, 'square', 0.12); tone(660, 1320, 0.18, 'square', 0.1, 0.1); },
  hit(combo = 1) { burst(0.07, 0.24); const f = comboFreq(combo); tone(f * 2, f * 3, 0.07, 'triangle', 0.18); tone(f, f, 0.05, 'sine', 0.08); },
  // distinct from hit(): bright major chord sparkle plus a short noise "air" burst
  perfect() { [1047, 1319, 1568, 2093].forEach((f, i) => tone(f, f * 1.01, 0.16, 'sine', 0.13, i * 0.035)); tone(3200, 5200, 0.1, 'triangle', 0.08); },
  crack() { burst(0.08, 0.2); tone(520, 130, 0.18, 'sawtooth', 0.1); }, // combo broken
  miss() { burst(0.12, 0.25); tone(180, 70, 0.14, 'sawtooth', 0.1); },
  phase() { [523, 659, 784].forEach((f, i) => tone(f, f, 0.09, 'square', 0.09, i * 0.07)); },
  end() { [784, 659, 523, 1046].forEach((f, i) => tone(f, f, i === 3 ? 0.4 : 0.12, 'triangle', 0.14, i * 0.11)); },
};
