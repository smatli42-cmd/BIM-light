// Značka výškového pásu na kopii stěny (wall/band-model.ts). Drží se mimo data: kopie žije jen ve výpočtu.
import type { Wall } from './types.ts';

const marks = new WeakMap<Wall, number>();

export function markBand(w: Wall, band: number): Wall {
  marks.set(w, band);
  return w;
}

/** Zvolený pás kopie, nebo undefined (běžná stěna: pás podle výšky řezu). */
export const markedBand = (w: Wall): number | undefined => marks.get(w);

/** Přípona klíče mezipaměti: výsledky různých pásů téže stěny se nesmí přepisovat. */
export const bandKey = (...ws: readonly (Wall | undefined)[]): string => {
  const ks = ws.flatMap((w) => {
    const b = w && marks.get(w);
    return b === undefined ? [] : [`${(w as Wall).id}~${b}`];
  });
  return ks.length ? `|${ks.join(',')}` : '';
};
