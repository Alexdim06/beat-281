import {test,expect} from '@playwright/test';
import {TARGETS,hookText,drawn,watch,SCREENS} from './helpers';
test('two keys, three wins, no solo score, restart and exit',async({page})=>{
  const w=watch(page,TARGETS.file);
  await hookText(page);await page.goto(TARGETS.file+'?test');
  const see=async(label:string,timeout=6000)=>expect.poll(()=>drawn(page,140),{timeout,intervals:[35]}).toContain(label);
  await page.keyboard.press('2');await see('FACE OFF');
  await page.screenshot({path:SCREENS+'/duel.png'});
  await page.keyboard.press('a');await page.keyboard.press('l');
  for(let i=1;i<=3;i++){
    await see('HEAT  '+i+'  /  5');await see('GO');
    await page.waitForTimeout(170);await page.keyboard.press('a');
    await page.waitForTimeout(90);await page.keyboard.press('l');await see('CYAN +1');
  }
  await see('CYAN WINS');
  await page.screenshot({path:SCREENS+'/wins.png'});
  await page.keyboard.press('2');await see('FACE OFF');await page.keyboard.press('Escape');
  await see('BEAT 281');
  expect(await page.evaluate(()=>localStorage.getItem('skyline-test:activity'))).toBeNull();
  expect(w.errors).toEqual([]);
});
test('a completed run becomes a pace replay, cleared with the daily ranking',async({page})=>{
  await hookText(page);await page.goto(TARGETS.file+'?autoplay&speed=14');
  await expect.poll(()=>page.evaluate(()=>localStorage.getItem('skyline-test:ghost-v1')),{timeout:10000}).toBeTruthy();
  const data=await page.evaluate(()=>JSON.parse(localStorage.getItem('skyline-test:ghost-v1')!));
  expect(data.scores.length).toBe(345);expect(data.scores[0]).toBe(0);
  expect(new Set(data.scores).size).toBeGreaterThan(10);
  await expect.poll(async()=>(await drawn(page)).some(s=>s.endsWith(' TODAY’S #1, '+data.name))).toBe(true);
  await page.keyboard.press('Shift+Alt+KeyC');await page.keyboard.press('Shift+Alt+KeyC');
  expect(await page.evaluate(()=>localStorage.getItem('skyline-test:ghost-v1'))).toBeNull();
  expect(await page.evaluate(()=>localStorage.getItem('skyline:ghost-v1'))).toBeNull();
});

test('clicking the duel button mirrors the duel and restores standings on escape',async({page,context})=>{
  const board=await context.newPage();await hookText(board);await board.goto(TARGETS.file+'?test#board');
  await page.goto(TARGETS.file+'?test');await page.waitForTimeout(300);
  await page.mouse.click(1000,60);
  await expect.poll(()=>drawn(board)).toContain('LIVE    /    1V1');
  await page.keyboard.press('Escape');
  await expect.poll(()=>drawn(board)).toContain('SET THE FIRST SCORE');
});

test('a round left in a hidden tab is dropped without a score',async({page})=>{
  await hookText(page);await page.goto(TARGETS.file+'?test');await page.waitForTimeout(300);
  await page.mouse.click(400,600);
  await expect.poll(()=>drawn(page,140),{timeout:8000}).toContain('PRO');
  await page.evaluate(()=>{
    Object.defineProperty(document,'hidden',{value:true,configurable:true});
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect.poll(()=>drawn(page,140)).toContain('BEAT 281');
  expect(await page.evaluate(()=>Object.keys(localStorage).filter(k=>k.includes(':day:')))).toEqual([]);
});

test('the crowd screen announces a new leader, but not the first score',async({page,context})=>{
  const board=await context.newPage();await hookText(board);await board.goto(TARGETS.file+'?test#board');
  await page.goto(TARGETS.file+'?test');
  const save=(callsign:string,total:number)=>board.evaluate(([c,n])=>{
    const d=new Date(),p=(v:number)=>String(v).padStart(2,'0');
    const key='skyline-test:day:'+d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate());
    const list=JSON.parse(localStorage.getItem(key)||'[]');
    localStorage.setItem(key,JSON.stringify([...list,{callsign:c,total:n,medianReactionMs:300,at:Date.now()}]));
  },[callsign,total] as const);
  await save('BLAZE-LYNX-92',5000);
  await expect.poll(()=>drawn(board),{timeout:5000}).toContain('BLAZE-LYNX-92');
  expect(await drawn(board)).not.toContain('NEW   #1');
  await expect.poll(()=>drawn(board),{timeout:5000}).toContain('WINDOW 1 OF 281');
  await save('NOVA-COMET-35',5304);
  await expect.poll(()=>drawn(board),{timeout:5000}).toContain('BLAZE-LYNX-92 falls to #2, by 304 points');
  await board.waitForTimeout(700);await board.screenshot({path:SCREENS+'/coup.png'});
  await expect.poll(()=>drawn(board),{timeout:8000}).toContain("TODAY'S TOP 10");
});
