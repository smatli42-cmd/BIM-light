// Rozměry společného dílu s doplněnými výchozími hodnotami druhu (A5c, Rozhodl Code A5c-2) a zapuštění soklu.
import type { SharedBox } from './shared-box.ts';
import { SHARED_DEFAULTS, type SharedBinding, type SharedParams } from './types.ts';

export const paramsOf = (
  s: SharedBinding,
): Required<Omit<SharedParams, 'returns' | 'depth' | 'ends'>> & SharedParams => ({
  ...SHARED_DEFAULTS[s.kind],
  ...s.params,
});

/** Zapuštění čela soklu za líc korpusů: zadané, jinak jako vlastní sokl kusů (zapuštěný 0, předsazený před líc). */
export const plinthSet = (s: SharedBinding, b: SharedBox): number => s.params.overhang ?? b.yp - b.yc;

/** Totéž pro čelo soklu: nikdy ne v místě vodítka dveří před korpusem, které visí vpředu pod dnem. */
export const plinthOverhang = (s: SharedBinding, b: SharedBox): number =>
  Math.max(plinthSet(s, b), b.yg - b.yc);
