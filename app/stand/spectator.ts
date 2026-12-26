import type {Mirror} from './showdown';
import { CALL_MS, type CallSide, type CallState } from '../game/call';
import { INTRO_MS, liveScore, SESSION_MS, type Game } from '../game/state';
import { PHASE_IDS, PHASE_MS } from '../game/phases';

export type CallView = {
  situation: { attackers:number; defenders:number; armed:boolean; n?:number };
  left:number; right:number; phase:'open'|'answer'; index:number;
  chosen:CallSide|null; answer:CallSide|null; timeLeft:number;
  award?:number;
};
/** Who is in front in the race against today's #1. A new side counts only from 25 points, and at most every 5 s, or the first shots would flicker. */
export type Lead = { ahead: boolean; at: number };
export function nextLead(was: Lead | null, gap: number, t: number): Lead | null {
  if (Math.abs(gap) < 25) return was;
  if (!was) return { ahead: gap > 0, at: -Infinity };
  return gap > 0 === was.ahead || t - was.at < 5000 ? was : { ahead: gap > 0, at: t };
}
export type Feed = { ghost?:number; name?:string; stage: number; score: number; combo: number; seconds: number; call?:CallView };
const object = (v:unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const keys = (v:Record<string, unknown>, allowed:string[]) => Object.keys(v).every(k => allowed.includes(k));
const int = (v:unknown, min:number, max:number) => Number.isSafeInteger(v) && (v as number) >= min && (v as number) <= max;
const side = (v:unknown) => v === 'left' || v === 'right';

function validCall(v:unknown): v is CallView {
  if (!object(v) || !keys(v, ['situation','left','right','phase','index','chosen','answer','timeLeft','award'])) return false;
  const s = v.situation;
  if (!object(s) || !keys(s, ['attackers','defenders','armed','n']) ||
      !int(s.attackers,1,5) || !int(s.defenders,1,5) || typeof s.armed !== 'boolean' ||
      (s.n !== undefined && !int(s.n,0,Number.MAX_SAFE_INTEGER))) return false;
  if (typeof v.left !== 'number' || !Number.isFinite(v.left) || v.left < 0 || v.left > 100 ||
      typeof v.right !== 'number' || !Number.isFinite(v.right) || v.right < 0 || v.right > 100 || v.left === v.right ||
      !int(v.index,0,2) || typeof v.timeLeft !== 'number' || !Number.isFinite(v.timeLeft) || v.timeLeft < 0) return false;
  if (v.phase === 'open') return v.chosen === null && v.answer === null && v.award === undefined && v.timeLeft <= 4000;
  return v.phase === 'answer' && (v.chosen === null || side(v.chosen)) && side(v.answer) && v.timeLeft <= CALL_MS/3 &&
    (v.award === undefined || (v.chosen === v.answer && int(v.award,200,300)));
}

export function validFeed(v: unknown): v is Feed {
  if (!object(v) || !keys(v, ['ghost','name','stage','score','combo','seconds','call'])) return false;
  return (v.name === undefined || (typeof v.name === 'string' && v.name.length <= 48)) &&
    (v.ghost === undefined || (int(v.ghost,0,9900) && typeof v.name === 'string')) &&
    int(v.score,0,Number.MAX_SAFE_INTEGER) && int(v.combo,0,Number.MAX_SAFE_INTEGER) &&
    int(v.stage,0,PHASE_IDS.length) && int(v.seconds,0,Math.ceil(SESSION_MS/1000)) &&
    (v.call === undefined || (v.stage === PHASE_IDS.length && validCall(v.call)));
}

function remaining(g:Game, now:number, call:CallState|null|undefined):number {
  if (g.phaseIndex === PHASE_IDS.length) {
    if (g.intro) return Math.max(0, g.modeAt + INTRO_MS - now) + CALL_MS;
    return call ? Math.max(0, call.startedAt + (3 - call.index) * CALL_MS/3 - now) : 0;
  }
  const future = (PHASE_IDS.length - g.phaseIndex - 1) * (INTRO_MS + PHASE_MS) + INTRO_MS + CALL_MS;
  if (g.intro) return Math.max(0, g.modeAt + INTRO_MS - now) + PHASE_MS + future;
  return Math.max(0, (g.phase?.startAt ?? now) + PHASE_MS - now) + future;
}

export function callView(call:CallState, now:number):CallView | undefined {
  if (call.phase === 'done') return undefined;
  const {attackers, defenders, armed} = call.situation;
  const n = (call.situation as typeof call.situation & {n?:number}).n;
  return {situation:{attackers,defenders,armed,...(n === undefined ? {} : {n})},
    left:call.left,right:call.right,phase:call.phase,index:call.index,
    chosen:call.phase === 'open' ? null : call.chosen,answer:call.phase === 'open' ? null : call.answer,
    timeLeft:Math.max(0,call.timeLeft-Math.max(0,now-call.lastNow)),
    ...(call.phase === 'answer' && call.award ? {award:call.award} : {})};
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
    const call = g.call;
    const view = g.phaseIndex === PHASE_IDS.length && !g.intro && call ? callView(call,now) : undefined;
    channel.postMessage({ghost,name,stage:g.phaseIndex, score:Math.round(liveScore(g,now)), combo,
      seconds:Math.ceil(remaining(g,now,call)/1000),...(view ? {call:view} : {})} satisfies Feed);
  };
}
