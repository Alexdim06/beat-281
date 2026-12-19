import type { Rng } from './rng';

const ADJ = ['NEON', 'RAPID', 'IRON', 'SOLAR', 'GHOST', 'VOLT', 'FROST', 'NOVA', 'SWIFT', 'PIXEL', 'TURBO', 'LUNAR', 'STORM', 'CYBER', 'ULTRA', 'BLAZE'];
const NOUN = ['FOX', 'HAWK', 'LYNX', 'COMET', 'VIPER', 'ORCA', 'RAVEN', 'TIGER', 'WOLF', 'BOLT', 'DRAKE', 'PUMA', 'FALCON', 'SHARK', 'OTTER', 'MANTA'];

/** e.g. "NEON-FOX-42". Original words only. */
export function makeCallsign(r: Rng): string {
  const pick = (a: string[]) => a[Math.floor(r() * a.length)];
  return `${pick(ADJ)}-${pick(NOUN)}-${10 + Math.floor(r() * 90)}`;
}
