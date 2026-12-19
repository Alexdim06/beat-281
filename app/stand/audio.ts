// Procedural WebAudio SFX (oscillators + noise, no files). One AudioContext, created on first gesture.
// Every call is a silent no-op when WebAudio is unavailable (jsdom, locked-down browsers).
let ctx: AudioContext | null = null;
let noise: AudioBuffer | null = null;

export function unlockAudio(): void {
  try {
    if (!ctx) {
      const AC = (globalThis as any).AudioContext ?? (globalThis as any).webkitAudioContext;
      if (!AC) return;
      ctx = new AC() as AudioContext;
    }
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
  } catch { ctx = null; }
}

function tone(freq: number, endFreq: number, dur: number, type: OscillatorType, vol: number, delay = 0): void {
  if (!ctx || ctx.state !== 'running') return;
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
    o.connect(g).connect(ctx.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  } catch { /* ignore */ }
}

function burst(dur: number, vol: number): void {
  if (!ctx || ctx.state !== 'running') return;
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
    src.connect(f).connect(g).connect(ctx.destination);
    src.start(t0);
    src.stop(t0 + dur);
  } catch { /* ignore */ }
}

export const sfx = {
  start() { tone(330, 660, 0.12, 'square', 0.12); tone(660, 1320, 0.18, 'square', 0.1, 0.1); },
  hit() { tone(1400, 2200, 0.06, 'triangle', 0.18); },
  miss() { burst(0.12, 0.25); tone(180, 70, 0.14, 'sawtooth', 0.1); },
  phase() { [523, 659, 784].forEach((f, i) => tone(f, f, 0.09, 'square', 0.09, i * 0.07)); },
  end() { [784, 659, 523, 1046].forEach((f, i) => tone(f, f, i === 3 ? 0.4 : 0.12, 'triangle', 0.14, i * 0.11)); },
};
