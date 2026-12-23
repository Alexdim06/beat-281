import { describe, expect, it } from 'vitest';
import { PLAY, Title } from './title';

describe('title screen', () => {
  it('never swallows a click on the play button, the text or the middle of the screen', () => {
    const t = new Title();
    for (let now = 0; now < 40000; now += 37)
      for (const [x, y] of [[PLAY.x + 1, PLAY.y + 1], [PLAY.x + PLAY.w - 1, PLAY.y + PLAY.h - 1], [345, 564], [640, 360], [640, 400], [300, 300], [1035, 67]]) expect(t.shoot(x, y, now)).toBeNull();
  });
  it('the drone can be shot once, then flies back in', () => {
    const t = new Title(), hit = (now: number) => { const d = t.droneAt(now); return t.shoot(d.x, d.y, now); };
    expect(hit(5000)).toBe('drone'); expect(hit(5100)).not.toBe('drone'); expect(hit(8000)).toBe('drone'); expect(t.hits).toBe(2);
  });
  it('the robot takes two shots, the third one starts the game', () => {
    const t = new Title(), poke = () => t.shoot(950, 470, 100);
    expect([poke(), poke(), poke()]).toEqual(['hero', 'hero', null]);
    t.reset(); expect(poke()).toBe('hero');
  });
  it('stays up while the mouse moves and lets go after a pause', () => {
    const t = new Title(); expect(t.held(50000)).toBe(false);
    t.move(10, 10, 50000); expect(t.held(57000)).toBe(true); expect(t.held(59000)).toBe(false);
  });
});
