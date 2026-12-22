import {expect, it} from 'vitest';
import {validFeed} from './spectator';
it('accepts a live stage, rejects invalid or incomplete spectator data',()=>{
  const entry={stage:2,seconds:9,combo:17,score:4000};
  expect(validFeed(entry)).toBe(true);
  for(const sample of [null,{},'live',{...entry,stage:3},{...entry,score:Infinity},{...entry,combo:-1},{...entry,seconds:99}])
    expect(validFeed(sample)).toBe(false);
});
