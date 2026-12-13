// AI scénář Obsah výkresu (návrh výkresových listů 3.5, 3.7, 3.9, etapa V3 body 8–12): „Na titulní list dej
// seznam výkresů, na půdorys legendu skladeb stěn a poznámku, a zmenši výkres na nejmenší formát.“ AI vytvoří
// výkazy, umístí je na výkres, napíše text 2D kresbou s vlastníkem výkres a zavolá Nejmenší formát.
import { describe, expect, it } from 'vitest';
import { room, start } from './scenario-helpers.ts';

interface Drawings {
  format: string;
  drawings: { source: { kind: string; name: string | null }; titleText: string | null }[];
  texts: { kind: string; text?: string }[];
  smallestFormat: { key: string; landscape: boolean } | null;
}

describe('AI scénář: obsah výkresu (V3)', () => {
  it('navrh-vykresove-listy / V3 body 8–12: seznam výkresů, legenda a poznámka na výkrese, nejmenší formát', () => {
    const c = start();
    room(c);
    const [planId] = c.ai.call<string[]>('sheet.place', { source: { kind: 'storey', id: c.storeyId } });
    const [titleId] = c.ai.call<string[]>('sheet.create', {
      name: 'Titulní list',
      format: { key: 'A1', landscape: true },
    });
    const [listId] = c.ai.call<string[]>('schedule.create', { source: 'sheets', name: 'Seznam výkresů' });
    c.ai.call('sheet.place', {
      sheetId: titleId,
      source: { kind: 'schedule', id: listId },
      at: { x: 760, y: 110 },
    });
    const [legendId] = c.ai.call<string[]>('schedule.create', {
      source: 'wall-types',
      name: 'Legenda skladeb',
    });
    c.ai.call('sheet.place', { sheetId: planId, source: { kind: 'schedule', id: legendId } });
    c.ai.call('draft.create', {
      sheetId: planId,
      shape: { kind: 'text', at: { x: 40, y: 40 }, text: 'Rozměry ověřit na stavbě.', height: 3.5 },
    });

    const plan = c.ai.call<Drawings>('sheet.drawings', { sheetId: planId });
    expect(plan.drawings.map((d) => d.source.kind)).toEqual(['view', 'schedule']);
    expect(plan.drawings[1]?.titleText).toBe('Legenda skladeb');
    expect(plan.texts).toEqual([
      expect.objectContaining({ kind: 'text', text: 'Rozměry ověřit na stavbě.' }),
    ]);

    const title = c.ai.call<Drawings>('sheet.drawings', { sheetId: titleId });
    const expected = title.smallestFormat;
    c.ai.call('sheet.fitFormat', { sheetId: titleId });
    const after = c.ai.call<Drawings>('sheet.drawings', { sheetId: titleId });
    expect(after.format).toBe(expected?.key);
    expect(after.format).not.toBe('A1');
  });
});
