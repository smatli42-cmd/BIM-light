// Která pole umístění předmětu mají účinek: kus na desce, na svislé ploše, mezi skříněmi a ve skříni má část polohy
// od hostitele. Pole bez účinku panel neukáže a řekne proč (kontrola panelu 2026-12-29).
import { betweenOf, faceOf, isUpright, slotOf, type Item } from '@bim-light/core';

export interface PlaceLimits {
  readonly rotation: boolean;
  readonly elevation: boolean;
  readonly mirrored: boolean;
  /** Proč některé pole chybí; null = jdou všechna. */
  readonly why: string | null;
}

export function placeLimits(it: Item): PlaceLimits {
  const all = { rotation: true, elevation: true, mirrored: true };
  if (slotOf(it))
    return {
      ...{ rotation: false, elevation: false, mirrored: false },
      why: 'Polohu, výšku i natočení dává skříň, ve které kus stojí.',
    };
  if (betweenOf(it)) return { ...all, rotation: false, why: 'Natočení dávají skříně, mezi kterými kus je.' };
  const face = faceOf(it);
  if (!face) return { ...all, why: null };
  return isUpright(face.side)
    ? { ...all, rotation: false, why: 'Na svislé ploše se kus otáčí v části Uložení (Otočení v ploše).' }
    : { ...all, elevation: false, why: 'Výšku dává plocha, na které kus leží.' };
}
