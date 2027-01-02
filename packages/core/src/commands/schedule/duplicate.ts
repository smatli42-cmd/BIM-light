// Duplikovat výkaz (přání uživatele 2027-01-02, vzor Revit Duplicate View): kopie celé definice pod názvem „<název> (2)“,
// třeba druhá tabulka místností s jiným filtrem na jiný výkres. Na výkres se sama nevloží.
import type { Id } from '../../ids/index.ts';
import { S } from '../schema.ts';
import { copyName } from '../section/duplicate.ts';
import { defineCommand, fail } from '../types.ts';

export const scheduleDuplicate = defineCommand<{ scheduleId: Id; name?: string }>({
  name: 'schedule.duplicate',
  label: 'Duplikovat výkaz',
  description:
    'Kopie výkazu se vším nastavením (sloupce, seskupení, řazení, filtr i podmínky, obrázky, podoba): název ' +
    '„<název> (2)“ (nebo name). Kopie je nezávislá a na žádný výkres se nevloží (sheet.placeSchedule, sheet.place). Jiný ' +
    'filtr jí dá schedule.update. Vrátí id kopie.',
  group: 'Výkazy',
  params: S.object({ scheduleId: S.id, name: { type: 'string', description: 'název kopie' } }, [
    'scheduleId',
  ]),
  examples: [{ scheduleId: 'schedule-rooms', name: 'Tabulka místností – podkroví' }],
  run(model, p, ctx) {
    const src = model.schedules[p.scheduleId] ?? fail('not-found', `Výkaz ${p.scheduleId} neexistuje`);
    const taken = Object.values(model.schedules).map((d) => d.name);
    const copy = { ...src, id: ctx.newId(), name: p.name?.trim() || copyName(taken, src.name) };
    return { model: { ...model, schedules: { ...model.schedules, [copy.id]: copy } }, created: [copy.id] };
  },
});
