// Návrh kusu, který se teprve umisťuje (náhled pod kurzorem): kus bez zápisu do modelu, se stejnými mírami a tvarem,
// jaké pak založí item.place. Šablona, která v projektu ještě není (díl z knihovny), se přidá jen do kopie modelu.
import { libraryInProject } from '../cabinet/custom-part.ts';
import type { CustomTemplate } from '../item-template/custom-types.ts';
import { PART_LIBRARY } from '../item-template/example-parts.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { typeFunctionFields } from './functions.ts';
import { sourceKey, sourceOf, templateFor } from './template-for.ts';
import { fullParams } from './templates/spec.ts';
import type { Item, ItemParams, ItemType } from './types.ts';

export const DRAFT_ID = '~návrh';

export interface ItemDraft {
  readonly model: Model;
  readonly item: Item;
}

/** Model se vzorem z knihovny dílů; `key` = šablona projektu, vestavěná šablona, nebo klíč vzoru. */
function withLibrary(m: Model, key: string): { model: Model; key: string } {
  const lib = !sourceOf(m, key) && Object.hasOwn(PART_LIBRARY, key) ? PART_LIBRARY[key] : undefined;
  if (!lib) return { model: m, key };
  const have = libraryInProject(m, key);
  if (have) return { model: m, key: have };
  const t = { ...lib.def, id: key, version: 1 } as CustomTemplate;
  return { model: { ...m, itemTemplates: { ...m.itemTemplates, [key]: t } }, key };
}

/** Návrh kusu ze šablony; null = šablona neexistuje. */
export function draftItem(
  m: Model,
  storeyId: Id,
  template: string,
  params: ItemParams = {},
): ItemDraft | null {
  const { model, key } = withLibrary(m, template);
  const source = sourceOf(model, key);
  if (!source) return null;
  const have = Object.values(model.itemTypes).find((t) => sourceKey(t.source) === key);
  const t = templateFor(model, source);
  const type: ItemType = have ?? {
    ...{ id: DRAFT_ID, name: t.name, mark: '', ...typeFunctionFields(t) },
    source,
    params: {},
    materials: {},
  };
  const item: Item = {
    ...{
      id: DRAFT_ID,
      category: 'furniture',
      discipline: 'architecture',
      status: 'new',
      variant: { kind: 'main' },
    },
    ...{ typeId: type.id, storeyId, point: { x: 0, y: 0 }, rotation: 0, mirrored: false, elevation: 0 },
    params: { ...fullParams(t, type.params), ...params },
  };
  return { model: have ? model : { ...model, itemTypes: { ...model.itemTypes, [type.id]: type } }, item };
}
