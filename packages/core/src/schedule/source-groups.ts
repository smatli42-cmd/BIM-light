// Zdroj výkazu „skupiny“ (skupiny-rozbor 17, Revit výkaz modelových skupin): jeden řádek = jeden typ skupiny
// (název, počet instancí, prvků v instanci, prvků celkem bez vyloučených, podlaží). Prvky skupin se počítají
// jednotlivě ve výkazech svých druhů (sloupec „Skupina“).
import { excludedIds } from '../group/excluded.ts';
import { instancesOf, leafMembers, topGroupOf } from '../group/members.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { num, text, type ScheduleSourceDef } from './fields.ts';

/** Název (nejvyšší) skupiny prvku pro sloupec „Skupina“, '' = mimo skupinu. */
export function groupNameOf(m: Model, id: Id): string {
  const top = topGroupOf(m, id);
  const g = top ? m.groups[top] : undefined;
  return (g && m.groupTypes[g.typeId]?.name) ?? '';
}

export const GROUPS_SOURCE: ScheduleSourceDef = {
  label: 'Skupiny prvků',
  fields: [
    text('name', 'Skupina'),
    num('instances', 'Instancí', 'ks', 0),
    num('members', 'Prvků v instanci', 'ks', 0),
    num('total', 'Prvků celkem', 'ks', 0),
    text('storey', 'Podlaží'),
  ],
  rows: (m, def) =>
    Object.values(m.groupTypes).flatMap((t) => {
      const list = instancesOf(m, t.id).filter(
        (g) => !def.filter.storeyIds.length || def.filter.storeyIds.includes(g.storeyId),
      );
      const first = list[0];
      if (!first) return [];
      // Vyloučené i z vnořené skupiny.
      const out = excludedIds(m);
      const total = list.reduce((n, g) => n + leafMembers(m, g.id).filter((id) => !out.has(id)).length, 0);
      const storeys = [...new Set(list.map((g) => m.storeys[g.storeyId]?.name ?? ''))].join(', ');
      return [
        {
          name: t.name,
          instances: list.length,
          members: leafMembers(m, first.id).length,
          total,
          storey: storeys,
        },
      ];
    }),
};
