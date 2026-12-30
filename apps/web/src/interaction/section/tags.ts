// Popisy skladby v okně řezu – společné pro nástroj a Výběr: popis pod kurzorem a jeho náhled (čára, kolečko,
// řádky) stejnou kresbou, jakou má hotový popis.
import {
  compositionTagLook,
  drawCompositionTag,
  shownTagLook,
  tagLayout,
  tagTextBox,
  type CompositionTag,
  type Id,
  type Primitive,
  type Vec2,
} from '@bim-light/core';
import { segDist } from '../screen.ts';
import type { SectionSpace } from './space.ts';

/** Popis pod kurzorem: kolečko s řádky (obdélník) nebo odkazová čára. */
export function tagAt(sp: SectionSpace, p: Vec2): Id | null {
  const { s, sec } = sp;
  if (!sec) return null;
  const m = s.model;
  const tol = sp.px(4);
  for (const t of Object.values(m.compositionTags)) {
    const look = shownTagLook(m, sec, t);
    const l = look && tagLayout(m, sec, t);
    if (!l) continue;
    const b = tagTextBox(l, t.side, look, sec.scale);
    const inBox = p.x >= b.x0 - tol && p.x <= b.x1 + tol && p.y >= b.y0 - tol && p.y <= b.y1 + tol;
    const onLine = !!look.line && l.path.some((a, i) => i > 0 && segDist(p, l.path[i - 1] as Vec2, a) <= tol);
    if (inBox || onLine) return t.id;
  }
  return null;
}

export function tagPrims(sp: SectionSpace, t: CompositionTag | null): Primitive[] {
  const { s, sec } = sp;
  const l = t && sec ? tagLayout(s.model, sec, t) : null;
  if (!t || !l || !sec) return [];
  return drawCompositionTag(t, l, compositionTagLook(s.model, sec, t), sec.scale);
}
