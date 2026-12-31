// Model pro výběr a přichytávání v řezu (fronta 32-2): kóta, popiska ani jiný pohled plochy prvků v řezu nemění,
// takže po takovém příkazu platí plochy a hrany předchozího modelu. Co se nečte, hlídá shapes-memo.test.ts.
import { modelMemo } from '../memo/model-memo.ts';
import { DRAWN_PARTS, sameParts } from '../memo/model-parts.ts';
import { countWork, type WorkKind } from '../memo/work-counts.ts';
import type { Model } from '../model/types.ts';
import type { Section } from './types.ts';

/** Model se stejnými prvky, typy a nastavením kresby – liší se nejvýš kótami, popisky, kresbou a pohledy. */
export const drawnModel = sameParts(DRAWN_PARTS);

/** Naposledy počítané řezy bez skrytých čar (id → pár posledních podob: model, náhled nástroje, jiný projekt). */
const bare = new Map<string, readonly Section[]>();
const BARE_LIMIT = 100;
const BARE_SHAPES = 4;

const sameFields = (a: Section, b: Section): boolean => {
  const [x, y] = [a, b] as unknown as [Record<string, unknown>, Record<string, unknown>];
  const keys = Object.keys(x);
  return keys.length === Object.keys(y).length && keys.every((k) => x[k] === y[k]);
};

/** Řez bez skrytých čar (vynechávají se až z hotové kresby): po skrytí čáry platí výpočty předchozího řezu. */
function withoutLines(s: Section): Section {
  const { hiddenLines, ...rest } = s;
  const known = bare.get(s.id) ?? [];
  const hit = known.find((x) => sameFields(x, rest));
  if (hit) return hit;
  const next = hiddenLines ? rest : s;
  bare.delete(s.id);
  bare.set(s.id, [next, ...known].slice(0, BARE_SHAPES));
  if (bare.size > BARE_LIMIT) bare.delete(bare.keys().next().value as string);
  return next;
}

/** Mezipaměť výpočtu podle prvků modelu a řezu (objekt řezu nese jeho čáru, hloubku i vzhled). */
export function sectionMemo<T>(
  build: (m: Model, s: Section) => T,
  work: WorkKind = 'sectionShapes',
): (m: Model, s: Section) => T {
  const known = modelMemo(
    () => '',
    () => new WeakMap<Section, { readonly value: T }>(),
  );
  return (input, full) => {
    const s = withoutLines(full);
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
