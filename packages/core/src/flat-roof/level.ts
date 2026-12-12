// Výška desky se spádem v místě výškové kóty (plocha-strecha P1, akceptační list 6): v půdorysu v kótovaném
// bodě, v řezu v bodě přímky řezu pod kótou. Deska bez spádu vrací null (platí vodorovné výšky slabLevels).
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { sectionFrame } from '../section/frame.ts';
import type { Section } from '../section/types.ts';
import type { Slab } from '../slab/types.ts';
import { pointAt } from './section.ts';
import { layerBoundsAt, slabDrainSurface } from './slab.ts';

/** Místo kóty: bod v půdorysu, nebo místo u na výkrese řezu. */
export type LevelPlace = { readonly point: Vec2 } | { readonly s: Section; readonly u: number };

function placePoint(at: LevelPlace): Vec2 {
  if ('point' in at) return at.point;
  return pointAt(sectionFrame({ points: at.s.points, direction: at.s.direction, depth: null }), at.u);
}

/** Hranice vrstev desky se spádem v místě kóty, shora (0 = horní líc); null = deska spád nemá. */
export function slopedBoundsFromTop(model: Model, slab: Slab, at: LevelPlace | undefined): number[] | null {
  const surface = at ? slabDrainSurface(model, slab) : null;
  if (!surface || !at) return null;
  return layerBoundsAt(model, slab, placePoint(at), surface).reverse();
}
