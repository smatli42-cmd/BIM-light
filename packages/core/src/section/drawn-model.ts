// Model pro výběr a přichytávání v řezu (fronta 32-2): kóta, popiska ani jiný pohled plochy prvků v řezu nemění,
// takže po takovém příkazu platí plochy a hrany předchozího modelu. Co se nečte, hlídá shapes-memo.test.ts.
import { modelMemo } from '../memo/model-memo.ts';
import { DRAWN_PARTS, sameParts } from '../memo/model-parts.ts';
import { countWork, type WorkKind } from '../memo/work-counts.ts';
import type { Model } from '../model/types.ts';
import type { Section } from './types.ts';

/** Model se stejnými prvky, typy a nastavením kresby – liší se nejvýš kótami, popisky, kresbou a pohledy. */
export const drawnModel = sameParts(DRAWN_PARTS);

/** Mezipaměť výpočtu podle prvků modelu a řezu (objekt řezu nese jeho čáru, hloubku i vzhled). */
export function sectionMemo<T>(
  build: (m: Model, s: Section) => T,
  work: WorkKind = 'sectionShapes',
): (m: Model, s: Section) => T {
  const known = modelMemo(
    () => '',
    () => new WeakMap<Section, { readonly value: T }>(),
  );
  return (input, s) => {
    const model = drawnModel(input);
    const ofModel = known(model);
    let hit = ofModel.get(s);
    if (!hit) {
      countWork(work);
      ofModel.set(s, (hit = { value: build(model, s) }));
    }
    return hit.value;
  };
}
