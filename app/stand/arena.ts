type Context = CanvasRenderingContext2D;
const full = Math.PI * 2;
const motion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
export const reduced = () => !!motion?.matches;

// Cache the skyline, independent of the RNG stream for game targets.
let skyline: HTMLCanvasElement | undefined;
export function city(ctx: Context, w: number, h: number, time: number) {
  if (!w || !h || typeof document === 'undefined' || !globalThis.CanvasRenderingContext2D) return;
  if (!skyline) {
    skyline = document.createElement('canvas');
    skyline.width = 2560; skyline.height = 1440;
    const c = skyline.getContext('2d')!;
    c.scale(2,2);
    const sky = c.createLinearGradient(0,0,0,500);
    ['#050919','#0a2144','#28256a','#963676','#ff8968'].forEach((v,i)=>sky.addColorStop(i/4,v));
    c.fillStyle=sky; c.fillRect(0,0,1280,500);
    let seed=281;
    const random=()=> (seed=seed*16807%2147483647)/2147483647;
    for(let i=0;i<190;i++){
      c.fillStyle=i%4?'#9ae0ff77':'#f3fcff';
      c.fillRect(random()*1280,random()*345,1+random(),1);
    }
    const sun=c.createLinearGradient(0,220,0,444);
    sun.addColorStop(0,'#ffcb71');sun.addColorStop(1,'#ff2180');
    c.save();c.beginPath();c.arc(950,348,120,0,full);c.clip();c.fillStyle=sun;
    c.fillRect(810,218,280,104);
    for(let i=0;i<10;i++) c.fillRect(810,324+i*15,280,13-i);
    c.restore();
    for(let layer=0;layer<3;layer++){
      for(let x=-15;x<1280;){
        const width=18+Math.floor(random()*38)+layer*7;
        const height=25+random()*(122+90*Math.abs(x-700)/700)+layer*12;
        const y=495-height;
        const tint=random()>.36?'#28eaff':'#ff338d';
        c.fillStyle=['#38295d','#191841','#070f25'][layer];
        c.fillRect(x,y,width,height);
        c.fillRect(x+5,y-7,width*.6,8);
        if(height>150){
          c.fillRect(x+12,y-39,2,34);
          c.fillStyle='#ff668f';c.fillRect(x+12,y-40,2,3);
        }
        c.fillStyle=tint+(layer===2?'b0':'52');
        c.fillRect(x,y,width,2);c.fillRect(x,y,1,height);
        for(let l=7;l<width-5;l+=8)for(let k=9;k<height;k+=9){
          if(random()<.63)continue;
          c.fillStyle=random()>.8?'#ffd47782':tint+'60';
          c.fillRect(x+l,y+k,4,2);
        }
        x+=width+random()*9;
      }
    }
    const floor=c.createLinearGradient(0,495,0,720);
    floor.addColorStop(0,'#331636');floor.addColorStop(.22,'#171332');floor.addColorStop(1,'#05081a');
    c.fillStyle=floor;c.fillRect(0,495,1280,225);
    c.fillStyle='#ff5a9a'; c.fillRect(0,494,1280,2);
    c.strokeStyle='#ff399645'; c.beginPath();
    for(let i=-22;i<=22;i++){c.moveTo(640+i*30,495);c.lineTo(640+i*215,720)}
    c.stroke();
  }
  ctx.drawImage(skyline,0,0,w,h);
  ctx.strokeStyle='#ed489c4d';ctx.lineWidth=1;ctx.beginPath();
  for(let i=0;i<11;i++){
    const f=(i+(reduced()?0:time/2200%1))/11, y=h*(495+225*f*f)/720;
    ctx.moveTo(0,y);ctx.lineTo(w,y);
  }
  ctx.stroke();
}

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
