// Nástroj Kóta: osa okna a dveří, hranice vrstev ve stěně a rám střešního okna – která z nich je pod kurzorem a jak
// se jmenuje v nápovědě dole, aby bylo předem poznat, co klik vezme.
import {
  dimensionPair,
  isOutlineRef,
  pickInnerRefs,
  type DimRef,
  type InnerHit,
  type Vec2,
} from '@bim-light/core';
import { FACE_PX, type Session } from '../../session/session.ts';

/** Nejbližší osa otvoru nebo hranice vrstev, kterou jde s už vybraným lícem `prev` kótovat. */
export function innerHit(s: Session, p: Vec2, prev: DimRef | null): InnerHit | null {
  const hits = pickInnerRefs(s.model, s.view, p, s.viewport.px(FACE_PX));
  return hits.find((h) => !prev || dimensionPair(s.model, prev, h.ref, p)) ?? null;
}

/** Jméno místa, které není vidět jako obrys; ostatní místa jméno nemají. */
export function innerName(r: DimRef): string | null {
  if (isOutlineRef(r)) {
    if (r.outline !== 'roofWindow') return null;
    return (r.edge ?? 0) > 3 ? 'osu střešního okna' : 'rám střešního okna';
  }
  if (r.face === 'layer') return 'hranici vrstev stěny';
  return r.openingId && r.face === 'axis' ? 'osu otvoru' : null;
}
