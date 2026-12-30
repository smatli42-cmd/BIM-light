// Sloupce Datum a Změna v seznamu výkresů (docs/akceptace-po-kontrolach-2026-12-30.md, A3). Údaje jsou vymyšlené.
import { describe, expect, it } from 'vitest';
import { houseEditor } from '../draw-cache/house.ts';
import { composeSheet } from '../sheet/compose.ts';
import { computeSchedule } from './compute.ts';
import { scheduleToCsv } from './csv.ts';

const T = 'návrhy 12-30 / A3';
const FIELDS = ['number', 'name', 'issueDate', 'revision'];

function setup() {
  const h = houseEditor();
  const run = (name: string, p: unknown): string => {
    const r = h.editor.execute(name, p);
    if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
    return r.created?.[0] ?? '';
  };
  run('project.setInfo', { values: { date: '2026-12-11', documentVersion: 'A' } });
  const own = run('sheet.create', { name: 'S vlastním datem' });
  run('sheet.update', { sheetId: own, data: { issueDate: '2027-01-15', revision: 'B' } });
  const plain = run('sheet.create', { name: 'Z projektu' });
  const list = run('schedule.create', { source: 'sheets', name: 'Seznam výkresů' });
  const m = () => h.editor.model;
  const table = () => computeSchedule(m(), m().schedules[list]!);
  const texts = (sheetId: string) =>
    (composeSheet(m(), sheetId)?.paper.primitives ?? []).flatMap((p) => (p.kind === 'text' ? [p.text] : []));
  return { run, own, plain, list, table, texts };
}

describe(T, () => {
  it(`${T}: výkres s datem 15. 1. 2027 a změnou B je ukáže stejně jako razítko; prázdné bere údaj projektu`, () => {
    const s = setup();
    s.run('schedule.update', { scheduleId: s.list, fields: FIELDS });
    const cells = s.table().rows.map((r) => [r.cells['issueDate'], r.cells['revision']]);
    expect(cells).toEqual([
      ['15. 1. 2027', 'B'],
      ['11. 12. 2026', 'A'],
    ]);
    expect(s.texts(s.own)).toEqual(expect.arrayContaining(['15. 1. 2027', 'B']));
    expect(s.texts(s.plain)).toEqual(expect.arrayContaining(['11. 12. 2026', 'A']));
    // CSV má totéž co výkres.
    const csv = scheduleToCsv(s.table());
    expect(csv).toMatch(/Datum.*Změna/);
    expect(csv).toMatch(/S vlastním datem.*15\. 1\. 2027.*B/);
  });

  it(`${T}: výchozí sloupce nového i dosavadního seznamu jsou beze změny`, () => {
    const s = setup();
    expect(s.table().columns.map((c) => c.label)).toEqual(['Číslo', 'Název výkresu', 'Formát', 'Měřítko']);
    s.run('schedule.update', { scheduleId: s.list, name: 'Výkresy' });
    expect(s.table().columns).toHaveLength(4);
  });
});
