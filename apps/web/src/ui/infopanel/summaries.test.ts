import { describe, expect, it } from 'vitest';
import { formatLabel } from './format-label.ts';
import { columnsSummary, filterSummary } from './ScheduleInfo.tsx';
import { drawingsSummary } from './sheet-groups.tsx';
import { frameSummary } from './SheetInfo.tsx';

describe('navrh-revize-rozhrani R5: souhrny skupin info boxu (maketa vlastnosti A)', () => {
  it('list: formát a orientace („A3 na šířku“)', () => {
    expect(formatLabel({ key: 'A3', landscape: true } as never)).toBe('A3 na šířku');
    expect(formatLabel({ key: 'A4', landscape: false } as never)).toBe('A4 na výšku');
    expect(formatLabel({ key: 'A4x3', landscape: false } as never)).toBe('A4×3 na šířku');
  });
  it('okraje: stejné strany jedním číslem, jinak levý zvlášť („vlevo 20, jinde 10 mm“)', () => {
    expect(frameSummary({ top: 10, bottom: 10, left: 20, right: 10 })).toBe('vlevo 20, jinde 10 mm');
    expect(frameSummary({ top: 5, bottom: 5, left: 5, right: 5 })).toBe('všude 5 mm');
  });
  it('počty kreseb a sloupců česky', () => {
    expect(drawingsSummary(1)).toBe('1 kresba');
    expect(drawingsSummary(3)).toBe('3 kresby');
    expect(drawingsSummary(5)).toBe('5 kreseb');
    expect(columnsSummary(1)).toBe('1 sloupec');
    expect(columnsSummary(6)).toBe('6 sloupců');
  });
  it('filtr výkazu: stav prvků česky a v pořadí jako v nastavení („jen stávající, nový“)', () => {
    const session = { model: { storeys: { a: { name: '1.NP' } } } } as never;
    const sum = (statuses: string[], storeyIds: string[] = []) =>
      filterSummary(session, { filter: { statuses, storeyIds } } as never);
    expect(sum(['existing', 'new'])).toBe('celá budova, jen stávající, nový');
    expect(sum(['new', 'demolished'], ['a'])).toBe('1.NP, jen bourání, nový');
    expect(sum([])).toBe('celá budova');
  });
});
