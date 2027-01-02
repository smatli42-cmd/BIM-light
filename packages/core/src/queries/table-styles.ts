// Dotazy na vzhled výkazů: styly tabulek s tím, kdo je má, a výsledný vzhled jednoho výkazu.
import { S } from '../commands/schema.ts';
import { fail } from '../commands/types.ts';
import { tablePlaces } from '../sheet/schedule-preview.ts';
import {
  isOwnStyle,
  scheduleBaseStyle,
  schedulesWithStyle,
  scheduleStyle,
  tableStyles,
} from '../table-style/resolve.ts';
import { defineQuery } from './types.ts';

export const tableStyleList = defineQuery<Record<string, never>, unknown>({
  name: 'tableStyle.list',
  label: 'Styly tabulek',
  description:
    'Styly tabulek výkazů: id, název, own = vlastní (jde přejmenovat a smazat), changed = styl z programu změněný ' +
    'v projektu, schedules = výkazy, které ho mají, a celý vzhled (parts, lines, heights, columns…).',
  group: 'Výkazy',
  params: S.object({}, []),
  run: (m) =>
    tableStyles(m).map((s) => ({
      ...s,
      own: isOwnStyle(s.id),
      changed: !isOwnStyle(s.id) && !!m.tableStyles[s.id],
      schedules: schedulesWithStyle(m, s.id).map((d) => ({ id: d.id, name: d.name })),
    })),
});

export const scheduleLookQuery = defineQuery<{ scheduleId: string }, unknown>({
  name: 'schedule.look',
  label: 'Vzhled výkazu',
  description:
    'Vzhled výkazu, jak se kreslí: styl, odchylka od něj (over; chybí = žádná), výsledné hodnoty look a rozměry ' +
    'tabulky na papíře v mm (sloupce x0–x1, word = nejmenší šířka, při které se slova nedělí, řádky, width, height; ' +
    'karty a legendy bez tabulky je nemají).',
  group: 'Výkazy',
  params: S.object({ scheduleId: S.id }, ['scheduleId']),
  run(m, p) {
    const def = m.schedules[p.scheduleId] ?? fail('not-found', `Výkaz ${p.scheduleId} neexistuje.`);
    const base = scheduleBaseStyle(m, def);
    const { id: _id, name: _name, ...look } = scheduleStyle(m, def);
    return {
      styleId: base.id,
      styleName: base.name,
      ...(def.look?.over && { over: def.look.over }),
      look,
      table: tablePlaces(m, def.id),
    };
  },
});
