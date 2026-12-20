import { dateKey } from '../game/daily';
import { targetMs } from './challenge';

const empty = () => ({ runs: 0, rematches: 0, wins: 0 });
type Counts = ReturnType<typeof empty>;

// One booth writer. Never infer unique visitors from a callsign or the capped leaderboard.
export function boothStats(test: boolean) {
  const key = test ? 'skyline-test:activity' : 'skyline:activity';
  let day = '', counts = empty(), volatile = false;
  function read() {
    const today = dateKey();
    if (day !== today) {
      day = today;
      counts = empty();
      try {
        const d = JSON.parse(localStorage.getItem(key) || 'null');
        if (d?.day === day && [d.runs,d.wins,d.rematches].every(n => Number.isSafeInteger(n) && n >= 0)
          && d.wins <= d.runs && d.rematches <= d.runs) {
          counts = { runs:d.runs, wins:d.wins, rematches:d.rematches };
        }
      } catch { volatile = true; }
    }
    return { day, ...counts, volatile };
  }
  function save(next: Counts) {
    counts = next;
    try { localStorage.setItem(key, JSON.stringify({day,...counts})); volatile = false; }
    catch { volatile = true; }
  }
  return {
    read,
    clear() { read(); save(empty()); },
    finish(ms: number, rematch: boolean) {
      read();
      const target = targetMs();
      save({ runs: counts.runs+1, rematches: counts.rematches+Number(rematch),
        wins: counts.wins+Number(!!target && ms > 0 && Math.round(ms) < target) });
    },
  };
}

export function showStats(stats: ReturnType<typeof boothStats>, saved: number) {
  const old = document.querySelector('#activity');
  if (old) { old.remove(); return; }
  const d = stats.read();
  const panel = document.createElement('dialog');
  panel.id = 'activity';
  panel.style.cssText = 'background:#080e21;color:#f5fbff;border:2px solid #2ef2ff;border-radius:20px;padding:36px;font:18px system-ui;cursor:auto;width:min(78vw,620px)';
  panel.innerHTML = `<strong style="color:#2ef2ff">SKYLINE REFLEX &nbsp; / &nbsp; BOOTH REPORT</strong>
    <h2>${d.day}</h2><p>Completed rounds today · Includes rematches</p>
    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px">
    ${[[d.runs,'Rounds'],[d.rematches,'Rematches'],[d.wins,'Under '+targetMs()+' ms']].map(([n,s]) =>
      `<div style="padding:16px;background:#152340;border-radius:12px"><b style="font-size:36px;color:#ffda56">${n}</b><br>${s}</div>`).join('')}</div>
    <p>${saved} retained ${saved===1?'score':'scores'} · Counts rounds, not unique visitors.</p>
    <p>${d.volatile?'Counters in memory only. ':''}Snapshot at ${new Date().toLocaleTimeString()} · Play continues.</p>
    <button>Save CSV</button> <button>Close</button>`;
  document.body.append(panel);
  const [download, close] = panel.querySelectorAll('button');
  for (const b of [download,close]) b.style.cssText='padding:12px 22px;background:#2ef2ff;color:#081327;font:bold 16px system-ui;border:none;border-radius:6px;cursor:pointer';
  download.onclick = () => {
    const csv = 'date,completed_rounds,completed_rematches,under_target,target_ms,retained_scores\r\n'
      + [d.day,d.runs,d.rematches,d.wins,targetMs(),saved].join(',');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], {type:'text/csv'}));
    a.download = 'skyline-'+d.day+'.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href),1000);
  };
  close.onclick = () => panel.close();
  panel.onclose = () => panel.remove();
  panel.showModal();
}
