// Data pro výkaz nábytku (navrh-p2b-sablony 9, PS8; jako Furniture Schedule v Revitu): na řádek kus se
// šablonou, typem, označením, obalem š × h × v, hodnotami všech měr (kus přebíjí typ) a materiály rolí podle
// názvu. Sloupce měr se skládají ze šablon kusů. Tabulka výkazu přijde s P3 – zatím jen dotaz pro AI.
import { S } from '../commands/schema.ts';
import { furnitureMarks } from '../furniture/marks.ts';
import { itemShape } from '../item/frame.ts';
import { templateFor } from '../item/template-for.ts';
import type { Model } from '../model/types.ts';
import { defineQuery } from './types.ts';

export interface ScheduleColumn {
  readonly key: string;
  readonly label: string;
  readonly unit?: string;
}

function columnsOf(m: Model, typeIds: ReadonlySet<string>): ScheduleColumn[] {
  const out = new Map<string, ScheduleColumn>();
  for (const t of Object.values(m.itemTypes).filter((x) => typeIds.has(x.id)))
    for (const p of templateFor(m, t.source).params)
      if (!out.has(p.key)) out.set(p.key, { key: p.key, label: p.label, ...(p.unit && { unit: p.unit }) });
  return [...out.values()];
}

export const itemSchedule = defineQuery<{ storeyId?: string }, unknown>({
  name: 'item.schedule',
  label: 'Výkaz předmětů (data)',
  description:
    'Data pro výkaz nábytku: rows = kus (itemId, storeyId, template = název šablony, type = název typu, ' +
    'mark = označení, size = obal width × depth × height v mm, values = hodnoty měr (kus přebíjí typ), ' +
    'materials = role → název materiálu); columns = míry ze šablon kusů (key, label, unit). Nic nemění.',
  group: 'Nábytek',
  params: S.object({ storeyId: S.id }, []),
  run: (m: Model, p) => {
    const marks = furnitureMarks(m);
    const items = Object.values(m.items).filter((it) => !p.storeyId || it.storeyId === p.storeyId);
    const rows = items.flatMap((it) => {
      const t = m.itemTypes[it.typeId];
      if (!t) return [];
      const s = itemShape(m, it);
      return [
        {
          itemId: it.id,
          storeyId: it.storeyId,
          template: templateFor(m, t.source).name,
          type: t.name,
          mark: marks.get(it.id) ?? t.mark ?? null,
          size: s ? { width: s.width, depth: s.depth, height: s.height } : null,
          values: { ...t.params, ...it.params },
          materials: Object.fromEntries(
            Object.entries(t.materials).map(([r, id]) => [r, id ? (m.materials[id]?.name ?? null) : null]),
          ),
        },
      ];
    });
    return { columns: columnsOf(m, new Set(items.map((i) => i.typeId))), rows };
  },
});
