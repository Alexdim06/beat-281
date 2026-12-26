import {afterEach, describe, expect, it, vi} from 'vitest';
import {CALL_MS, createCall, pressCall, updateCall} from '../game/call';
import {mulberry32} from '../game/rng';
import {COUNTDOWN_MS, createGame, INTRO_MS, pointerDown, pointerMove, pointerUp, update} from '../game/state';
import {PHASE_IDS, PHASE_MS} from '../game/phases';
import {relay, validFeed, nextLead } from './spectator';
it('accepts a live stage, rejects invalid or incomplete spectator data',()=>{
  const entry={stage:2,seconds:9,combo:17,score:4000};
  expect(validFeed(entry)).toBe(true);
  for(const sample of [null,{},'live',{...entry,stage:4},{...entry,score:Infinity},{...entry,combo:-1},{...entry,seconds:99}])
    expect(validFeed(sample)).toBe(false);
});

afterEach(()=>vi.unstubAllGlobals());

it('validates every call field and rejects hidden or inconsistent information',()=>{
  const call={situation:{attackers:2,defenders:3,armed:true,n:400},left:30,right:60,
    phase:'open',index:0,chosen:null,answer:null,timeLeft:4000};
  const entry={stage:3,seconds:15,combo:0,score:6000,call};
  expect(validFeed(entry)).toBe(true);
  expect(validFeed({...entry,call:{...call,situation:{attackers:2,defenders:3,armed:false}}})).toBe(true);
  expect(validFeed({...entry,call:{...call,phase:'answer',chosen:'left',answer:'right',timeLeft:5300}})).toBe(true);
  expect(validFeed({...entry,call:{...call,phase:'answer',chosen:null,answer:'right',timeLeft:1600}})).toBe(true);
  expect(validFeed({...entry,call:undefined})).toBe(true);
  for(const broken of [
    {...entry,stage:2}, {...entry,call:null}, {...entry,correct:'left'},
    ...[null,{}, {attackers:0,defenders:3,armed:true}, {attackers:6,defenders:3,armed:true},
      {attackers:2,defenders:1.5,armed:true}, {attackers:2,defenders:3,armed:1},
      {...call.situation,n:-1}, {...call.situation,n:Infinity}, {...call.situation,winPct:60},
      {...call.situation,correct:'left'}].map(situation=>({...entry,call:{...call,situation}})),
    ...[
      {left:-1},{right:101},{left:NaN},{left:60},{index:-1},{index:3},{index:0.5},
      {phase:'done'},{phase:'answer'},{chosen:'left'},{answer:'left'},
      {chosen:'up'},{timeLeft:-1},{timeLeft:4001},{timeLeft:Infinity},
      {phase:'answer',answer:'right',timeLeft:5601},{phase:'answer',answer:'up'},
      {calls:[]},{correct:'left'},{winPct:60},
    ].map(fields=>({...entry,call:{...call,...fields}})),
  ]) expect(validFeed(broken),JSON.stringify(broken)).toBe(false);
});

it('relays a complete three-call round without exposing the answer before reveal',()=>{
  const postMessage=vi.fn();
  vi.stubGlobal('BroadcastChannel',class { postMessage=postMessage; });
  const send=relay(true), game=createGame({seed:()=>1,epoch:n=>n});
  const start=COUNTDOWN_MS+PHASE_IDS.length*(INTRO_MS+PHASE_MS)+INTRO_MS;
  const situations=[{attackers:1,defenders:2,armed:false,winPct:50,n:400},
    {attackers:2,defenders:2,armed:true,winPct:60,n:500},
    {attackers:3,defenders:2,armed:false,winPct:70,n:600}];
  const call=createCall(situations,mulberry32(42),start);
  Object.assign(game,{mode:'play',phaseIndex:3,startNow:0,call});
  for(let i=0;i<3;i++){
    const now=start+i*5600;
    updateCall(call,now);
    send(game,now,0,now);
    const open=postMessage.mock.lastCall![0];
    expect(validFeed(open)).toBe(true);
    expect(open.seconds).toBe(Math.ceil((start+CALL_MS-now)/1000));
    expect(open.call).toEqual({situation:{attackers:call.situation.attackers,defenders:call.situation.defenders,
      armed:call.situation.armed,n:(call.situation as typeof situations[number]).n},left:call.left,right:call.right,
      phase:'open',index:i,chosen:null,answer:null,timeLeft:4000});
    expect(JSON.stringify(open)).not.toMatch(/winPct|correct|calls/);
    pressCall(call,i===1?1200:200,now+250);
    send(game,now+250,0,now+250);
    const answer=postMessage.mock.lastCall![0];
    expect(validFeed(answer)).toBe(true);
    expect(answer.call).toMatchObject({phase:'answer',index:i,chosen:i===1?'right':'left',answer:call.answer,timeLeft:5350});
    expect(JSON.stringify(answer)).not.toMatch(/winPct|correct|calls/);
  }
  updateCall(call,start+CALL_MS);
  Object.assign(game,{mode:'result'});
  send(game,start+CALL_MS,0,start+CALL_MS);
  expect(postMessage.mock.lastCall![0]).toBeNull();
});

it('relays the introduction and elapsed time, then reveals a timed-out call',()=>{
  const postMessage=vi.fn();
  vi.stubGlobal('BroadcastChannel',class { postMessage=postMessage; });
  const send=relay(true), game=createGame({seed:()=>1,epoch:n=>n});
  const call=createCall([{attackers:1,defenders:1,armed:true,winPct:50},
    {attackers:2,defenders:1,armed:false,winPct:60},
    {attackers:3,defenders:1,armed:true,winPct:70}],mulberry32(1),2000);
  Object.assign(game,{mode:'play',phaseIndex:3,intro:true,modeAt:500,call});
  send(game,1000,0,1000);
  expect(postMessage.mock.lastCall![0]).toMatchObject({stage:3,seconds:18});
  expect(postMessage.mock.lastCall![0].call).toBeUndefined();
  expect(validFeed(postMessage.mock.lastCall![0])).toBe(true);
  game.intro=false;
  send(game,2300,0,2300);
  expect(postMessage.mock.lastCall![0].call).toMatchObject({phase:'open',answer:null,timeLeft:3700});
  updateCall(call,6000);
  send(game,6000,0,6000);
  expect(postMessage.mock.lastCall![0].call).toMatchObject({phase:'answer',chosen:null,answer:call.answer,timeLeft:1600});
  expect(validFeed(postMessage.mock.lastCall![0])).toBe(true);
});

it('relays a complete game from the opening countdown to the final result',()=>{
  const postMessage=vi.fn();
  vi.stubGlobal('BroadcastChannel',class { postMessage=postMessage; });
  const send=relay(true), game=createGame({seed:()=>42,epoch:n=>n});
  pointerDown(game,800,450,0); pointerUp(game);
  let now=COUNTDOWN_MS;
  update(game,now);
  for(let stage=0;stage<3;stage++){
    send(game,now,0,now);
    expect(postMessage.mock.lastCall![0]).toMatchObject({stage});
    expect(validFeed(postMessage.mock.lastCall![0])).toBe(true);
    now+=INTRO_MS; update(game,now);
    now+=PHASE_MS; pointerMove(game,800,450,now); update(game,now);
  }
  expect(game.phaseIndex).toBe(3);
  send(game,now,0,now);
  expect(postMessage.mock.lastCall![0]).toMatchObject({stage:3});
  expect(postMessage.mock.lastCall![0].call).toBeUndefined();
  now+=INTRO_MS; update(game,now);
  for(let index=0;index<3;index++){
    send(game,now,0,now);
    expect(validFeed(postMessage.mock.lastCall![0])).toBe(true);
    expect(postMessage.mock.lastCall![0].call).toMatchObject({phase:'open',index,answer:null});
    now+=250; pointerDown(game,200,450,now); pointerUp(game);
    send(game,now,0,now);
    expect(postMessage.mock.lastCall![0].call).toMatchObject({phase:'answer',index,chosen:'left'});
    expect(validFeed(postMessage.mock.lastCall![0])).toBe(true);
    now+=CALL_MS/3-250; update(game,now);
  }
  expect(game.mode).toBe('result');
  send(game,now,0,now);
  expect(postMessage.mock.lastCall![0]).toBeNull();
});

describe('the race against today’s #1', () => {
  it('calls a lead change once, and never for a few points or twice within 5 s', () => {
    let lead = nextLead(null, 10, 0);
    expect(lead).toBeNull();
    lead = nextLead(lead, -40, 1000);
    expect(lead).toEqual({ ahead: false, at: -Infinity }); // the first side is no news
    expect(nextLead(lead, 20, 6000)).toBe(lead);
    const taken = nextLead(lead, 30, 7000);
    expect(taken).toEqual({ ahead: true, at: 7000 });
    expect(nextLead(taken, 90, 9000)).toBe(taken);
    expect(nextLead(taken, -30, 11000)).toBe(taken);
    expect(nextLead(taken, -30, 12000)).toEqual({ ahead: false, at: 12000 });
  });
});
