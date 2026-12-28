// Anotace navázané na dílce skříně po příkazu (STAV-interier 1, Rozhodl Code 1): kóta k hraně dílce jde se
// skříní sama (počítá se z modelu); když skříň nebo dílec zmizí (smazaná skříň, ubraná police), kóta se smaže
// – jako kóta na hranu smazaného schodiště (stair/follow-annotations.ts).
import type { LevelRef } from '../level-dim/types.ts';
import { pruneOutlineDimensions } from '../dimension/outline-ref.ts';
import { boardPointZ, hasDimPart } from './board-points.ts';
import type { Model } from '../model/types.ts';
import type { SectionDimRef } from '../section-dim/types.ts';

/** Kóta k okraji celého kusu nábytku, který příkaz smazal. */
function pieceGone(b: Model, m: Model, r: LevelRef | SectionDimRef): boolean {
  if (r.kind !== 'edge' && r.kind !== 'side') return false;
  return (['cabinets', 'items', 'worktops'] as const).some(
    (k) => !!b[k]?.[r.elementId] && !m[k]?.[r.elementId],
  );
}

function lost(b: Model, m: Model, r: LevelRef | SectionDimRef): boolean {
  if (pieceGone(b, m, r)) return true;
  const [cabinetId, boardId] =
    r.kind === 'board'
      ? [r.cabinetId, r.boardId]
      : r.kind === 'side' && r.boardId
        ? [r.elementId, r.boardId]
        : [];
  if (!cabinetId) return false;
  const c = m.cabinets[cabinetId];
  if (!c || !boardId || !hasDimPart(m, c, boardId)) return true;
  const vertex = (r.kind === 'board' && r.edge === 'point') || (r.kind === 'side' && r.side === 'point');
  return vertex && boardPointZ(m, cabinetId, boardId, (r as { vertex?: number }).vertex ?? 0) === null;
}

const keep = <T extends { readonly id: string }>(rec: Readonly<Record<string, T>>, bad: (x: T) => boolean) =>
  Object.values(rec).some(bad) ? Object.fromEntries(Object.entries(rec).filter(([, x]) => !bad(x))) : rec;

/** Smaže kóty, jejichž skříň nebo dílec už neexistuje (jen když se skříně změnily). */
export function followCabinetAnnotations(before: Model, m: Model): Model {
  if (before.cabinets === m.cabinets && before.items === m.items && before.worktops === m.worktops) return m;
  const levelDims = keep(m.levelDims, (d) => lost(before, m, d.ref));
  const planLevelDims = keep(m.planLevelDims, (d) => lost(before, m, d.ref));
  const sectionDims = keep(m.sectionDims, (d) => lost(before, m, d.a) || lost(before, m, d.b));
  const next =
    levelDims === m.levelDims && planLevelDims === m.planLevelDims && sectionDims === m.sectionDims
      ? m
      : { ...m, levelDims, planLevelDims, sectionDims };
  // Kóty v půdorysu k dílci nebo předmětu, který zmizel (stejně jako kóty na hranu smazané desky).
  return pruneOutlineDimensions(next, (r) => r.outline !== 'cabinet' && r.outline !== 'item');
}
