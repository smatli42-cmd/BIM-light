// Kategorie značek (návrh Značky 2D, kap. 7 a 12): seznam ve formátu od Z1 (uživatel 2026-12-20).
// Kategorie dělí menu 2D značek uvnitř oddílu Modelové / Výkresové; smazat jde jen prázdnou.
import type { BlockUnits } from '../../block/types.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { omitIds } from '../../model/update.ts';
import type { SymbolCategory } from '../../symbol/types.ts';
import { UNITS } from '../block/shared.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';

const NAME = { type: 'string', description: 'název kategorie' } as const;
const ORDER = S.number('pořadí v oddílu (1 = nahoře)');

export const symbolCategoryOf = (m: Model, id: Id): SymbolCategory =>
  m.symbolCategories?.[id] ?? fail('not-found', `Kategorie značek ${id} neexistuje`);

const put = (m: Model, c: SymbolCategory): Model => ({
  ...m,
  symbolCategories: { ...m.symbolCategories, [c.id]: c },
});

const named = (n: string | undefined): string => n?.trim() || fail('invalid-params', 'Chybí název kategorie');

export const symbolCategoryCreate = defineCommand<{ name: string; kind: BlockUnits; order?: number }>({
  name: 'symbolCategory.create',
  label: 'Nová kategorie značek',
  description:
    'Založí kategorii značek 2D: name, kind (model = modelové, paper = výkresové), order. Vrátí id kategorie.',
  group: 'Anotace',
  params: S.object({ name: NAME, kind: UNITS, order: ORDER }, ['name', 'kind']),
  run(model, p, ctx) {
    const same = Object.values(model.symbolCategories ?? {}).filter((c) => c.kind === p.kind);
    const c: SymbolCategory = {
      id: ctx.newId(),
      name: named(p.name),
      kind: p.kind,
      order: p.order ?? Math.max(0, ...same.map((x) => x.order)) + 1,
    };
    return { model: put(model, c), created: [c.id] };
  },
});

export const symbolCategoryUpdate = defineCommand<{ categoryId: Id; name?: string; order?: number }>({
  name: 'symbolCategory.update',
  label: 'Upravit kategorii značek',
  description: 'Přejmenuje kategorii značek nebo změní její pořadí. Oddíl (kind) se nemění.',
  group: 'Anotace',
  params: S.object({ categoryId: S.id, name: NAME, order: ORDER }, ['categoryId']),
  run(model, p) {
    const c = symbolCategoryOf(model, p.categoryId);
    return {
      model: put(model, {
        ...c,
        ...(p.name !== undefined && { name: named(p.name) }),
        ...(p.order !== undefined && { order: p.order }),
      }),
    };
  },
});

export const symbolCategoryDelete = defineCommand<{ categoryId: Id }>({
  name: 'symbolCategory.delete',
  label: 'Smazat kategorii značek',
  description: 'Smaže prázdnou kategorii značek (žádný blok v ní není).',
  group: 'Anotace',
  params: S.object({ categoryId: S.id }, ['categoryId']),
  run(model, p) {
    const c = symbolCategoryOf(model, p.categoryId);
    const used = Object.values(model.blocks).filter((b) => b.category === c.id).length;
    if (used) fail('invalid', `Kategorie „${c.name}“ obsahuje ${used} značek – nejdřív je přesuň`);
    return { model: { ...model, symbolCategories: omitIds(model.symbolCategories, [c.id]) } };
  },
});
