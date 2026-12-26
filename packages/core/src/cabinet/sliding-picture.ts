// Svislý řez posuvnými dveřmi jako obdélníky pro obrázky v panelu (docs/navrh-posuvne-dvere.md 5): tytéž výpočty jako
// dílce a tělesa, takže obrázek ukazuje právě nastavené míry. Souřadnice y od čela dozadu, z od podlahy skříně.
import { FRAME_FACE } from './sliding-carriages.ts';
import { leafFront, slideMeasures, type SlideMeasures } from './sliding-measures.ts';
import { railProfiles, type SectionRect } from './sliding-tracks.ts';
import { slideOpening, slidingMount } from './sliding.ts';
import type { CorpusParams, SlidingDoors } from './types.ts';

export interface SlidingSection {
  readonly m: SlideMeasures;
  /** Přední hrana boku (0 mezi boky). */
  readonly body: number;
  /** Řezané desky: dno, strop a sokl za vodítkem. */
  readonly boards: readonly SectionRect[];
  /** Křídla odpředu a výplň uvnitř rámu. */
  readonly leaves: readonly SectionRect[];
  readonly fills: readonly SectionRect[];
  readonly rails: Readonly<Record<'top' | 'bottom', readonly (readonly SectionRect[])[]>>;
}

export function slidingSection(
  p: CorpusParams,
  t: { readonly carcass: number; readonly door: number },
  sl: SlidingDoors,
): SlidingSection {
  const m = slideMeasures(sl, t.door);
  const o = slideOpening(p, t.carcass, sl, m);
  const lanes = Array.from({ length: sl.tracks }, (_, i) => leafFront(sl, m, sl.tracks - 1 - i));
  const at = (y: number, dy: number, z0: number, z1: number) => ({ y0: y, y1: y + dy, z0, z1 });
  const [z0, z1] = [o.z0, o.z0 + o.height];
  const back = p.depth;
  const boards = [
    { y0: m.body, y1: back, z0: p.plinth, z1: p.plinth + t.carcass },
    { y0: m.topFace, y1: back, z0: p.height - t.carcass, z1: p.height },
    ...(slidingMount(sl) === 'front' && p.plinth > 0 ? [at(m.plinthFace, t.carcass, 0, p.plinth)] : []),
  ];
  const fills =
    sl.fill === 'board'
      ? []
      : lanes.map((y) => at(y + (m.leaf - 4) / 2, 4, z0 + FRAME_FACE - 10, z1 - FRAME_FACE + 10));
  const rails = railProfiles(p, t.carcass, sl, m);
  return { m, body: m.body, boards, leaves: lanes.map((y) => at(y, m.leaf, z0, z1)), fills, rails };
}
