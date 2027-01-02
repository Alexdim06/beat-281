// ?both: the player's screen and the crowd's screen in one window, for somebody who has one monitor and two minutes.
// Each screen is the same page in a frame, so nothing here can behave differently from the booth.
const CSS = `html,body{overflow:auto;cursor:default;user-select:text}body{color:#eaf6ff;font:600 16px/1.5 system-ui,sans-serif}
main{box-sizing:border-box;max-width:1900px;margin:auto;padding:16px 20px;display:grid;gap:14px 20px;grid-template-columns:1.9fr 1fr;align-items:start}
header{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:8px 20px;align-items:center}h1{margin:0;font-size:26px;font-weight:900}#who{margin:0 auto 0 0;color:#ffd23f;font-weight:800}
button{border:0;border-radius:10px;padding:12px 22px;background:#ff2e88;color:#09051b;font:900 17px system-ui,sans-serif;cursor:pointer}button:focus-visible{outline:3px solid #fff;outline-offset:3px}
h2{margin:0 0 6px;font-size:15px;letter-spacing:.06em;color:#2ef2ff}iframe{display:block;width:100%;aspect-ratio:16/9;border:0;border-radius:10px;background:#05060f}
ol{margin:14px 0 0;padding-left:22px;color:#b9c6e4}small{grid-column:1/-1;color:#8f9dc2}@media(max-width:900px){main{grid-template-columns:1fr}}`;

/** The bot keeps its scores on the test board, so watching never touches the real one. */
export const frames = (bot: boolean) => bot
  ? { game: '?autoplay', crowd: '?test#board', who: 'A bot is playing. Its scores stay off the real board.', button: 'PLAY IT YOURSELF' }
  : { game: '?solo', crowd: '?crowd#board', who: 'Your turn. Click the game to start.', button: 'WATCH THE BOT' };

export function showBoth(notice: string): void {
  const style = document.createElement('style'); style.textContent = CSS; document.head.append(style);
  document.body.innerHTML = `<main><header><h1>BEAT 281</h1><p id="who" role="status"></p><button type="button"></button></header>
<section><h2>THE PLAYER</h2><iframe id="game" title="The game" allow="autoplay; fullscreen"></iframe></section>
<section><h2>THE CROWD: SECOND SCREEN</h2><iframe id="crowd" title="The crowd screen"></iframe>
<ol><li>The score arrives here while the player is still shooting.</li><li>In The Call, the whole queue can shout an answer.</li><li>Every finished round lights one of 281 windows.</li></ol></section>
<small>${notice}</small></main>`;
  const [game, crowd] = document.querySelectorAll('iframe'), who = document.querySelector('#who')!, button = document.querySelector('button')!;
  let bot = true;
  const show = () => {
    const f = frames(bot);
    who.textContent = f.who; button.textContent = f.button; game.src = f.game; crowd.src = f.crowd;
    if (!bot) game.focus(); // so that 2, A and L reach the game
  };
  button.onclick = () => { bot = !bot; show(); };
  show();
}
