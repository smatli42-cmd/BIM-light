// Půdorysný obrys prvku pro rozmístění (standard ručního kreslení 2.8): body, mezi kterými se měří mezera. Text
// a výkresová značka je vložný bod (velikost na výkrese závisí na měřítku pohledu), otvor jeho úsek na stěně.
import { beamOutline } from '../beam/pick.ts';
import { findBeam } from '../beam/queries.ts';
import { beamLine } from '../element-dims/beam.ts';
import { draftOutline, isDimmedDraft, symbolOutline } from '../element-dims/draft.ts';
import { stairPiece } from '../element-dims/stair.ts';
import { dimPiece } from '../furniture-dims/piece.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { selectionGrips } from '../transform/registry.ts';
import type { SelectionKey } from '../transform/types.ts';
import { findWall } from '../wall/queries.ts';
import { wallFootprint } from '../wall-roof/footprint.ts';

/** Anotace a místnosti jdou s prvky, ke kterým patří – samy se nerozmisťují. */
const SKIPPED: readonly SelectionKey[] = ['dimensionIds', 'planLevelDimIds', 'sectionIds', 'roomIds'];

function areaOutline(m: Model, id: Id): readonly Vec2[] | null {
  const w = findWall(m, id);
  if (w) return wallFootprint(m, w);
  const e = m.elements[id];
  if (e?.category === 'slab' || e?.category === 'roof') return e.outline;
  const b = findBeam(m, id);
  if (b) return beamOutline(m, b);
  if (m.stairs?.[id]) return stairPiece(m, m.stairs[id])?.parts.flatMap((p) => p.outline) ?? null;
  const furniture = dimPiece(m, id);
  if (furniture) return furniture.parts.flatMap((p) => p.outline);
  return m.slabOpenings[id]?.outline ?? null;
}

/** Obrys prvku v půdorysu; null = prvek se nerozmisťuje (kóta, místnost, kresba v řezu, vázaná popiska). */
export function planOutline(m: Model, key: SelectionKey, id: Id): readonly Vec2[] | null {
  if (SKIPPED.includes(key)) return null;
  if (key === 'draftIds') {
    const d = m.drafts[id];
    return isDimmedDraft(d) ? draftOutline(d.shape) : null;
  }
  if (key === 'symbolIds') {
    const s = m.symbols[id];
    return s?.owner.kind === 'storey' ? symbolOutline(m, s) : null;
  }
  const area = areaOutline(m, id);
  if (area?.length) return area;
  const pts = selectionGrips(m, { [key]: [id] }).map((g) => ({ x: g.point.x, y: g.point.y }));
  return pts.length ? pts : null;
}

/** Směr dlouhého prvku (stěna, trám, čára) v radiánech; null = prvek směr neurčuje. */
export function lineDirection(m: Model, id: Id): number | null {
  const path = findWall(m, id)?.path;
  if (path?.kind === 'line') return Math.atan2(path.end.y - path.start.y, path.end.x - path.start.x);
  const b = findBeam(m, id);
  const l = b && beamLine(m, b);
  if (l && !l.post) return Math.atan2(l.u.y, l.u.x);
  const s = m.drafts?.[id]?.shape;
  return s?.kind === 'line' ? Math.atan2(s.b.y - s.a.y, s.b.x - s.a.x) : null;
}
