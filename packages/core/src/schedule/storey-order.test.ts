import { expect, it } from 'vitest';
import { fixture } from '../testing/fixture.ts';
import { computeSchedule } from './compute.ts';

it('zkušební stavby 10-5: výkaz řadí podlaží podle výšky – suterén první, střecha poslední', () => {
  const f = fixture();
  const [attic = ''] = f.run('storey.insert', { storeyId: f.storeyId, where: 'above', name: 'Atika' });
  const [cellar = ''] = f.run('storey.insert', { storeyId: f.storeyId, where: 'below' });
  for (const storeyId of [attic, f.storeyId, cellar]) {
    f.run('wall.rectangle', {
      storeyId,
      typeId: f.type('Zdivo 300'),
      a: { x: 0, y: 0 },
      b: { x: 4000, y: 3000 },
    });
    f.run('room.create', { storeyId, point: { x: 2000, y: 1500 } });
  }
  const def = Object.values(f.model.schedules).find((s) => s.source === 'rooms')!;
  const heads = computeSchedule(f.model, def).rows.filter((r) => r.kind === 'group');
  expect(heads.map((r) => r.label)).toEqual(['1.PP', '1.NP', 'Atika']);
});
