// Seznam výkresů (STAV-vykresy V3 bod 10): výkaz ze zdroje „sheets“ v pořadí Organizátoru, s číslem, názvem,
// formátem a měřítkem; na titulní list jde jako každý výkaz. Ukázková data jsou vymyšlená.
import { describe, expect, it } from 'vitest';
import { houseEditor } from '../draw-cache/house.ts';
import { composeSheet } from '../sheet/compose.ts';
import { scheduleTable } from './table.ts';

const T = 'navrh-vykresove-listy';

describe('seznam výkresů', () => {
  it(`${T} / V3 bod 10: seznam výkresů = číslo, název, formát, měřítko v pořadí složek a výkresů`, () => {
    const h = houseEditor();
    const run = (name: string, p: unknown) => {
      const r = h.editor.execute(name, p);
      if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
      return r.created ?? [];
    };
    const [folderId] = run('sheetFolder.create', { name: 'Architektura', prefix: 'D.1.1' });
    const storeyId = h.editor.model.views[h.viewId]?.storeyId as string;
    const [titleId] = run('sheet.create', {
      folderId,
      name: 'Titulní list',
      format: { key: 'A4', landscape: false },
    });
    run('sheet.update', { sheetId: titleId, unnumbered: true });
    run('sheet.place', { folderId, source: { kind: 'storey', id: storeyId } });
    const [listId] = run('schedule.create', { source: 'sheets', name: 'Seznam výkresů' });
    const t = scheduleTable(h.editor.model, listId as string);
    expect(t?.columns.map((c) => c.label)).toEqual(['Číslo', 'Název výkresu', 'Formát', 'Měřítko']);
    expect(t?.rows.map((r) => r.cells['name'])).toEqual([
      'Titulní list',
      `Půdorys ${h.editor.model.storeys[storeyId]?.name}`,
    ]);
    expect(t?.rows[1]?.cells['number']).toBe('D.1.1.01');
    expect(t?.rows[0]?.cells['format']).toBe('A4');
    run('sheet.place', { sheetId: titleId, source: { kind: 'schedule', id: listId } });
    const texts = (
      composeSheet(h.editor.model, titleId as string)?.drawings[0]?.content?.primitives ?? []
    ).flatMap((p) => (p.kind === 'text' ? [p.text] : []));
    expect(texts).toContain('D.1.1.01');
  });
});
