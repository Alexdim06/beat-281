import { compareToPros } from '../data/benchmarks';
import { RANKS } from './ranks';
import { CARD_H, CARD_W, drawCard, proLine, type CardData } from './screens';

// The fragment travels with the link but is never submitted to the server or the board.
export function shareLink(d: CardData) {
  return location.origin + location.pathname + '#score=' +
    [d.callsign,d.total,d.title,Math.round(d.medianMs),d.date].join('.');
}

export function parseScore(hash: string): CardData | null {
  const match = /^#score=([A-Z]{1,20}-[A-Z]{1,20}-\d{2})\.(\d{1,4})\.([A-Za-z]+)\.(\d{1,5})\.(\d{4}-\d{2}-\d{2})$/.exec(hash);
  if (!match) return null;
  const [,callsign,points,title,time,date] = match;
  const total = Number(points), medianMs = Number(time);
  if (total > 9000 || !RANKS.some(t => t === title) || (medianMs && medianMs < 100)
    || !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0,10) !== date) return null;
  const comparison = medianMs ? compareToPros(medianMs) : null;
  return { callsign,total,title,medianMs,date,qr:null,proText:comparison ? proLine(comparison) : 'No benchmark available' };
}

export function showSharedCard(canvas: HTMLCanvasElement) {
  const data = parseScore(location.hash);
  document.body.style.cssText='background:#080d20;color:white;overflow:auto;text-align:center;cursor:auto;font:18px system-ui';
  const main = document.createElement('main');
  main.style.cssText='margin:auto;padding:5vh 4vw;max-width:900px';
  main.innerHTML = '<h1>Skyline Reflex</h1><p>Shared score · Unverified</p>';
  document.body.append(main);
  if (data) {
    canvas.width = CARD_W; canvas.height = CARD_H;
    canvas.style.cssText='width:100%;height:auto;border-radius:12px';
    main.append(canvas);
    drawCard(canvas.getContext('2d')!, data);
    const save = document.createElement('button');
    save.textContent='Save PNG';
    save.onclick=()=>{
      const a=document.createElement('a');
      a.href=canvas.toDataURL(); a.download='Skyline-'+data.callsign+'.png'; a.click();
    };
    main.append(save);
    if (typeof navigator.share === 'function') {
      const share = document.createElement('button');
      share.textContent = 'Share score';
      share.onclick = async () => {
        try {
          await navigator.share({ title:'Skyline Reflex', text:'Can you beat my score of '+data.total+'?', url:location.href });
        } catch (error) {
          if (!(error instanceof DOMException && error.name === 'AbortError')) share.textContent = 'Share unavailable · Save PNG';
        }
      };
      main.append(share);
    }
  } else { canvas.remove(); main.textContent='This score link is invalid.'; }
  const play=document.createElement('button');
  play.textContent='Play Skyline Reflex';
  play.onclick=()=>{ history.replaceState(null, '', location.pathname); location.reload(); };
  main.append(play);
  for (const b of main.querySelectorAll('button')) b.style.cssText='background:#2ef2ff;color:#040919;border:none;padding:15px 20px;margin:12px 4px;font:bold 16px system-ui;border-radius:8px;cursor:pointer';
}
