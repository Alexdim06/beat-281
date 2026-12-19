import { describe, expect, it } from 'vitest';
import { sfx, unlockAudio } from './audio';

describe('audio', () => {
  it('is a safe no-op without WebAudio (jsdom)', () => {
    expect(() => { unlockAudio(); unlockAudio(); Object.values(sfx).forEach((f) => f()); }).not.toThrow();
  });
});
