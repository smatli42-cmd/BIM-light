// Dotaz pro AI (nález z praxe 2027-01-01): kombinace grafických přepisů se svými pravidly a kdo je používá, aby šla
// složit nová (overrideCombination.create) bez kopírování celého stylu.
import { S } from '../commands/schema.ts';
import type { Model } from '../model/types.ts';
import { defineQuery } from './types.ts';

const viewsOf = (m: Model) =>
  [m.views, m.sections, m.views3d, m.roomElevations].flatMap((r) => Object.values(r));

export const overrideCombinationList = defineQuery<Record<string, never>, unknown>({
  name: 'overrideCombination.list',
  label: 'Kombinace přepisů',
  description:
    'Kombinace grafických přepisů: id, name, ruleIds v pořadí (první má přednost), usedBy = styly a názvy pohledů, ' +
    'které ji používají; rules = všechna pravidla projektu (podmínky, efekt). Filtry rekonstrukce (fáze) tu nejsou. ' +
    'Založit: overrideCombination.create, změnit: overrideCombination.update, použít: view.setOverrideCombination.',
  group: 'Zobrazení',
  params: S.object({}, []),
  run(m) {
    const d = m.display;
    return {
      combinations: Object.values(d.overrideCombinations)
        .filter((c) => !c.phase)
        .map((c) => ({
          id: c.id,
          name: c.name,
          ruleIds: c.ruleIds,
          usedBy: {
            styles: Object.values(d.styles)
              .filter((s) => s.overrideCombinationId === c.id)
              .map((s) => s.name),
            views: viewsOf(m)
              .filter((v) => v.local.overrideCombinationId === c.id)
              .map((v) => v.name),
          },
        })),
      rules: Object.values(d.rules),
    };
  },
});
