import { reduced, touch } from './arena';
import { figure, flipped, site } from './site';

type Ctx = CanvasRenderingContext2D;
type Side = 'left' | 'right';

export interface CallView {
  situation: { attackers: number; defenders: number; armed: boolean; n?: number };
  left: number; right: number;
  phase: 'open' | 'answer'; index: number;
  chosen: Side | null; answer: Side | null; timeLeft: number;
  award?: number;
}

const FONT = 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
const WHITE = '#eaf6ff', CYAN = '#2ef2ff', GOLD = '#ffd23f', DIM = '#7d8bb0';
const GREEN = '#39ff88', RED = '#ff4d4d';

function label(c: Ctx, value: string, x: number, y: number, size: number, color: string): void {
  c.font = `900 ${size}px ${FONT}`;
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = color;
  c.fillText(value, x, y);
}

function field(c: Ctx, w: number, h: number, now: number): void {
  c.fillStyle = '#05060f'; c.fillRect(0, 0, w, h);
  site(c, w, h, now);
  c.fillStyle = '#030717c9'; c.fillRect(0, 0, w, h);
  const scale = Math.min(w / 1600, h / 900);
  c.translate(w / 2, h / 2); c.scale(scale, scale); c.translate(-800, -450);
}

function team(c: Ctx, count: number, left: boolean, now: number): void {
  for (let i = 0; i < 5; i++) {
    const x = left ? 190 + i * 112 : 1410 - i * 112;
    if (i < count) {
      c.save(); c.beginPath(); c.rect(x - 56, 265, 112, 140); c.clip();
      if (!left && !flipped(x, 355, 48)) { c.translate(2 * x, 0); c.scale(-1, 1); }
      figure(c, x, 355, 48, left, reduced() ? 0 : now);
      c.restore();
    } else {
      c.save(); c.strokeStyle = left ? '#2ef2ff45' : '#ff9a5445'; c.lineWidth = 3;
      c.beginPath(); c.arc(x, 316, 20, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.roundRect(x - 31, 342, 62, 63, 18); c.stroke(); c.restore();
    }
  }
  const x = left ? 120 : 920;
  c.fillStyle = '#0a101d'; c.fillRect(x, 405, 560, 40);
  c.fillStyle = '#1b2837'; c.fillRect(x, 409, 560, 8);
  c.fillStyle = left ? CYAN : '#ff9a54'; c.fillRect(x, 405, 560, 4);
}

function device(c: Ctx, armed: boolean, now: number): void {
  c.fillStyle = armed ? '#705514' : '#17212d'; c.fillRect(765, 313, 70, 88);
  c.fillStyle = armed ? GOLD : '#34414d'; c.fillRect(773, 321, 54, 6);
  c.fillStyle = '#0b111c'; c.fillRect(773, 334, 54, 48);
  c.save();
  c.globalAlpha = armed && !reduced() ? .7 + .25 * Math.sin(now / 850) : 1;
  c.fillStyle = armed ? GOLD : '#28343e'; c.fillRect(783, 345, 34, 26);
  c.restore();
  c.fillStyle = armed ? GOLD : '#34414d'; c.fillRect(779, 390, 42, 4);
}

/** Full-screen introduction; `now` is the animation clock in milliseconds. */
export function drawCallIntro(c: Ctx, w: number, h: number, now: number): void {
  c.save(); field(c, w, h, now);
  label(c, 'THE CALL', 800, 390, 100, CYAN);
  label(c, 'Real pro rounds. Which number is true?', 800, 490, 38, WHITE);
  c.restore();
}

/** Full-screen field. Pass only the public view; `crowd` changes the prompt, not the picture. */
export function drawCall(c: Ctx, w: number, h: number, view: CallView, now: number, crowd = false, score?: number, ghost?: number): void {
  c.save(); field(c, w, h, now);
  const { attackers, defenders, armed, n } = view.situation;
  const answer = view.phase === 'answer' ? view.answer : null;
  label(c, 'THE CALL  /  ' + (view.index + 1) + ' OF 3', 800, 46, 30, CYAN);
  if (score !== undefined) label(c, 'SCORE ' + score.toLocaleString('en-US'), 230, 46, 30, GOLD);
  if (ghost !== undefined) label(c, '#1 ' + ghost.toLocaleString('en-US'), 1370, 46, 30, WHITE);
  label(c, `${attackers} AGAINST ${defenders}`, 800, 120, 76, WHITE);
  label(c, armed ? 'THE DEVICE IS ARMED' : 'DEVICE NOT ARMED', 800, 185, 32, armed ? GOLD : DIM);

  label(c, 'ATTACKERS', 400, 250, 28, CYAN);
  label(c, 'DEFENDERS', 1200, 250, 28, '#ff9a54');
  team(c, attackers, true, now);
  team(c, defenders, false, now);
  device(c, armed, now);

  label(c, `HOW OFTEN ${attackers === 1 ? 'DOES' : 'DO'} THE ${attackers} WIN?`, 800, crowd ? 468 : 485, 46, WHITE);
  if (crowd && view.phase === 'open') label(c, 'SHOUT IT: LEFT OR RIGHT?', 800, 512, 30, CYAN);
  if (answer && n !== undefined && Number.isFinite(n)) {
    label(c, `COUNTED IN ${n.toLocaleString('en-US')} PRO ROUNDS`, 800, crowd ? 555 : 545, 30, GOLD);
  } else if (!crowd && !answer) {
    label(c, touch() ? 'TAP LEFT OR RIGHT' : 'CLICK LEFT OR RIGHT', 800, 545, 30, CYAN);
  }

  for (const [side, x, value] of [['left', 30, view.left], ['right', 810, view.right]] as const) {
    const correct = answer === side, wrong = !!answer && view.chosen === side && !correct;
    const color = correct ? GREEN : wrong ? RED : answer ? DIM : WHITE;
    c.fillStyle = correct ? '#103b31ed' : wrong ? '#471b25ed' : '#091629ed';
    c.beginPath(); c.roundRect(x, 590, 760, 230, 18); c.fill();
    c.strokeStyle = color; c.lineWidth = 4; c.stroke();
    const grow = correct ? (reduced() ? 1.06 : 1.06 + .025 * Math.sin(now / 250)) : 1;
    label(c, `${value}%`, x + 380, 698, Math.round(112 * grow), color);
    const award = correct && view.chosen === side && view.award !== undefined && Number.isFinite(view.award) && view.award > 0;
    label(c, correct ? 'TRUE' : wrong ? 'YOUR PICK' : side.toUpperCase(), x + (award ? 320 : 380), 780, 28, color);
    if (award) label(c, `+${view.award}`, x + 460, 780, 28, GOLD);
  }
  if (answer && view.chosen === null) label(c, 'NO ANSWER', 800, 855, 28, RED);
  c.fillStyle = '#ffffff22'; c.fillRect(30, 875, 1540, 8);
  c.fillStyle = CYAN;
  c.fillRect(30, 875, 1540 * (view.phase === 'open' ? Math.max(0, Math.min(1, view.timeLeft / 4000)) : 0), 8);
  c.restore();
}