import {describe,expect,it} from 'vitest';
import {FaceOff,LENGTH,matches,coaching} from './championship';
import type {RunResult} from '../contracts';
import {createGame,liveScore,pointerDown,pointerUp,update} from './state';
describe('face off',()=>{
 const setup=()=>{ const game=new FaceOff(0,()=>0);game.press(0,10);game.press(1,20);return game };
 it('requires both players and exits an unattended lobby',()=>{
   const d=new FaceOff(0);d.press(1,50);d.press(1,70);
   expect(d.phase).toBe('ready'); expect(d.tick(18000)).toBe(true);
 });
 it('counts the first valid tap, ignoring later attempts',()=>{
   const d=setup();d.tick(1300);d.press(1,1450);d.press(1,1600);d.press(0,1530);d.tick(1700);
   expect(d.wins).toEqual([0,1]);expect(d.times).toEqual([230,150]);
 });
 it('ignores a premature player even after a second press',()=>{
   const d=setup();d.press(0,200);d.tick(1200);d.press(0,1400);d.press(1,1550);d.tick(1600);
   expect(d.wins).toEqual([0,1]);expect(d.times[0]).toBe(-1);
 });
 it('rejects reactions below 100 ms and missed deadlines',()=>{
   const d=setup();d.tick(1200);d.press(0,1299);d.press(1,2400);d.tick(2400);
   expect(d.wins).toEqual([0,0]);
 });
 it('finishes after three points and returns to idle',()=>{
   const d=setup();
   for(let i=0;i<3;i++){const t=d.until;d.tick(t);d.press(0,t+100);d.tick(t+1200);d.tick(d.until)}
   expect(d.winner).toBe('CYAN WINS');expect(d.phase).toBe('end');expect(d.tick(d.until)).toBe(true);
 });
 it('stops after five tied heats',()=>{
   const d=setup();
   for(let i=0;i<5;i++){d.tick(d.until);d.tick(d.until);d.tick(d.until)}
   expect(d.winner).toBe('DRAW');expect(d.phase).toBe('end');
 });
});
describe('ghost integrity',()=>{
 const lead={callsign:'ICE-FOX-42',total:7750,at:765,medianReactionMs:240};
 const trace={day:'2026-12-21',at:765,name:lead.callsign,scores:Array(LENGTH).fill(7750)};
 it('only accepts the current daily leader',()=>{
   expect(matches(trace,lead,trace.day)).toBe(true);
   expect(matches(trace,lead,'2026-12-22')).toBe(false);
   expect(matches(trace,{...lead,at:900},trace.day)).toBe(false);
   expect(matches(trace,undefined,trace.day)).toBe(false);
   expect(matches(trace,{...lead,total:7100},trace.day)).toBe(false);
 });
 it('rejects an incomplete or invalid score stream',()=>{
   for (const scores of [[],[1,2],[-1,...trace.scores.slice(1)],[9901,...trace.scores.slice(1)]]){
     expect(matches({...trace,scores},lead,trace.day)).toBe(false);
   }
 });
 it('offers feedback on the lowest scoring drill',()=>{
   const phases=[{id:'flick',score:2500},{id:'track',score:1500},{id:'hitback',score:2000}];
   expect(coaching({phases} as RunResult)).toContain('DRONE');
 });
});

describe('live score',()=>{
 it('builds up instead of reading full marks after one hit, and lands on the final total',()=>{
   const g=createGame({seed:()=>7,epoch:n=>n});pointerDown(g,0,0,0);pointerUp(g);
   const seen:number[]=[];
   for(let now=0;g.mode!=='result';now+=16){
     g.lastInputAt=now;update(g,now);const t=g.phase?.t;
     if(g.phase&&t&&g.phase.id==='track'){g.px=t.x;g.py=t.y;g.down=true}
     else{g.down=false;if(g.phase&&t?.alive&&t.go&&now-t.spawnAt>=250){pointerDown(g,t.x,t.y,now);pointerUp(g)}}
     if(!g.run)seen.push(liveScore(g,now));
   }
   expect(seen.find(v=>v>0)!).toBeLessThan(300);
   const drops=seen.slice(1).map((v,i)=>seen[i]-v);
   expect(Math.max(...drops)).toBeLessThan(60);
   expect(Math.abs(seen.at(-1)!-g.run!.total)).toBeLessThan(60);
 });
});
