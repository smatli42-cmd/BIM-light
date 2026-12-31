// Smazání pravidla grafiky (nález z praxe 2026-12-30): pravidlo zmizí z projektu i ze všech míst, kde se používá –
// kombinace přepisů a místní úpravy půdorysů, řezů, 3D pohledů a pohledů místností. Pravidla fází smazat nejdou.
import type { Id } from '../../ids/index.ts';
import { omitIds, setDisplay } from '../../model/update.ts';
import { allLocals, mapLocals } from '../../view/by-style.ts';
import type { GraphicView, ViewLocalOverrides } from '../../view/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';

const uses = (v: GraphicView, id: Id) => allLocals(v).some((l) => l.ruleIds?.includes(id));

function dropFrom(l: ViewLocalOverrides, id: Id): ViewLocalOverrides {
  if (!l.ruleIds?.includes(id)) return l;
  const { ruleIds, ...local } = l;
  const left = ruleIds.filter((r) => r !== id);
  return left.length ? { ...local, ruleIds: left } : local;
}

/** Pohledy bez pravidla `id` (i v úpravách odložených u jiného stylu); pohled, který ho nemá, zůstane týž objekt. */
function dropRule<T extends GraphicView>(rec: Readonly<Record<Id, T>>, id: Id): Readonly<Record<Id, T>> {
  if (!Object.values(rec).some((v) => uses(v, id))) return rec;
  return Object.fromEntries(
    Object.entries(rec).map(([key, v]) => [key, uses(v, id) ? mapLocals(v, (l) => dropFrom(l, id)) : v]),
  );
}

export const ruleDelete = defineCommand<{ ruleId: Id }>({
  name: 'rule.delete',
  label: 'Smazat pravidlo grafiky',
  description:
    'Smaže pravidlo grafiky z projektu; zmizí i z kombinací přepisů a ze všech pohledů, řezů a 3D pohledů, které ho ' +
    'používají. Pravidlo předvolby fáze (filtr rekonstrukce) smazat nejde. Jen vypnout v pohledu: view.setRules.',
  group: 'Zobrazení',
  params: S.object({ ruleId: S.id }, ['ruleId']),
  run(model, { ruleId }) {
    const d = model.display;
    const rule = d.rules[ruleId] ?? fail('not-found', `Pravidlo ${ruleId} neexistuje`);
    const users = Object.values(d.overrideCombinations).filter((c) => c.ruleIds.includes(ruleId));
    const phase = users.find((c) => c.phase);
    if (phase) fail('invalid', `Pravidlo „${rule.name}“ používá filtr rekonstrukce „${phase.name}“`);
    const combos = users.map((c) => [c.id, { ...c, ruleIds: c.ruleIds.filter((r) => r !== ruleId) }]);
    const display = {
      ...d,
      rules: omitIds(d.rules, [ruleId]),
      overrideCombinations: { ...d.overrideCombinations, ...Object.fromEntries(combos) },
    };
    return {
      model: {
        ...setDisplay(model, display),
        views: dropRule(model.views, ruleId),
        sections: dropRule(model.sections, ruleId),
        views3d: dropRule(model.views3d, ruleId),
        roomElevations: dropRule(model.roomElevations, ruleId),
      },
    };
  },
});
