// Small QR Code encoder (ISO 18004): byte mode, versions 1-10, ECC L or M, automatic version and mask. No dependencies.
export type Ecc = 'L' | 'M';
const ECC_PER_BLOCK = { L: [0, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18], M: [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26] };
const NUM_BLOCKS = { L: [0, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4], M: [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5] };
const FORMAT_BITS = { L: 1, M: 0 };
export const MAX_VERSION = 10;

const bit = (v: number, i: number) => ((v >>> i) & 1) !== 0;
const sizeOf = (ver: number) => ver * 4 + 17;

function rawModules(ver: number): number {
  let r = (16 * ver + 128) * ver + 64;
  if (ver >= 2) { const n = Math.floor(ver / 7) + 2; r -= (25 * n - 10) * n - 55; if (ver >= 7) r -= 36; }
  return r;
}
const dataCodewords = (ver: number, e: Ecc) => Math.floor(rawModules(ver) / 8) - ECC_PER_BLOCK[e][ver] * NUM_BLOCKS[e][ver];
/** Max payload bytes: mode (4 bits) + length (8 bits, 16 from version 10) come first. */
export const qrCapacity = (ver: number, e: Ecc) => dataCodewords(ver, e) - (ver < 10 ? 2 : 3);

function alignPositions(ver: number): number[] {
  if (ver === 1) return [];
  const n = Math.floor(ver / 7) + 2, step = Math.ceil((ver * 4 + 4) / (n * 2 - 2)) * 2, r = [6];
  for (let p = sizeOf(ver) - 7; r.length < n; p -= step) r.splice(1, 0, p);
  return r;
}

// --- Reed-Solomon over GF(256), polynomial 0x11D ---
function gfMul(x: number, y: number): number {
  let z = 0;
  for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11d); z ^= ((y >>> i) & 1) * x; }
  return z;
}
export function rsDivisor(degree: number): number[] {
  const r = new Array<number>(degree).fill(0);
  r[degree - 1] = 1;
  let root = 1;
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < degree; j++) { r[j] = gfMul(r[j], root); if (j + 1 < degree) r[j] ^= r[j + 1]; }
    root = gfMul(root, 2);
  }
  return r;
}
export function rsRemainder(data: number[], div: number[]): number[] {
  const r = div.map(() => 0);
  for (const b of data) {
    const f = b ^ r.shift()!;
    r.push(0);
    div.forEach((c, i) => { r[i] ^= gfMul(c, f); });
  }
  return r;
}

function interleave(data: number[], ver: number, e: Ecc): number[] {
  const nb = NUM_BLOCKS[e][ver], eccLen = ECC_PER_BLOCK[e][ver], raw = Math.floor(rawModules(ver) / 8);
  const nShort = nb - (raw % nb), shortLen = Math.floor(raw / nb), div = rsDivisor(eccLen), blocks: number[][] = [];
  for (let i = 0, k = 0; i < nb; i++) {
    const dat = data.slice(k, k + shortLen - eccLen + (i < nShort ? 0 : 1));
    k += dat.length;
    const ecc = rsRemainder(dat, div);
    if (i < nShort) dat.push(0); // placeholder so all blocks line up; skipped below
    blocks.push(dat.concat(ecc));
  }
  const out: number[] = [];
  for (let i = 0; i < blocks[0].length; i++) blocks.forEach((b, j) => { if (i !== shortLen - eccLen || j >= nShort) out.push(b[i]); });
  return out;
}

interface Grid { size: number; m: boolean[][]; fn: boolean[][] }

function drawFormat(g: Grid, e: Ecc, mask: number): void {
  const data = (FORMAT_BITS[e] << 3) | mask;
  let rem = data;
  for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
  const bits = ((data << 10) | rem) ^ 0x5412, s = g.size;
  const set = (x: number, y: number, v: boolean) => { g.m[y][x] = v; g.fn[y][x] = true; };
  for (let i = 0; i <= 5; i++) set(8, i, bit(bits, i));
  set(8, 7, bit(bits, 6)); set(8, 8, bit(bits, 7)); set(7, 8, bit(bits, 8));
  for (let i = 9; i < 15; i++) set(14 - i, 8, bit(bits, i));
  for (let i = 0; i < 8; i++) set(s - 1 - i, 8, bit(bits, i));
  for (let i = 8; i < 15; i++) set(8, s - 15 + i, bit(bits, i));
  set(8, s - 8, true);
}

/** Function patterns only (finders, timing, alignment, version, reserved format area). */
export function functionPatterns(ver: number, e: Ecc = 'M'): Grid {
  const size = sizeOf(ver), mk = () => Array.from({ length: size }, () => new Array<boolean>(size).fill(false));
  const g: Grid = { size, m: mk(), fn: mk() };
  const set = (x: number, y: number, v: boolean) => { g.m[y][x] = v; g.fn[y][x] = true; };
  for (let i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]]) {
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const x = cx + dx, y = cy + dy, d = Math.max(Math.abs(dx), Math.abs(dy));
      if (x >= 0 && x < size && y >= 0 && y < size) set(x, y, d !== 2 && d !== 4);
    }
  }
  const ap = alignPositions(ver);
  ap.forEach((cy, i) => ap.forEach((cx, j) => {
    if ((i === 0 && j === 0) || (i === 0 && j === ap.length - 1) || (i === ap.length - 1 && j === 0)) return;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  }));
  drawFormat(g, e, 0);
  if (ver >= 7) {
    let rem = ver;
    for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
    const bits = (ver << 12) | rem;
    for (let i = 0; i < 18; i++) { const a = size - 11 + (i % 3), b = Math.floor(i / 3); set(a, b, bit(bits, i)); set(b, a, bit(bits, i)); }
  }
  return g;
}

export const maskBit = (mask: number, x: number, y: number): boolean => [
  (x + y) % 2 === 0, y % 2 === 0, x % 3 === 0, (x + y) % 3 === 0, (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  ((x * y) % 2) + ((x * y) % 3) === 0, (((x * y) % 2) + ((x * y) % 3)) % 2 === 0, (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
][mask];

function applyMask(g: Grid, mask: number): void {
  for (let y = 0; y < g.size; y++) for (let x = 0; x < g.size; x++) if (!g.fn[y][x] && maskBit(mask, x, y)) g.m[y][x] = !g.m[y][x];
}

function penalty(m: boolean[][]): number {
  const s = m.length;
  let p = 0, dark = 0;
  const lines: string[] = [];
  for (let i = 0; i < s; i++) {
    lines.push(m[i].map(v => (v ? '1' : '0')).join(''), m.map(r => (r[i] ? '1' : '0')).join(''));
  }
  for (const l of lines) {
    for (const run of l.match(/0+|1+/g)!) if (run.length >= 5) p += 3 + run.length - 5;
    p += 40 * (l.match(/(?=00001011101|10111010000)/g)?.length ?? 0);
  }
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    if (m[y][x]) dark++;
    if (x + 1 < s && y + 1 < s && m[y][x] === m[y][x + 1] && m[y][x] === m[y + 1][x] && m[y][x] === m[y + 1][x + 1]) p += 3;
  }
  return p + (Math.ceil(Math.abs(dark * 20 - s * s * 10) / (s * s)) - 1) * 10;
}

/** Returns the module matrix (true = dark), without the quiet zone. Throws when the text does not fit version 10. */
export function encodeQr(text: string, ecc: Ecc = 'M'): boolean[][] {
  const bytes = Array.from(new TextEncoder().encode(text));
  let ver = 1;
  while (ver <= MAX_VERSION && bytes.length > qrCapacity(ver, ecc)) ver++;
  if (ver > MAX_VERSION) throw new Error(`QR payload too long: ${bytes.length} bytes`);

  const bits: number[] = [];
  const put = (v: number, n: number) => { for (let i = n - 1; i >= 0; i--) bits.push((v >>> i) & 1); };
  put(4, 4); put(bytes.length, ver < 10 ? 8 : 16); bytes.forEach(b => put(b, 8));
  const cap = dataCodewords(ver, ecc) * 8;
  put(0, Math.min(4, cap - bits.length));
  while (bits.length % 8) bits.push(0);
  const data: number[] = [];
  for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  for (let pad = 0xec; data.length < cap / 8; pad ^= 0xec ^ 0x11) data.push(pad);

  const all = interleave(data, ver, ecc), g = functionPatterns(ver, ecc);
  let i = 0;
  for (let right = g.size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let v = 0; v < g.size; v++) for (let j = 0; j < 2; j++) {
      const x = right - j, y = ((right + 1) & 2) === 0 ? g.size - 1 - v : v;
      if (!g.fn[y][x] && i < all.length * 8) { g.m[y][x] = bit(all[i >>> 3], 7 - (i & 7)); i++; }
    }
  }
  let best = 0, bestP = Infinity;
  for (let mask = 0; mask < 8; mask++) {
    applyMask(g, mask); drawFormat(g, ecc, mask);
    const p = penalty(g.m);
    if (p < bestP) { bestP = p; best = mask; }
    applyMask(g, mask);
  }
  applyMask(g, best); drawFormat(g, ecc, best);
  return g.m;
}
