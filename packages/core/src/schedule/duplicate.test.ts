// Duplikovat výkaz (docs/STAV-vykazy-filtry.md, Duplikovat 1–5). Míry a názvy jsou vymyšlené.
import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/global-id.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { composeSheet } from '../sheet/compose.ts';
import { fixture } from '../testing/fixture.ts';
import { computeSchedule, SCHEDULE_SOURCE_DEFS } from './compute.ts';
import { SCHEDULE_SOURCES } from './types.ts';

const T = 'STAV-vykazy-filtry Duplikovat';

describe(T, () => {
  it(`${T} 1: název „(2)“, další kopie „(3)“, zadaný název platí`, () => {
    const f = fixture();
    const [id = ''] = f.run('schedule.create', { source: 'rooms', name: 'Místnosti' });
    const name = (params: object) => {
      const [copy = ''] = f.run('schedule.duplicate', params);
      return f.model.schedules[copy]?.name;
    };
    expect(name({ scheduleId: id })).toBe('Místnosti (2)');
    expect(name({ scheduleId: id })).toBe('Místnosti (3)');
    expect(name({ scheduleId: id, name: ' Podkroví ' })).toBe('Podkroví');
    expect(() => f.run('schedule.duplicate', { scheduleId: 'není' })).toThrow(/neexistuje/);
  });

  it(`${T} 2, 5: kopie má všechno, je nezávislá, není na výkresu a zruší ji jeden krok Zpět`, () => {
    const f = fixture();
    const [id = ''] = f.run('schedule.create', {
      ...{ source: 'windows', name: 'Okna', fields: ['width', 'mark', 'count'], groupBy: ['mark'] },
      ...{ itemize: true, sortBy: 'width', form: 'cards', minOpeningArea: 2, wastePercent: 5 },
      picture: { on: true, scale: 25 },
      filter: { storeyIds: [f.storeyId], conditions: [{ field: 'width', op: 'greater', value: 600 }] },
    });
    f.run('sheet.placeSchedule', { scheduleId: id });
    const before = f.model;
    const src = before.schedules[id]!;
    const [copy = ''] = f.run('schedule.duplicate', { scheduleId: id });
    expect(f.model.schedules[copy]).toEqual({ ...src, id: copy, name: 'Okna (2)' });
    expect(f.model.sheets).toBe(before.sheets);
    f.run('schedule.update', { scheduleId: copy, filter: { conditions: [] }, fields: ['mark'] });
    expect(f.model.schedules[id]).toEqual(src);
    f.editor.undo();
    f.editor.undo();
    expect(Object.keys(f.model.schedules)).toEqual(Object.keys(before.schedules));
  });

  it(`${T} 3: jde to u každého zdroje a kopie dává stejnou tabulku`, () => {
    const f = fixture();
    for (const source of SCHEDULE_SOURCES) {
      const [id = ''] = f.run('schedule.create', { source, name: SCHEDULE_SOURCE_DEFS[source].label });
      const [copy = ''] = f.run('schedule.duplicate', { scheduleId: id });
      const table = (x: string) => {
        const { id: _i, name: _n, ...rest } = computeSchedule(f.model, f.model.schedules[x]!);
        return rest;
      };
      expect(table(copy), source).toEqual(table(id));
    }
  });

  it(`${T} 4: dvě tabulky místností na dvou výkresech, každá se svým výsledkem a součtem`, () => {
    const m = buildSample(findSample('filtry-vykazu')!, sequentialIds());
    const texts = (part: string) => {
      const def = Object.values(m.schedules).find((d) => d.name.endsWith(part))!;
      const sheets = Object.values(m.sheets).filter((s) => s.drawings.some((d) => d.source.id === def.id));
      expect(sheets, part).toHaveLength(1);
      return {
        sheet: sheets[0]!.id,
        text: JSON.stringify(composeSheet(m, sheets[0]!.id)),
        total: computeSchedule(m, def).rows.find((r) => r.kind === 'total')?.cells['area'],
      };
    };
    const [a, b] = [texts('– kuchyň'), texts('– ostatní')];
    expect(a.sheet).not.toBe(b.sheet);
    expect([a.total, b.total]).toEqual([15.5, 16]);
    expect(a.text).toContain('1.01');
    expect(a.text).not.toContain('Pracovna');
    expect(b.text).toContain('Pracovna');
    expect(b.text).not.toContain('1.01');
  });
});
