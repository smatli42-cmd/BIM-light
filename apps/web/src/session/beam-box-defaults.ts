// Nástroj Kaslík na trám: rozměr nového kaslíku podle osy, kde trám v modelu není. Kaslík na trámu si ho počítá sám.
import type { Session } from './session.ts';

export interface BeamBoxDefaults {
  /** Vnější šířka (mm). */
  width: number;
  /** Hloubka dna pod podhledem (mm). */
  depth: number;
}

const known = new WeakMap<Session, BeamBoxDefaults>();

export function beamBoxDefaults(s: Session): BeamBoxDefaults {
  const own = known.get(s) ?? { width: 250, depth: 200 };
  known.set(s, own);
  return own;
}
