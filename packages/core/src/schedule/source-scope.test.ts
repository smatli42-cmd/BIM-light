import { expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, SAMPLES } from '../samples/index.ts';
import { computeSchedule } from './compute.ts';
import { hasOpeningLimit, hasStoreyFilter } from './source-scope.ts';
import { SCHEDULE_SOURCES } from './types.ts';

it('základ 8 / zkušební stavby 7-5: okno výkazu nabízí podlaží a odečet otvorů jen tam, kde tabulku změní', () => {
  const m = buildSample(
    SAMPLES.find((s) => s.key === 'dum')!,
    sequentialIds(),
  );
  const e = new Editor(m, { registry: createCoreRegistry(), newId: sequentialIds(4) });
  const empty = e.execute('storey.create', { name: 'Prázdné', elevation: 90000, height: 3000 });
  const storeyId = empty.ok ? empty.created[0] : '';
  const table = (id: string) => JSON.stringify(computeSchedule(e.model, e.model.schedules[id]!));
  for (const source of SCHEDULE_SOURCES) {
    const made = e.execute('schedule.create', { name: source, source });
    const scheduleId = made.ok ? made.created[0]! : '';
    e.execute('schedule.update', { scheduleId, minOpeningArea: 0 });
    const before = table(scheduleId);
    e.execute('schedule.update', { scheduleId, minOpeningArea: 50 });
    if (!hasOpeningLimit(source)) expect(table(scheduleId), `${source}: otvory`).toBe(before);
    if (source === 'walls' || source === 'coverings') expect(table(scheduleId)).not.toBe(before);
    e.execute('schedule.update', { scheduleId, minOpeningArea: 0, filter: { storeyIds: [storeyId] } });
    if (!hasStoreyFilter(source)) expect(table(scheduleId), `${source}: podlaží`).toBe(before);
    if (source === 'walls' || source === 'electro-legend') expect(table(scheduleId)).not.toBe(before);
  }
});
