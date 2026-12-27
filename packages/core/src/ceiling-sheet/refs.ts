// Výšky a polohy, na které míří kóty podhledu v řezu a v detailu kaslíku (P6): podlaha, spodní líc úrovně, strop a
// body kaslíku. Kóta drží odkaz, ne číslo, a po změně podhledu ukáže novou míru.
import { solvedCeiling } from '../ceiling/solve.ts';
import type { LevelRef } from '../level-dim/types.ts';
import type { Model } from '../model/types.ts';
import type { SectionDimRef } from '../section-dim/types.ts';
import { detailShape } from './detail-shape.ts';

type CeilingLevelRef = Extract<LevelRef, { kind: 'ceiling' | 'ceilingDetail' }>;

/** Podlaha a strop vedle id úrovně. */
export const FLOOR = 'floor';
export const STRUCTURE = 'structure';

const shapeIn = (m: Model, sectionId: string) => {
  const d = m.sections[sectionId]?.ceilingDetail;
  return d ? detailShape(m, d) : null;
};

export function ceilingLevelZ(m: Model, ref: CeilingLevelRef): number | null {
  if (ref.kind === 'ceilingDetail') return shapeIn(m, ref.sectionId)?.[ref.at] ?? null;
  const s = solvedCeiling(m, ref.ceilingId);
  if (!s) return null;
  if (ref.level === FLOOR) return s.floor;
  if (ref.level === STRUCTURE) return s.structure;
  return s.levels.find((l) => l.id === ref.level)?.bottom ?? null;
}

/** Bok kaslíku v detailu (mm po výkrese). */
export const detailSideU = (m: Model, sectionId: string, side: 'edge' | 'back'): number | null =>
  shapeIn(m, sectionId)?.[side] ?? null;

/** Míří kóta na podhled nebo detail, který už v modelu není? */
export const lostCeilingRef = (m: Model, r: SectionDimRef): boolean =>
  r.kind === 'side'
    ? (r.side === 'edge' || r.side === 'back') && detailSideU(m, r.elementId, r.side) === null
    : (r.kind === 'ceiling' || r.kind === 'ceilingDetail') && ceilingLevelZ(m, r) === null;
