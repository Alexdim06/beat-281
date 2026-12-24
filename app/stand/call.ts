import { reduced } from './arena';
import { figure, flipped, site } from './site';

type Ctx = CanvasRenderingContext2D;
type Side = 'left' | 'right';

export interface CallView {
  situation: { attackers: number; defenders: number; armed: boolean; n?: number };
  left: number; right: number;
  phase: 'open' | 'answer'; index: number;
  chosen: Side | null; answer: Side | null; timeLeft: number;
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

  label(c, 'ATTACKERS', 360, 250, 28, CYAN);
  label(c, 'DEFENDERS', 1240, 250, 28, '#ff9a54');
  for (let i = 0; i < attackers; i++) figure(c, 136 + i * 112, 355, 28, true, reduced() ? 0 : now);
  for (let i = 0; i < defenders; i++) {
    const x = 1464 - i * 112;
    c.save();
    if (!flipped(x, 355, 28)) { c.translate(2 * x, 0); c.scale(-1, 1); }
    figure(c, x, 355, 28, false, reduced() ? 0 : now);
    c.restore();
  }
  c.lineWidth = 6;
  for (const [x, direction, color] of [[700, 1, CYAN], [900, -1, '#ff9a54']] as const) {
    c.strokeStyle = color; c.beginPath(); c.moveTo(x - 30 * direction, 355);
    c.lineTo(x + 30 * direction, 355); c.lineTo(x + 10 * direction, 335);
    c.moveTo(x + 30 * direction, 355); c.lineTo(x + 10 * direction, 375); c.stroke();
  }

  label(c, `HOW OFTEN ${attackers === 1 ? 'DOES' : 'DO'} THE ${attackers} WIN?`, 800, crowd ? 468 : 485, 46, WHITE);
  if (crowd) label(c, 'SHOUT IT: LEFT OR RIGHT?', 800, 512, 30, CYAN);
  if (answer && n !== undefined && Number.isFinite(n)) {
    label(c, `TRUE IN ${n.toLocaleString('en-US')} PRO ROUNDS`, 800, crowd ? 555 : 545, 30, GOLD);
  } else if (!crowd && !answer) {
    label(c, 'CLICK LEFT OR RIGHT', 800, 545, 30, CYAN);
  }

  for (const [side, x, value] of [['left', 30, view.left], ['right', 810, view.right]] as const) {
    const correct = answer === side, wrong = !!answer && view.chosen === side && !correct;
    const color = correct ? GREEN : wrong ? RED : answer ? DIM : WHITE;
    c.fillStyle = correct ? '#103b31ed' : wrong ? '#471b25ed' : '#091629ed';
    c.beginPath(); c.roundRect(x, 590, 760, 230, 18); c.fill();
    c.strokeStyle = color; c.lineWidth = 4; c.stroke();
    const grow = correct ? (reduced() ? 1.06 : 1.06 + .025 * Math.sin(now / 250)) : 1;
    label(c, `${value}%`, x + 380, 698, Math.round(112 * grow), color);
    label(c, correct ? 'TRUE' : wrong ? 'YOUR PICK' : side.toUpperCase(), x + 380, 780, 28, color);
  }
  if (answer && view.chosen === null) label(c, 'NO ANSWER', 800, 855, 28, RED);
  c.fillStyle = '#ffffff22'; c.fillRect(30, 875, 1540, 8);
  c.fillStyle = CYAN;
  c.fillRect(30, 875, 1540 * (view.phase === 'open' ? Math.max(0, Math.min(1, view.timeLeft / 4000)) : 0), 8);
  c.restore();
}