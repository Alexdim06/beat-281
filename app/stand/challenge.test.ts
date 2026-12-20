import { expect, it } from 'vitest';
import { challengeResult, targetMs } from './challenge';

it('reads the median and hides the challenge if pro data is absent', () => {
  expect(targetMs({available: true, n: 200, quantilesMs: Array.from({length:101}, (_,i)=>200+i)})).toBe(250);
  expect(targetMs({available:false})).toBeNull();
  expect(targetMs({available:true,n:3,quantilesMs:[120,180,240]})).toBeNull();
});
it('compares the displayed median, not a single hit or the duel win count', () => {
  expect(challengeResult(253,281)).toBe('28 ms faster');
  expect(challengeResult(281.3,281)).toBe('TIED');
  expect(challengeResult(345,281)).toBe('64 ms slower');
  expect(challengeResult(0,281)).toBeNull();
  expect(challengeResult(NaN,281)).toBeNull();
});
