type Context = CanvasRenderingContext2D;
const full = Math.PI * 2;
const motion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
export const reduced = () => !!motion?.matches;
/** Nobody has a mouse to click with on a phone. */
export const touch = () => !!globalThis.matchMedia?.('(pointer: coarse)').matches;

export function halo(c:Context,x:number,y:number,r:number,progress:number,col:string){
  c.save();c.translate(x,y);
  c.lineWidth=r*.045;
  c.strokeStyle='#234161';c.beginPath();c.arc(0,0,r,0,full);c.stroke();
  c.strokeStyle=col;c.beginPath();c.arc(0,0,r,-Math.PI/2,full*Math.max(0,progress)-Math.PI/2);c.stroke();
  for(let i=0;i<48;i++){
    c.rotate(full/48);c.fillStyle=i%4?'#42719b':col;
    c.fillRect(-r*.008,-r*1.13,r*.016,r*(i%4?.04:.08));
  }
  c.restore();
}

export function award(c:Context,x:number,y:number,u:number,rank:number,t:number){
  c.save();c.translate(x,y);c.scale(u,u);
  const gold=['#ffd955','#cde7ff','#ff9970'][rank-1];
  const p=reduced()?1:Math.min(1,t/650);
  c.scale(.72+.28*p,.72+.28*p);
  for(const s of [-1,1]){
    c.save();c.scale(s,1);
    for(let i=0;i<3;i++){
      c.fillStyle=gold;c.globalAlpha=1-i*.2;
      c.beginPath();c.moveTo(32,-21+i*15);c.lineTo(85-i*10,-39+i*20);
      c.lineTo(71-i*10,-21+i*20);c.lineTo(32,-10+i*15);c.fill();
    }
    c.restore();
  }
  c.strokeStyle=gold;c.lineWidth=4;c.fillStyle='#0a1125';c.beginPath();
  for(let j=0;j<6;j++)c.lineTo(42*Math.sin(j*full/6),42*Math.cos(j*full/6));
  c.closePath();c.fill();c.stroke();
  c.fillStyle=gold;c.beginPath();
  for(let j=0;j<10;j++){const r=j%2?12:25;c.lineTo(r*Math.sin(j*full/10),-r*Math.cos(j*full/10))}
  c.fill();c.restore();
}
