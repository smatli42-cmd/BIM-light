// Počty prvků ve vrstvách stromu (navrh-hladiny-kategorie 4.5: počet u podkategorií, prázdné šedě). Půdorys
// počítá prvky svého podlaží (a značky řezů, které podlaží protínají), jiné pohledy celý projekt. Počet patří
// nejužší vrstvě prvku i všem jejím rodičům.
import { roomFinishCount } from '../covering/usage.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { allItems, itemStorey } from '../rules/items.ts';
import { sectionOnStorey } from '../section/mark.ts';
import type { Section } from '../section/types.ts';
import { layerForSubject, layerPath } from '../style/layer-tree.ts';
import { FINISH_LAYER_ID } from '../style/presets/finish-layer.ts';
import { itemSubject } from './item-layer.ts';

const cache = new WeakMap<Model, Map<string, ReadonlyMap<Id, number>>>();

/** Úpravy povrchů nejsou prvky: počítají se úpravy přiřazené místnostem. */
const finishCount = (model: Model, storeyId: Id | null): number =>
  Object.values(model.rooms)
    .filter((r) => !storeyId || r.storeyId === storeyId)
    .reduce((n, r) => n + roomFinishCount(r.coverings), 0);

/** Počet prvků v každé vrstvě stromu; `storeyId` = jen prvky podlaží (půdorys), null = celý projekt. */
export function layerCounts(model: Model, storeyId: Id | null): ReadonlyMap<Id, number> {
  let byStorey = cache.get(model);
  if (!byStorey) cache.set(model, (byStorey = new Map()));
  const hit = byStorey.get(storeyId ?? '');
  if (hit) return hit;
  const out = new Map<Id, number>();
  for (const it of allItems(model)) {
    if (storeyId) {
      const here =
        it.kind === 'section'
          ? sectionOnStorey(model, it.record as Section, storeyId)
          : itemStorey(model, it) === storeyId;
      if (!here) continue;
    }
    const layer = layerForSubject(model.display, itemSubject(model, it));
    if (!layer) continue;
    for (const l of layerPath(model.display, layer.id)) out.set(l.id, (out.get(l.id) ?? 0) + 1);
  }
  const finishes = finishCount(model, storeyId);
  if (finishes) out.set(FINISH_LAYER_ID, finishes);
  byStorey.set(storeyId ?? '', out);
  return out;
}
