import type {FaceOff} from '../game/championship';
import {halo,reduced} from './arena';
import {site} from './site';
type Ctx=CanvasRenderingContext2D;
const blue='#33edff',pink='#ff418b',gold='#ffd455',white='#effaff';
function label(c:Ctx,s:string,x:number,y:number,n:number,tint:string,max=1080){
  c.font='900 '+n+'px system-ui';c.fillStyle=tint;c.textAlign='center';c.textBaseline='middle';
  c.fillText(s,x,y,max);
}
export type Mirror=Pick<FaceOff,'phase'|'ready'|'wins'|'times'|'round'>;
export function isMirror(d:unknown):d is Mirror{
  const v=d as Mirror;
  const pair=(a:unknown)=>Array.isArray(a)&&a.length===2;
  return !!v && ['ready','wait','go','score','end'].includes(v.phase)
    && Number.isInteger(v.round)&&v.round>=0&&v.round<=5
    && pair(v.ready)&&v.ready.every(r=>typeof r==='boolean')
    && pair(v.wins)&&v.wins.every(n=>Number.isInteger(n)&&n>=0&&n<=3)
    && pair(v.times)&&v.times.every(n=>n===null||Number.isInteger(n)&&n>=-1&&n<=1200);
}
export function showdown(c:Ctx,w:number,h:number,t:number,d:Mirror,audience=false){
  site(c,w,h,t); c.save();c.fillStyle='#04081bbf';c.fillRect(0,0,w,h);
  const u=Math.min(w/1280,h/720);
  c.translate(w/2,h/2);c.scale(u,u);
  const go=d.phase==='go', end=d.phase==='end', ready=d.phase==='ready';
  label(c,audience?'LIVE    /    1V1':'BEAT 281    /    1V1',0,-301,25,white);
  const winner=d.wins[0]===d.wins[1]?'DRAW':d.wins[0]>d.wins[1]?'CYAN WINS':'PINK WINS';
  label(c,end?winner:ready?'FACE OFF':'HEAT  '+d.round+'  /  5',0,-221,68,end?gold:white);
  for(let i=0;i<2;i++){
    const col=i?pink:blue,x=i?400:-400;
    c.fillStyle='#060e23ee'; c.strokeStyle=col;c.lineWidth=3;
    c.beginPath();c.roundRect(x-171,-134,342,334,22);c.fill();c.stroke();
    label(c,i?'PINK    /    L':'CYAN    /    A',x,-75,34,col);
    label(c,String(d.wins[i]),x,29,133,white);
    const ms=d.times[i];
    const message=ready?(d.ready[i]?'READY':i?'PRESS L':'PRESS A'):ms===-1?'TOO EARLY':ms!==null?ms+' ms':end||d.phase==='score'?'MISS':go?'PRESS NOW':'HOLD FIRE';
    label(c,message,x,141,29,ms===-1?gold:col);
  }
  const tint=go?'#60ffa0':d.phase==='wait'?gold:white;
  if(go){c.fillStyle='#0a644b';c.beginPath();c.arc(0,24,138,0,Math.PI*2);c.fill()}
  halo(c,0,24,140,1,tint);
  const [a,b]=d.times.map(t=>t!==null && t>=100?t:Infinity);
  const split=a===b?'TIE':a<b?'CYAN +1':'PINK +1';
  label(c,ready?'A + L':go?'GO':end?'GG':d.phase==='wait'?'WAIT':split,0,22,go?93:56,tint,236);
  label(c,end?'Press 2 to play again':ready?'Tap your key, or your side of a touch screen. First to 3 wins, up to 5 heats.':'Press your key or side on GO. Early taps forfeit this heat.',0,270,28,white);
  label(c,audience?'BEAT 281    /    FACE OFF':'ESC   /   BACK TO SOLO',0,329,18,'#aec1dd');
  c.restore();
}
export function pace(c:Ctx,w:number,h:number,you:number,ghost:number|undefined,name:string|undefined,seconds:number,t:number){
  const u=Math.min(w/1280,h/720);c.save();
  if(seconds<=5 && seconds>0){
    c.globalAlpha=reduced()?.7:.68+.22*Math.cos(t*Math.PI/500);
    c.strokeStyle=gold;c.lineWidth=9*u;c.strokeRect(0,0,w,h);c.globalAlpha=1;
  }
  c.translate(w/2,h-27*u);c.scale(u,u);
  const strip=c.createLinearGradient(-460,0,460,0);strip.addColorStop(0,'#04081200');strip.addColorStop(.3,'#040812b8');strip.addColorStop(.7,'#040812b8');strip.addColorStop(1,'#04081200');
  c.fillStyle=strip;c.fillRect(-460,-17,920,34); // readable over bright puddles
  if(ghost!==undefined){
    const gap=you-ghost;
    label(c,(gap===0?'LEVEL WITH':Math.abs(gap).toLocaleString('en-US')+(gap>0?' POINTS AHEAD OF':' POINTS BEHIND'))+' TODAY’S #1, '+name,0,0,20,gap>=0?blue:gold,900);
  }else label(c,seconds<=5?'FINAL STRETCH':'BEAT 281     /     DAILY CHALLENGE',0,0,19,seconds<=5?gold:'#a9bfdf');
  c.restore();
}
export const LEAD_MS=1900;
/** Over the live board, the moment the race against today's #1 turns. */
export function leadCall(c:Ctx,w:number,h:number,t:number,ahead:boolean,name:string){
  const still=reduced(),u=Math.min(w/1280,h/720),k=still?1:Math.min(1,t/260),e=1-(1-k)**3,col=ahead?gold:pink;
  c.save();c.globalAlpha=Math.min(1,(LEAD_MS-t)/250);c.fillStyle='#04081bd9';c.fillRect(0,0,w,h);
  c.translate(w/2,h/2);c.scale(u,u);
  c.fillStyle=col;c.fillRect(-w/2/u,-150,w/u*e,8);c.fillRect(w/2/u-w/u*e,142,w/u*e,8);
  c.scale(1.35-.35*e,1.35-.35*e);
  label(c,ahead?'LEADER OVERTAKEN':'THE LEADER IS BACK',0,-28,112,col,1200);
  label(c,(ahead?'AHEAD OF ':'')+name+(ahead?'':' TAKES IT BACK'),0,80,44,white,1100);
  c.restore();
}
export function fireworks(c:Ctx,w:number,h:number,t:number){
  if(t>2700||reduced())return;
  const u=Math.min(w/1280,h/720);
  c.save();
  for(let i=0;i<8;i++){
    const f=(t-170*i)/1280;if(f<0||f>1)continue;
    const x=w/2+(i%2?-1:1)*(303+i*61%230)*u,y=h*(.12+(i*17%56)/100);
    c.globalAlpha=Math.sin(f*Math.PI)*.82;c.lineWidth=3*u;
    c.strokeStyle=[gold,blue,pink][i%3];
    c.beginPath();
    for(let k=0;k<26;k++){
      const a=k*Math.PI/13,r=(80+k*53%88)*u*(1-(1-f)**3);
      const px=x+r*Math.cos(a),py=y+r*Math.sin(a)+u*130*f*f;
      c.moveTo(px,py);c.lineTo(px-u*16*Math.cos(a),py-u*16*Math.sin(a));
    }
    c.stroke();
  }
  c.restore();
}

export interface Coup{at:number;name:string;score:number;old:string;by:number}
export const COUP_MS=5200;
/** The crowd screen when today's leader falls. `t` = ms since the new score arrived. */
export function coup(c:Ctx,w:number,h:number,t:number,d:Coup){
  site(c,w,h);
  const still=reduced(), u=Math.min(w/1280,h/720), k=still?1:Math.min(1,t/420), e=1-(1-k)**3;
  c.save();c.fillStyle='#04081ba6';c.fillRect(0,0,w,h);
  c.translate(w/2,h/2);c.scale(u,u);
  if(!still){
    c.save();c.rotate(t/9000);c.fillStyle='#ffd45514';
    for(let i=0;i<14;i++){c.rotate(Math.PI/7);c.beginPath();c.moveTo(0,0);c.lineTo(1400,-90);c.lineTo(1400,90);c.fill()}
    c.restore();
  }
  label(c,'NEW   #1',0,-248,60,pink);
  c.save();c.scale(1.5-.5*e,1.5-.5*e);c.globalAlpha=e;label(c,d.name,0,-118,128,white,1180);c.restore();
  label(c,Math.round(d.score*(still?1:Math.min(1,t/900))).toLocaleString('en-US'),0,66,190,gold);
  const drop=still?1:Math.min(1,Math.max(0,(t-1100)/500));
  c.globalAlpha=drop;
  label(c,d.old+' falls to #2, by '+d.by.toLocaleString('en-US')+(d.by===1?' point':' points'),0,186+24*drop,38,blue);
  label(c,'WHO’S NEXT?',0,292,34,white);
  c.restore();
  if(!still&&t<160){c.save();c.globalAlpha=1-t/160;c.fillStyle='#fff';c.fillRect(0,0,w,h);c.restore()}
  fireworks(c,w,h,t);fireworks(c,w,h,t-1900);
}
