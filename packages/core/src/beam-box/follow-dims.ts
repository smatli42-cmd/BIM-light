// Kóty v řezu a výškové kóty v půdorysu ke kaslíku, který příkaz smazal, zaniknou s ním (jako kóty k hranám smazaného prvku).
import type { LevelRef } from '../level-dim/types.ts';
import type { Model } from '../model/types.ts';
import type { SectionDimRef } from '../section-dim/types.ts';

const without = <T>(rec: Readonly<Record<string, T>>, lost: (x: T) => boolean) =>
  Object.values(rec).some(lost) ? Object.fromEntries(Object.entries(rec).filter(([, x]) => !lost(x))) : rec;

export function followBoxDims(before: Model, m: Model): Model {
  if (before.beamBoxes === m.beamBoxes) return m;
  const gone = new Set(Object.keys(before.beamBoxes).filter((id) => !m.beamBoxes[id]));
  if (!gone.size) return m;
  const lost = (r: LevelRef | SectionDimRef) => 'elementId' in r && gone.has(r.elementId);
  const levelDims = without(m.levelDims, (d) => lost(d.ref));
  const sectionDims = without(m.sectionDims, (d) => lost(d.a) || lost(d.b));
  const planLevelDims = without(m.planLevelDims, (d) => lost(d.ref));
  const same =
    levelDims === m.levelDims && sectionDims === m.sectionDims && planLevelDims === m.planLevelDims;
  return same ? m : { ...m, levelDims, sectionDims, planLevelDims };
}
