import { describe, expect, it } from 'vitest';
import { encodeQr, functionPatterns, maskBit, qrCapacity, rsDivisor, rsRemainder } from './qr';

const TEXT = 'SKYLINE|NEON-FOX-42|5432|Gold|231|2026-12-19';

/** Minimal reader: format info -> mask, then zigzag read of the data codewords. */
function readCodewords(m: boolean[][], ecc: 'L' | 'M') {
  const size = m.length, ver = (size - 17) / 4, g = functionPatterns(ver, ecc);
  let f1 = 0;
  const pos1: [number, number][] = [[8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8], [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]];
  pos1.forEach(([x, y], i) => { if (m[y][x]) f1 |= 1 << i; });
  const fmt = f1 ^ 0x5412;
  const bytes: number[] = [];
  let acc = 0, n = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let v = 0; v < size; v++) for (let j = 0; j < 2; j++) {
      const x = right - j, y = ((right + 1) & 2) === 0 ? size - 1 - v : v;
      if (g.fn[y][x]) continue;
      acc = (acc << 1) | ((m[y][x] !== maskBit((fmt >> 10) & 7, x, y)) ? 1 : 0);
      if (++n === 8) { bytes.push(acc); acc = 0; n = 0; }
    }
  }
  return { ver, fmt, bytes };
}

describe('qr encoder', () => {
  it('picks the smallest version that fits and respects capacity', () => {
    expect(qrCapacity(1, 'L')).toBe(17); expect(qrCapacity(1, 'M')).toBe(14);
    expect(qrCapacity(3, 'L')).toBe(53); expect(qrCapacity(10, 'L')).toBe(271);
    expect(encodeQr('x'.repeat(17), 'L').length).toBe(21);
    expect(encodeQr('x'.repeat(18), 'L').length).toBe(25);
    expect(encodeQr(TEXT, 'L').length).toBe(29); // 44 bytes -> v3 (L) = 29 modules
    expect(encodeQr(TEXT, 'M').length).toBe(33); // v4 (M)
    expect(encodeQr('x'.repeat(271), 'L').length).toBe(57);
    expect(() => encodeQr('x'.repeat(272), 'L')).toThrow();
  });

  it('has finder, timing and dark-module structure', () => {
    for (const ecc of ['L', 'M'] as const) {
      const m = encodeQr(TEXT, ecc), s = m.length;
      for (const [ox, oy] of [[0, 0], [s - 7, 0], [0, s - 7]]) {
        for (let d = 0; d < 7; d++) for (const [x, y] of [[ox + d, oy], [ox + d, oy + 6], [ox, oy + d], [ox + 6, oy + d]]) expect(m[y][x]).toBe(true);
        expect(m[oy + 3][ox + 3]).toBe(true); expect(m[oy + 1][ox + 1]).toBe(false);
      }
      for (let i = 8; i < s - 8; i++) { expect(m[6][i]).toBe(i % 2 === 0); expect(m[i][6]).toBe(i % 2 === 0); }
      expect(m[s - 8][8]).toBe(true);
    }
  });

  it('round-trips: format info is a valid BCH word and the payload reads back', () => {
    for (const ecc of ['L', 'M'] as const) {
      for (const text of [TEXT, 'A', 'ÄÖ ✓ SKYLINE']) {
        const m = encodeQr(text, ecc);
        const { ver, fmt, bytes } = readCodewords(m, ecc);
        let rem = fmt; for (let i = 14; i >= 10; i--) if ((rem >> i) & 1) rem ^= 0x537 << (i - 10);
        expect(rem).toBe(0);
        expect((fmt >> 13) & 3).toBe(ecc === 'L' ? 1 : 0);
        const want = Array.from(new TextEncoder().encode(text));
        if (ver > 3 && ecc === 'M') continue; // multi-block versions interleave codewords
        expect(bytes[0] >> 4).toBe(4);
        expect(((bytes[0] & 15) << 4) | (bytes[1] >> 4)).toBe(want.length);
        const got = want.map((_, i) => ((bytes[1 + i] & 15) << 4) | (bytes[2 + i] >> 4));
        expect(got).toEqual(want);
      }
    }
  });

  it('data + ecc codewords are divisible by the generator (Reed-Solomon)', () => {
    const div = rsDivisor(15), data = [64, 212, 5, 6, 7, 8, 9];
    const full = data.concat(rsRemainder(data, div));
    expect(rsRemainder(full, div).every(v => v === 0)).toBe(true);
  });
});
