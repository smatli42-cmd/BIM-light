// Stěny, které nejde nakreslit (revize 34-1, 10-3): napojení a ořezy se počítají ze všech stěn podlaží
// najednou, takže jediná stěna bez typu shodí výpočet všech. Proto se vadné stěny najdou předem levnou
// zkouškou a kresba počítá z modelu bez nich (a bez jejich napojení) – stejně jako u stěn skrytých filtrem.
import type { Path } from '../geometry/index.ts';
import { modelMemo } from '../memo/model-memo.ts';
import type { Model } from '../model/types.ts';
import { resolveHeight } from '../model/height.ts';
import { removeElements, removeRelations } from '../model/update.ts';
import { allConnections, allWalls, wallSection } from '../wall/queries.ts';
import type { Wall } from '../wall/types.ts';
import { SkipLog } from './skip-log.ts';

const finite = (p: Path): boolean =>
  [p.start.x, p.start.y, p.end.x, p.end.y, p.kind === 'arc' ? p.bulge : 0].every(Number.isFinite);

/** Proč stěnu nejde nakreslit (chybí typ nebo pás typu, podlaží vazby výšky, souřadnice nejsou čísla); null = jde. */
export function wallDrawProblem(model: Model, wall: Wall): string | null {
  try {
    if (!finite(wall.path)) return `Stěna ${wall.id}: souřadnice nejsou čísla`;
    wallSection(model, wall);
    resolveHeight(model, wall.height);
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
}

/** Model bez stěn, které nejde nakreslit; vadné stěny zapíše. Zdravý model vrací beze změny (týž objekt). */
export function drawableModel(model: Model, log: SkipLog): Model {
  const bad = new Set<string>();
  for (const w of allWalls(model)) {
    const why = wallDrawProblem(model, w);
    if (why === null) continue;
    bad.add(w.id);
    log.add('wall', w.id, why);
  }
  if (!bad.size) return model;
  const gone = allConnections(model).filter((r) => bad.has(r.relating.wallId) || bad.has(r.related.wallId));
  return removeRelations(
    removeElements(model, bad),
    gone.map((r) => r.id),
  );
}

/**
 * Model bez stěn, které nejde spočítat – pro výpočty mimo kresbu (geometrie stěn, volby napojení, úchyty;
 * revize 67-1), výkazy a výběr (K6-1). Otvory vadných stěn v něm nejsou – nemají kde stát. Počítá se jednou pro model; zdravý model = týž objekt.
 */
export const usableModel = modelMemo(
  () => '',
  (model): Model => {
    const m = drawableModel(model, new SkipLog());
    if (m === model) return model;
    const openings = Object.entries(m.openings).filter(([, o]) => m.elements[o.hostId]);
    return { ...m, openings: Object.fromEntries(openings) };
  },
);
