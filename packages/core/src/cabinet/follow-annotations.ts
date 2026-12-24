// Anotace navázané na dílce skříně po příkazu (STAV-interier 1, Rozhodl Code 1): kóta k hraně dílce jde se
// skříní sama (počítá se z modelu); když skříň nebo dílec zmizí (smazaná skříň, ubraná police), kóta se smaže
// – jako kóta na hranu smazaného schodiště (stair/follow-annotations.ts).
import type { LevelRef } from '../level-dim/types.ts';
import { pruneOutlineDimensions } from '../dimension/outline-ref.ts';
import type { Model } from '../model/types.ts';
import type { SectionDimRef } from '../section-dim/types.ts';

function lost(m: Model, r: LevelRef | SectionDimRef): boolean {
  const [cabinetId, boardId] =
    r.kind === 'board'
      ? [r.cabinetId, r.boardId]
      : r.kind === 'side' && r.boardId
        ? [r.elementId, r.boardId]
        : [];
  if (!cabinetId) return false;
  return !m.cabinets?.[cabinetId]?.boards.some((b) => b.id === boardId);
}

const keep = <T extends { readonly id: string }>(rec: Readonly<Record<string, T>>, bad: (x: T) => boolean) =>
  Object.values(rec).some(bad) ? Object.fromEntries(Object.entries(rec).filter(([, x]) => !bad(x))) : rec;

/** Smaže kóty, jejichž skříň nebo dílec už neexistuje (jen když se skříně změnily). */
export function followCabinetAnnotations(before: Model, m: Model): Model {
  if (before.cabinets === m.cabinets) return m;
  const levelDims = keep(m.levelDims, (d) => lost(m, d.ref));
  const planLevelDims = keep(m.planLevelDims, (d) => lost(m, d.ref));
  const sectionDims = keep(m.sectionDims, (d) => lost(m, d.a) || lost(m, d.b));
  const next =
    levelDims === m.levelDims && planLevelDims === m.planLevelDims && sectionDims === m.sectionDims
      ? m
      : { ...m, levelDims, planLevelDims, sectionDims };
  // Kóty v půdorysu k dílci, který zmizel (stejně jako kóty na hranu smazané desky).
  return pruneOutlineDimensions(next, (r) => r.outline !== 'cabinet');
}
