// AI scénář výkresy po kontrolách (docs/akceptace-po-kontrolach-2026-12-30.md, A3, A4). Údaje jsou vymyšlené.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

interface Table {
  rows: { cells: Record<string, unknown> }[];
}

describe('AI scénář: seznam výkresů a razítko', () => {
  it('návrhy 12-30 / A3: „vydej změnu B a dej do seznamu výkresů datum a změnu“', () => {
    const { ai, storeyId } = start();
    const [sheetId] = ai.call<string[]>('sheet.place', { source: { kind: 'storey', id: storeyId } });
    ai.call('sheet.update', { sheetId, data: { issueDate: '2027-01-15', revision: 'B' } });
    const [scheduleId] = ai.call<string[]>('schedule.create', { source: 'sheets', name: 'Seznam výkresů' });
    const sources =
      ai.call<{ source: string; fields: { key: string; label: string }[] }[]>('schedule.fields');
    const fields = must(sources.find((x) => x.source === 'sheets')).fields;
    const key = (label: string) => must(fields.find((f) => f.label === label)).key;
    const [date, change] = [key('Datum'), key('Změna')];
    ai.call('schedule.update', { scheduleId, fields: ['number', 'name', date, change] });
    const row = must(ai.call<Table>('schedule.table', { scheduleId }).rows[0]).cells;
    expect([row[date], row[change]]).toEqual(['15. 1. 2027', 'B']);
  });

  it('návrhy 12-30 / A4: „do razítka dej název stavby“', () => {
    const { ai, storeyId } = start();
    ai.call('sheet.place', { source: { kind: 'storey', id: storeyId } });
    ai.call('project.setInfo', { values: { projectName: 'Vzorovi 2027', buildingName: 'Novostavba RD' } });
    const groups = ai.call<{ groups: { fields: { label: string; value: string }[] }[] }>('titleBlock.fields');
    const all = (Array.isArray(groups) ? groups : groups.groups) as typeof groups.groups;
    const value = (label: string) => all.flatMap((g) => g.fields).find((f) => f.label === label)?.value;
    expect(value('Stavba')).toBe('Novostavba RD');
    expect(value('Název projektu')).toBe('Vzorovi 2027');
  });

  it('návrhy 12-30 / A1, A2: „založ výkres půdorysu, zkopíruj ho a pohled přesuň na nový list“', () => {
    const { ai, storeyId } = start();
    const [sheetId = ''] = ai.call<string[]>('organizer.placeViews', {
      sources: [{ kind: 'storey', id: storeyId }],
    });
    const [copyId = '', drawingId] = ai.call<string[]>('sheet.duplicate', { sheetId });
    const [toSheetId = ''] = ai.call<string[]>('sheet.create', { name: 'Zvlášť' });
    const at = must(ai.model().sheets[copyId]?.drawings[0]).at;
    ai.call('sheet.transferDrawing', { sheetId: copyId, drawingId, toSheetId });
    const sheets = ai.model().sheets;
    expect([sheetId, copyId, toSheetId].map((id) => sheets[id]?.drawings.length)).toEqual([1, 0, 1]);
    expect(sheets[toSheetId]?.drawings[0]).toMatchObject({ id: drawingId, at });
  });

  it('navrh-obsah / OB6: „založ výkres Půdorysy, dej na něj přízemí a pak ho dej na samostatný výkres“', () => {
    const { ai, storeyId } = start();
    const [sheetId = ''] = ai.call<string[]>('sheet.create', { name: 'Půdorysy' });
    ai.call('organizer.placeViews', { sheetId, sources: [{ kind: 'storey', id: storeyId }] });
    const on = ai.call<{ name: string; drawings: { id: string }[] }>('sheet.drawings', { sheetId });
    expect([on.name, on.drawings.length]).toEqual(['Půdorysy', 1]);
    const drawingId = must(on.drawings[0]).id;
    const [next = ''] = ai.call<string[]>('sheet.transferDrawing', { sheetId, drawingId });
    ai.call('sheet.update', { sheetId: next, name: 'Přízemí' });
    expect(ai.model().sheets[next]).toMatchObject({ name: 'Přízemí', drawings: [{ id: drawingId }] });
    ai.call('sheet.removeDrawing', { sheetId: next, drawingId });
    expect([sheetId, next].map((id) => ai.model().sheets[id]?.drawings.length)).toEqual([0, 0]);
  });

  it('zkouška novinek 2027-01-02 / posun do rámečku: „otoč půdorys na výkrese, a když přečnívá, dej ho do rámečku“', () => {
    const { ai, storeyId } = start();
    const [sheetId = ''] = ai.call<string[]>('sheet.place', {
      source: { kind: 'storey', id: storeyId },
      at: { x: 30, y: 30 },
    });
    const over = () => ai.call<{ overflow: { drawingId: string }[] }>('sheet.drawings', { sheetId }).overflow;
    const drawingId = must(ai.model().sheets[sheetId]?.drawings[0]).id;
    ai.call('sheet.rotateDrawing', { sheetId, drawingId, rotation: 90 });
    expect(over().map((o) => o.drawingId)).toEqual([drawingId]);
    ai.call('sheet.moveIntoFrame', { sheetId, drawingId });
    expect(over()).toEqual([]);
    expect(ai.model().sheets[sheetId]?.drawings[0]?.rotation).toBe(90);
  });
});
