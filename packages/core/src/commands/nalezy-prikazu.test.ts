// Nálezy příkazů a výstupů z docs/fronta-nalezu.md: každý test chytí původní chybu.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { scheduleToCsv } from '../schedule/csv.ts';
import type { ScheduleTable } from '../schedule/compute.ts';
import { fixture } from '../testing/fixture.ts';

describe('fronta nálezů: příkazy a výstupy', () => {
  it('fronta 37-1: oblouková stěna nejde odsadit přes střed oblouku, na druhou stranu ano', () => {
    const f = fixture();
    const [id] = f.run('wall.create', {
      ...{ storeyId: f.storeyId, typeId: f.type('Zdivo 300') },
      path: { kind: 'arc', start: vec(2000, 0), end: vec(-2000, 0), bulge: 1 },
    });
    const before = f.model;
    const r = f.editor.execute('wall.offset', { wallId: id, distance: 3000 });
    expect(r.ok ? '' : r.error.message).toMatch(/menší poloměr/);
    expect(f.model).toBe(before);
    f.run('wall.offset', { wallId: id, distance: -500 });
    f.run('wall.offset', { wallId: id, distance: 1000 });
  });

  it('fronta 29-1: číslo kóty, kterého posun nedosáhne, se odmítne a model zůstane', () => {
    const f = fixture();
    const wall = (end: { x: number; y: number }) =>
      f.run('wall.create', {
        ...{ storeyId: f.storeyId, typeId: f.type('Zdivo 300') },
        path: { kind: 'line', start: vec(0, 0), end },
      })[0];
    const wallIds = [wall(vec(4000, 0)), wall(vec(0, 4000))];
    const [id] = f.run('dimension.create', { kind: 'angular', wallIds, viewId: f.viewId });
    const before = f.model;
    const r = f.editor.execute('dimension.setValue', { dimensionId: id, value: 200 });
    expect(r.ok ? '' : r.error.message).toMatch(/Hodnotu 200 kóta mít nemůže/);
    expect(f.model).toBe(before);
    f.run('dimension.setValue', { dimensionId: id, value: 80 });
  });

  it('fronta 40-1: text začínající =, +, - nebo @ Excel nespustí jako vzorec; čísla a pomlčka zůstanou', () => {
    const texts = ['=1+1', '+A1', '-A1', '@SUM(A1)', '-1 250,5', '+420', '-', 'Zdivo; 300', '=A1;B1'];
    const table = {
      columns: [{ key: 'name', label: 'Název' }],
      rows: texts.map((name) => ({ cells: { name } })),
    } as unknown as ScheduleTable;
    expect(scheduleToCsv(table).trimEnd().split('\r\n').slice(1)).toEqual([
      ...["'=1+1", "'+A1", "'-A1", "'@SUM(A1)", '-1 250,5', '+420', '-', '"Zdivo; 300"', '"\'=A1;B1"'],
    ]);
  });
});
