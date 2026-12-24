// Kontrola modelu: ručně zadaný rostlý terén kóty u nároží, který se od terénu projektu liší o víc než 50 mm
// (navrh-teren 3.9). Oprava jedním příkazem = brát výšku z terénu.
import type { Id } from '../ids/index.ts';
import { planLevelPoint } from '../level-dim/plan.ts';
import { terrainUnder } from '../level-dim/rt-source.ts';
import { elevationText } from '../level-dim/value.ts';
import type { Model } from '../model/types.ts';
import type { CheckIssue } from './walls.ts';

/** Přípustný rozdíl ruční výšky RT a terénu (mm). */
export const RT_TOLERANCE = 50;

export function checkTerrainRt(m: Model, storeyId?: Id): CheckIssue[] {
  if (!m.site?.terrain) return [];
  return Object.values(m.planLevelDims).flatMap((d) => {
    if (d.marker !== 'circle' || typeof d.rt !== 'number' || (storeyId && d.storeyId !== storeyId)) return [];
    const z = terrainUnder(m, d);
    if (z === null || Math.abs(z - d.rt) <= RT_TOLERANCE) return [];
    const message = `Ručně zadaný RT ${elevationText(d.rt)} se liší od terénu (${elevationText(z)})`;
    const fix = {
      label: 'Vzít z terénu',
      command: 'planLevelDim.update',
      params: { levelDimId: d.id, rtSource: 'terrain' },
    };
    const issue = { kind: 'terrainRt' as const, wallIds: [], levelDimIds: [d.id], message };
    return [{ ...issue, at: planLevelPoint(m, d), ...(d.locked ? {} : { fix }) }];
  });
}
