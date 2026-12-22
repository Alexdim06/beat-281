import type {Mirror} from './showdown';
import { liveScore, SESSION_MS, type Game } from '../game/state';
import { PHASE_IDS } from '../game/phases';

export type Feed = { ghost?:number; name?:string; stage: number; score: number; combo: number; seconds: number };
export function validFeed(v: unknown): v is Feed {
  const d = v as Feed;
  return !!d && (d.ghost===undefined || (Number.isInteger(d.ghost)&&d.ghost>=0&&d.ghost<=9000&&typeof d.name==='string'&&d.name.length<=48)) && [d.score, d.stage, d.combo, d.seconds].every(n => Number.isSafeInteger(n) && n >= 0)
    && d.stage < PHASE_IDS.length && d.seconds <= Math.ceil(SESSION_MS/1000);
}

// Volatile display only. Messages never enter the ranking or operator totals.
export function crowdChannel(test: boolean) {
  try {
    return new BroadcastChannel(test ? 'skyline-test:crowd-1' : 'skyline:crowd-1');
  } catch { return null; }
}

export function relay(test: boolean) {
  const channel = crowdChannel(test);
  let last = -Infinity, active = false;
  return (g: Game, now: number, combo: number, real: number, ghost?:number, name?:string, face?:Mirror|null) => {
    if (!channel) return;
    if (!face && g.mode !== 'play') {
      if (active) channel.postMessage(null);
      active = false;
      return;
    }
    if (active && real-last < 100) return;
    active = true;
    last = real;
    if(face){
      const {phase,wins,ready,round,times}=face;
      channel.postMessage({phase,wins,ready,round,times} satisfies Mirror);
      return;
    }
    channel.postMessage({ghost,name,stage:g.phaseIndex, score:Math.round(liveScore(g,now)), combo,
      seconds:Math.max(0, Math.ceil((g.startNow + SESSION_MS - now)/1000))} satisfies Feed);
  };
}
