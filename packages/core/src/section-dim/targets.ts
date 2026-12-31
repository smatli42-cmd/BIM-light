// Úrovně, na které jde délková kóta v řezu: jen ty, které příkaz sectionDim.create přijme. Výšková kóta se chytá
// navíc čáry terénu, značek RT / UT a hranic vrstev skladby; ty délková kóta uložit neumí.
import type { Id } from '../ids/index.ts';
import { levelTargets, type LevelTarget } from '../level-dim/index.ts';
import type { Model } from '../model/types.ts';

const LEVEL_DIM_ONLY: ReadonlySet<string> = new Set(['ground', 'terrainMark', 'layer']);

export const sectionDimLevels = (model: Model, sectionId: Id): LevelTarget[] =>
  levelTargets(model, sectionId).filter((t) => !LEVEL_DIM_ONLY.has(t.ref.kind));
