import {SESSION_MS,liveScore,type Game} from './state';
import type {LeaderboardEntry, RunResult} from '../contracts';
import {dateKey} from './daily';

// Only a score curve, never raw pointer or keyboard events.
export const STEP = 250;
export const LENGTH = Math.ceil(SESSION_MS/STEP)+1;
export type Ghost = {day:string; name:string; at:number; scores:number[]};
export function matches(trace:Ghost|null,leader:LeaderboardEntry|undefined,day:string):trace is Ghost {
  return !!leader && !!trace && trace.day===day && trace.name===leader.callsign && trace.at===leader.at
    && Array.isArray(trace.scores) && trace.scores.length===LENGTH && trace.scores[LENGTH-1]===leader.total
    && trace.scores.every(value=>Number.isInteger(value)&&value>=0&&value<=9900);
}
export class Race {
  private readonly key:string;
  private day='';
  private scores:number[]=[];
  opponent:Ghost|null=null;
  constructor(test:boolean){this.key=test?'skyline-test:ghost-v1':'skyline:ghost-v1'}
  clear(){this.opponent=null;try{localStorage.removeItem(this.key)}catch{}}
  start(leader?:LeaderboardEntry){
    this.day=dateKey();this.scores=[];this.opponent=null;
    try{
      const data=JSON.parse(localStorage.getItem(this.key)||'null');
      if(matches(data,leader,this.day))this.opponent=data;
    }catch{}
  }
  sample(g:Game,now:number){
    const i=Math.floor((now-g.startNow)/STEP);
    if(i>=this.scores.length && i<LENGTH)this.scores.push(Math.round(liveScore(g,now)));
  }
  rivalAt(g:Game,now:number){
    return this.opponent?.scores[Math.min(LENGTH-1,Math.max(0,Math.floor((now-g.startNow)/STEP)))];
  }
  save(run:RunResult){
    if(this.day!==dateKey() || this.scores.length<LENGTH-1)return;
    this.scores[LENGTH-1]=run.total;
    const trace:Ghost={name:run.callsign,at:run.endedAt,day:this.day,scores:this.scores};
    try{localStorage.setItem(this.key,JSON.stringify(trace))}catch{}
  }
}
export function coaching(run:RunResult){
  const weak=run.phases.reduce((a,b)=>a.score<=b.score?a:b);
  if(weak.score===3000)return 'Perfect run! Try the faster rival.';
  if(weak.id==='track')return 'DRONE   /   Hold the button and follow the lens in the middle.';
  if(weak.id==='hitback')return 'HIT BACK   /   Rest your aim on the middle window. Hold fire until they shoot.';
  return weak.accuracy<.85?'ENTRY   /   Aim first. Extra shots cost points.':'ENTRY   /   Return to centre between windows to shorten the next move.';
}

type Side = 0|1;
export class FaceOff {
  phase:'ready'|'wait'|'go'|'score'|'end'='ready';
  wins=[0,0];
  ready=[false,false];
  times:(number|null)[]=[null,null];
  round=0;
  until:number;
  cue=0;
  constructor(now:number,private random=Math.random){this.until=now+18000}
  private arm(now:number){
    this.round++;this.phase='wait';this.times=[null,null];this.until=now+1150+this.random()*1850;
  }
  press(side:Side,now:number){
    if(this.phase==='ready'){
      this.ready[side]=true;
      if(this.ready.every(Boolean)) this.arm(now);
    }else if(this.times[side]===null){
      if(this.phase==='wait') this.times[side]=-1;
      if(this.phase==='go' && now<this.until)this.times[side]=now-this.cue<100?-1:Math.round(now-this.cue);
    }
  }
  tick(now:number){
    if(this.phase==='wait' && now>=this.until){
      this.phase='go';this.cue=now;this.until=now+1200;
    }else if(this.phase==='go' && (now>=this.until || this.times.every(t=>t!==null))){
      const [a,b]=this.times.map(t=>t!==null&&t>=100?t:Infinity);
      if(a!==b) this.wins[a<b?0:1]++;
      this.phase='score';this.until=now+1450;
    }else if(this.phase==='score' && now>=this.until){
      if(this.round===5||Math.max(...this.wins)===3){this.phase='end';this.until=now+6000}
      else this.arm(now);
    }
    return (this.phase==='ready'||this.phase==='end') && now>=this.until;
  }
  get winner(){return this.wins[0]===this.wins[1]?'DRAW':this.wins[0]>this.wins[1]?'CYAN WINS':'PINK WINS'}
}
